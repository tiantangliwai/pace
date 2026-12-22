import { afterEach, describe, expect, it, vi } from "vitest";
import type { BackgroundTask } from "@pace/core";
import { observeTintinwebBackgroundTasks } from "./tintinweb-background-bridge";

afterEach(() => { vi.useRealTimers(); });

describe("background Agent bridge", () => {
  it("does not reuse a previous completion when an agent is resumed", () => {
    vi.useFakeTimers();
    let parent!: (event: unknown) => void;
    const channels = new Map<string, (data: unknown) => void>();
    const updates: Array<{ task: BackgroundTask; phase: string }> = [];
    const off = observeTintinwebBackgroundTasks({ sessionId: "s", subscribeSession(fn) { parent = fn; return () => {}; }, events: { on(c, fn) { channels.set(c, fn); return () => {}; } }, onUpdate(task, phase) { updates.push({ task, phase }); } });
    channels.get("subagents:completed")?.({ id: "a", result: "old result" });
    parent({ type: "tool_execution_start", toolCallId: "resume", toolName: "Agent", args: { resume: "a", run_in_background: true } });
    parent({ type: "tool_execution_end", toolCallId: "resume", toolName: "Agent", result: { details: { agentId: "a", status: "background" } } });
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ phase: "start", task: { id: "a", state: "running", output: "" } });
    off();
  });

  it("matches interleaved calls by their returned ids, including an early finish", () => {
    vi.useFakeTimers();
    let parent!: (event: unknown) => void;
    const channels = new Map<string, (data: unknown) => void>();
    const updates: Array<{ task: BackgroundTask; phase: string }> = [];
    const unsubscribe = observeTintinwebBackgroundTasks({
      sessionId: "s", subscribeSession(listener) { parent = listener; return () => {}; },
      events: { on(channel, listener) { channels.set(channel, listener); return () => {}; } },
      onUpdate(task, phase) { updates.push({ task, phase }); },
    });
    parent({ type: "tool_execution_start", toolCallId: "a", toolName: "Agent", args: { description: "First", run_in_background: true } });
    parent({ type: "tool_execution_start", toolCallId: "b", toolName: "Agent", args: { description: "Second", run_in_background: true } });
    channels.get("subagents:completed")?.({ id: "agent-a", result: "real final answer" });
    parent({ type: "tool_execution_end", toolCallId: "b", toolName: "Agent", result: { details: { agentId: "agent-b", status: "background" } } });
    parent({ type: "tool_execution_end", toolCallId: "a", toolName: "Agent", result: { details: { agentId: "agent-a", status: "background" } } });
    expect(updates).toMatchObject([
      { phase: "start", task: { id: "agent-b", ownerToolCallId: "b", name: "Second", state: "running" } },
      { phase: "start", task: { id: "agent-a", ownerToolCallId: "a", name: "First", state: "running" } },
      { phase: "end", task: { id: "agent-a", ownerToolCallId: "a", state: "completed", output: "real final answer" } },
    ]);
    unsubscribe();
    expect(vi.getTimerCount()).toBe(0);
  });
});
