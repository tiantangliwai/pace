import { describe, expect, it, vi } from "vitest";
import type { BackgroundTask } from "@pace/core";
import { createBackgroundTaskController } from "./background-task-controller";

const base: BackgroundTask = { id: "a", sessionId: "s", source: "agent", name: "Watch", state: "running", startedAt: "2026-01-01", updatedAt: "2026-01-01", output: "old", outputTruncated: false };

describe("background task controller", () => {
  it("merges a delayed disk read without overwriting newer live updates", async () => {
    let resolveRead!: (value: BackgroundTask[]) => void;
    const read = vi.fn(() => new Promise<BackgroundTask[]>((resolve) => { resolveRead = resolve; }));
    const save = vi.fn(async () => {});
    const store = { read, save, remove: vi.fn(async () => {}), flush: vi.fn(async () => {}) };
    const controller = createBackgroundTaskController(store);
    const snapshot = controller.snapshot("s");
    controller.record("s", { ...base, output: "live" }, 7);
    resolveRead([base, { ...base, id: "previous" }]);
    expect(await snapshot).toMatchObject({ watermark: 7, tasks: expect.arrayContaining([
      expect.objectContaining({ id: "a", output: "live", state: "running" }),
      expect.objectContaining({ id: "previous", state: "unknown" }),
    ]) });
    await controller.flush();
    expect(save).toHaveBeenCalled();
  });

  it("tombstones deleted sessions and prevents late events recreating their files", async () => {
    const store = { read: vi.fn(async () => []), save: vi.fn(async () => {}), remove: vi.fn(async () => {}), flush: vi.fn(async () => {}) };
    const controller = createBackgroundTaskController(store);
    controller.record("s", base, 1);
    await controller.remove("s");
    controller.record("s", base, 2);
    await controller.flush();
    expect(store.remove).toHaveBeenCalledWith("s");
    expect(store.save).not.toHaveBeenCalled();
    expect((await controller.snapshot("s")).tasks).toEqual([]);
  });
});
