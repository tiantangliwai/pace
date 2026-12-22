import { afterEach, describe, expect, it, vi } from "vitest";
import type { BackgroundTask } from "@pace/core";
import { observeTintinwebWorkflows } from "./tintinweb-workflow-bridge";

afterEach(() => vi.useRealTimers());

describe("workflow observation", () => {
  it("uses the returned id and actual workflow RPC progress, then settles", async () => {
    vi.useFakeTimers();
    let parent!: (event: unknown) => void;
    const channels = new Map<string, (payload: unknown) => void>();
    const updates: Array<{ task: BackgroundTask; phase: string }> = [];
    const bus = {
      on(channel: string, listener: (data: unknown) => void) { channels.set(channel, listener); return () => { channels.delete(channel); }; },
      emit(_channel: string, request: unknown) {
        const value = request as { requestId: string; workflowId: string };
        channels.get(`subagents:rpc:workflow_get:reply:${value.requestId}`)?.({ success: true, data: { workflow: { id: value.workflowId, status: "running", version: 1, logs: ["2 files inspected"], agentCount: 2, doneCount: 1, failedCount: 0 } } });
      },
    };
    const off = observeTintinwebWorkflows({ sessionId: "s", events: bus, subscribeSession(fn) { parent = fn; return () => {}; }, onUpdate(task, phase) { updates.push({ task, phase }); } });
    parent({ type: "tool_execution_start", toolCallId: "call", toolName: "SubagentWorkflow", args: { name: "review" } });
    channels.get("subagents:workflow_started")?.({ id: "wf-1", toolCallId: "call", name: "real review", status: "running" });
    parent({ type: "tool_execution_end", toolCallId: "call", result: { details: { taskId: "wf-1" } } });
    await vi.advanceTimersByTimeAsync(1000);
    expect(updates[updates.length - 1]).toMatchObject({ phase: "update", task: { id: "wf-1", sessionId: "s", source: "workflow", name: "real review", output: expect.stringContaining("2 files inspected") } });
    channels.get("subagents:workflow_settled")?.({ id: "wf-1", status: "completed", result: "real answer" });
    expect(updates[updates.length - 1]).toMatchObject({ phase: "end", task: { state: "completed", output: expect.stringContaining("real answer") } });
    off();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("marks progress and liveness unknown when workflow RPC is unavailable", async () => {
    vi.useFakeTimers();
    let parent!: (event: unknown) => void;
    const updates: BackgroundTask[] = [];
    const off = observeTintinwebWorkflows({ sessionId: "s", events: { on() { return () => {}; }, emit() {} }, subscribeSession(fn) { parent = fn; return () => {}; }, onUpdate(task) { updates.push(task); } });
    parent({ type: "tool_execution_start", toolCallId: "call", toolName: "SubagentWorkflow", args: {} });
    parent({ type: "tool_execution_end", toolCallId: "call", result: { details: { taskId: "wf-1" } } });
    await vi.advanceTimersByTimeAsync(2000);
    expect(updates[updates.length - 1]).toMatchObject({ state: "unknown", outputUnavailable: true });
    off();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("retains an early completion but ignores unrelated lifecycle events", () => {
    vi.useFakeTimers();
    let parent!: (event: unknown) => void;
    const channels = new Map<string, (payload: unknown) => void>();
    const updates: BackgroundTask[] = [];
    const off = observeTintinwebWorkflows({ sessionId: "s", events: { on(c, fn) { channels.set(c, fn); return () => {}; } }, subscribeSession(fn) { parent = fn; return () => {}; }, onUpdate(task) { updates.push(task); } });
    parent({ type: "tool_execution_start", toolCallId: "call", toolName: "SubagentWorkflow", args: {} });
    channels.get("subagents:workflow_settled")?.({ id: "other", status: "completed" });
    channels.get("subagents:workflow_settled")?.({ id: "wf-1", status: "failed", error: "actual failure" });
    parent({ type: "tool_execution_end", toolCallId: "call", result: { details: { taskId: "wf-1" } } });
    expect(updates).toHaveLength(2);
    expect(updates[updates.length - 1]).toMatchObject({ id: "wf-1", state: "failed", output: expect.stringContaining("actual failure") });
    off();
  });
});
