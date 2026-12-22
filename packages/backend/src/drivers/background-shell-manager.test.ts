import { describe, expect, it } from "vitest";
import type { BackgroundTask } from "@pace/core";
import { createBackgroundShellManager } from "./background-shell-manager";

function waitForEnd(manager: ReturnType<typeof createBackgroundShellManager>) {
  return new Promise<BackgroundTask>((resolve) => {
    manager.subscribe((task, phase) => { if (phase === "end") resolve(task); });
  });
}

describe("managed background shell", () => {
  it("streams stdout and stderr and reports the actual nonzero exit", async () => {
    const manager = createBackgroundShellManager("session-a");
    const seen: string[] = [];
    manager.subscribe((task) => seen.push(task.output));
    const end = waitForEnd(manager);
    const id = await manager.start({ command: `"${process.execPath}" -e "process.stdout.write('hello');process.stderr.write('error');process.exitCode=7"`, cwd: process.cwd(), toolCallId: "call-a" });
    const task = await end;
    expect(task).toMatchObject({ id, sessionId: "session-a", source: "shell", state: "failed", exitCode: 7 });
    expect(task.output).toContain("hello");
    expect(task.output).toContain("error");
    expect(seen.length).toBeGreaterThan(1);
    await manager.dispose();
  });

  it("reports spawn errors and terminates owned work on disposal", async () => {
    const manager = createBackgroundShellManager("session-b");
    const failed = waitForEnd(manager);
    await expect(manager.start({ command: "echo test", cwd: "/missing/pace/background-shell", toolCallId: "bad" })).rejects.toThrow();
    expect(await failed).toMatchObject({ state: "failed", exitCode: null });
    const ended = waitForEnd(manager);
    await manager.start({ command: `"${process.execPath}" -e "setInterval(()=>{},1000)"`, cwd: process.cwd(), toolCallId: "long" });
    await manager.dispose();
    expect(await ended).toMatchObject({ state: "cancelled" });
  }, 15_000);
});
