import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { BackgroundTask } from "@pace/core";
import { createFileBackgroundTaskStore } from "./background-task-store";

function task(id: string, state: BackgroundTask["state"] = "completed"): BackgroundTask {
  return { id, sessionId: "s1", source: "agent", name: id, state, startedAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", output: "日志\n".repeat(300), outputTruncated: false };
}

describe("background task store", () => {
  it("serializes writes, bounds output and retains twenty terminal tasks plus live tasks", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pace-background-"));
    try {
      const store = createFileBackgroundTaskStore({ dataDir: dir });
      const first = store.save("s1", [task("old")]);
      const second = store.save("s1", [...Array.from({ length: 25 }, (_, n) => task(String(n))), task("live", "running")]);
      await Promise.all([first, second]);
      const records = await store.read("s1");
      expect(records).toHaveLength(21);
      expect(records.some((item) => item.id === "0")).toBe(false);
      expect(records.some((item) => item.id === "live")).toBe(true);
      expect(records[0].output.split("\n").filter(Boolean).length).toBeLessThanOrEqual(200);
      expect(records[0].outputTruncated).toBe(true);
      expect(await store.read("another")).toEqual([]);
      await store.remove("s1");
      expect(await store.read("s1")).toEqual([]);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
});
