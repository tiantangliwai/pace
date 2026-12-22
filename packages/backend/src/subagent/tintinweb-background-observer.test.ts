import { afterEach, describe, expect, it, vi } from "vitest";
import { createTintinwebBackgroundObserver } from "./tintinweb-background-observer";

afterEach(() => vi.useRealTimers());

describe("background Agent observation", () => {
  it("waits for a child session and replaces cumulative tool snapshots", async () => {
    vi.useFakeTimers();
    let listener: ((event: unknown) => void) | undefined;
    const unsubscribe = vi.fn();
    const record: { status: string; session?: { subscribe: (fn: (event: unknown) => void) => () => void } } = { status: "running" };
    const onUpdate = vi.fn();
    const observer = createTintinwebBackgroundObserver({
      registry: () => ({ getRecord: () => record }),
      onUpdate,
    });
    observer.track({ agentId: "ag-1", ownerToolCallId: "call-1", sessionId: "session-1", name: "跟踪本次同步日志" });
    record.session = { subscribe: (fn) => { listener = fn; return unsubscribe; } };
    await vi.advanceTimersByTimeAsync(250);
    listener?.({ type: "tool_execution_update", toolCallId: "t1", partialResult: { content: [{ type: "text", text: "first\n" }] } });
    listener?.({ type: "tool_execution_update", toolCallId: "t1", partialResult: { content: [{ type: "text", text: "first\nsecond\n" }] } });
    expect(onUpdate).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(100);
    expect(onUpdate.mock.lastCall?.[0].output).toBe("first\nsecond\n");
    observer.settle("ag-1", "completed");
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(onUpdate.mock.lastCall?.[0].state).toBe("completed");
    observer.dispose();
  });

  it("retains a final assistant message even when streaming deltas were missed", async () => {
    vi.useFakeTimers();
    let listener: ((event: unknown) => void) | undefined;
    const onUpdate = vi.fn();
    const observer = createTintinwebBackgroundObserver({ registry: () => ({ getRecord: () => ({ session: { subscribe: (fn) => { listener = fn; return () => {}; } } }) }), onUpdate });
    observer.track({ agentId: "a", ownerToolCallId: "call", sessionId: "s", name: "Logs" });
    await vi.advanceTimersByTimeAsync(250);
    listener?.({ type: "message_end", message: { role: "assistant", content: [{ type: "text", text: "actual result" }] } });
    observer.settle("a", "completed");
    expect(onUpdate.mock.lastCall?.[0]).toMatchObject({ state: "completed", output: "actual result" });
    observer.dispose();
  });

  it("reports unavailable output without claiming the task completed", async () => {
    vi.useFakeTimers();
    const onUpdate = vi.fn();
    const observer = createTintinwebBackgroundObserver({ registry: () => undefined, onUpdate });
    observer.track({ agentId: "ag-1", ownerToolCallId: "call-1", sessionId: "session-1", name: "Logs" });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(onUpdate.mock.lastCall?.[0]).toMatchObject({ state: "running", outputUnavailable: true });
    observer.dispose();
  });

  it("unsubscribes on disposal and ignores late events", async () => {
    vi.useFakeTimers();
    let listener: ((event: unknown) => void) | undefined;
    const unsubscribe = vi.fn();
    const onUpdate = vi.fn();
    const observer = createTintinwebBackgroundObserver({
      registry: () => ({ getRecord: () => ({ session: { subscribe: (fn) => { listener = fn; return unsubscribe; } } }) }),
      onUpdate,
    });
    observer.track({ agentId: "ag-1", ownerToolCallId: "call-1", sessionId: "session-1", name: "Logs" });
    await vi.advanceTimersByTimeAsync(250);
    observer.dispose();
    const count = onUpdate.mock.calls.length;
    listener?.({ type: "tool_execution_end", toolCallId: "t1", result: { content: [{ type: "text", text: "late" }] } });
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(onUpdate).toHaveBeenCalledTimes(count);
  });
});
