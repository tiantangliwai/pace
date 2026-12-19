import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { RuntimeGatewayEventEnvelope } from "@pace/core";
import { createFileSessionEventJournal } from "./session-event-journal";

function envelope(overrides: Partial<RuntimeGatewayEventEnvelope>): RuntimeGatewayEventEnvelope {
  return {
    id: "evt-1", seq: 1, sessionId: "app", piSessionId: "pi-session-1",
    type: "message", ts: "2026-12-19T10:00:00.000Z",
    payload: { type: "message", phase: "end", origin: "sdk" },
    ...overrides,
  };
}

const tempDirs: string[] = [];
afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("file journal parallel sessions", () => {
  it("does not block a second session's read behind a slow first session write", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "pigui-journal-parallel-"));
    tempDirs.push(dataDir);

    let signalEntered!: () => void;
    const entered = new Promise<void>((r) => { signalEntered = r; });
    let releaseWrite!: () => void;
    const released = new Promise<void>((r) => { releaseWrite = r; });

    const journal = createFileSessionEventJournal({
      dataDir,
      writeLine: async (path, _line) => {
        // Gate only session A's write to hold its chain open.
        if (path.includes("pi-session-1")) {
          signalEntered();
          await released;
        }
      },
    });

    // Session A's append is gated mid-write, holding A's chain open.
    journal.append(envelope({ id: "a-1", seq: 1, piSessionId: "pi-session-1" }));
    await entered;

    // Session B appends and reads while A is still blocked. With a single
    // global write chain, B's read waits on A and this race resolves "blocked".
    journal.append(envelope({ id: "b-1", seq: 1, piSessionId: "pi-session-2" }));
    const result = await Promise.race([
      journal.read!("pi-session-2").then((events) => ({ kind: "done" as const, events })),
      new Promise<{ kind: "blocked" }>((resolve) =>
        setTimeout(() => resolve({ kind: "blocked" }), 300),
      ),
    ]);

    releaseWrite();
    expect(result.kind).toBe("done");
    if (result.kind === "done") {
      expect(result.events).toEqual([envelope({ id: "b-1", seq: 1, piSessionId: "pi-session-2" })]);
    }
    await journal.flush?.();
  }, 10_000);
});
