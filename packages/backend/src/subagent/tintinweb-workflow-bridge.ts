import { randomUUID } from "node:crypto";
import { limitBackgroundTaskOutput, type BackgroundTask } from "@pace/core";
import type { PiEventBus } from "./shim";

type Phase = "start" | "update" | "end";
type Entry = { task: BackgroundTask; timer?: ReturnType<typeof setInterval>; timeout?: ReturnType<typeof setTimeout>; unsubscribeReply?: () => void; version?: number };
function record(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === undefined) return "";
  try { return JSON.stringify(value) ?? ""; } catch { return ""; }
}
function workflowOutput(value: Record<string, unknown>): string {
  const parts: string[] = [];
  if (typeof value.phaseLabel === "string" && value.phaseLabel) parts.push(value.phaseLabel);
  if (typeof value.agentCount === "number" && typeof value.doneCount === "number" && typeof value.failedCount === "number") parts.push(`Agents: ${value.agentCount}, finished: ${value.doneCount}, failed: ${value.failedCount}`);
  if (Array.isArray(value.logs)) parts.push(...value.logs.filter((line): line is string => typeof line === "string"));
  if (typeof value.error === "string") parts.push(value.error);
  if (value.result !== undefined) parts.push(asText(value.result));
  return parts.filter(Boolean).join("\n");
}

/** Optional adapter for the documented pi-subagents workflow lifecycle and RPC. */
export function observeTintinwebWorkflows(options: {
  sessionId: string; events?: PiEventBus;
  subscribeSession: (listener: (event: unknown) => void) => () => void;
  onUpdate: (task: BackgroundTask, phase: Phase) => void;
}) {
  const pending = new Map<string, string>();
  const early = new Map<string, Record<string, unknown>>();
  const starts = new Map<string, Record<string, unknown>>();
  const active = new Map<string, Entry>();
  const unsubs: Array<() => void> = [];
  let disposed = false;
  function publish(entry: Entry, phase: Phase) {
    if (disposed) return;
    entry.task.updatedAt = new Date().toISOString();
    options.onUpdate({ ...entry.task }, phase);
  }
  function clear(entry: Entry) {
    if (entry.timer) clearInterval(entry.timer);
    if (entry.timeout) clearTimeout(entry.timeout);
    entry.unsubscribeReply?.();
    entry.timer = undefined; entry.timeout = undefined; entry.unsubscribeReply = undefined;
  }
  function applyOutput(entry: Entry, data: Record<string, unknown>) {
    const output = workflowOutput(data);
    if (!output) return;
    const limited = limitBackgroundTaskOutput(output);
    entry.task.output = limited.output;
    entry.task.outputTruncated ||= limited.truncated;
    entry.task.outputUnavailable = false;
  }
  function settle(entry: Entry, data: Record<string, unknown>) {
    clear(entry);
    const lastOutput = entry.task.output;
    applyOutput(entry, data);
    if (lastOutput && entry.task.output !== lastOutput && !entry.task.output.includes(lastOutput)) {
      const limited = limitBackgroundTaskOutput(`${lastOutput}\n${entry.task.output}`);
      entry.task.output = limited.output;
      entry.task.outputTruncated ||= limited.truncated;
    }
    entry.task.state = data.status === "completed" ? "completed" : data.status === "failed" ? "failed" : data.status === "killed" ? "cancelled" : "unknown";
    if (!entry.task.output) entry.task.outputUnavailable = true;
    active.delete(entry.task.id);
    publish(entry, "end");
  }
  function query(entry: Entry) {
    const bus = options.events;
    if (!bus?.emit || entry.unsubscribeReply) return;
    const requestId = randomUUID();
    entry.unsubscribeReply = bus.on(`subagents:rpc:workflow_get:reply:${requestId}`, (response) => {
      if (entry.timeout) clearTimeout(entry.timeout);
      entry.timeout = undefined;
      entry.unsubscribeReply?.(); entry.unsubscribeReply = undefined;
      if (!active.has(entry.task.id) || !record(response) || response.success !== true || !record(response.data) || !record(response.data.workflow)) return;
      const data = response.data.workflow;
      if (data.id !== entry.task.id || data.saved === true) return;
      if (data.status === "completed" || data.status === "failed" || data.status === "killed") { settle(entry, data); return; }
      if (typeof data.version !== "number") return;
      const previousState = entry.task.state;
      const previouslyUnavailable = entry.task.outputUnavailable;
      if (data.status === "running") entry.task.state = "running";
      else if (data.status === "paused") entry.task.state = "unknown";
      entry.task.outputUnavailable = false;
      if (data.version === entry.version && previousState === entry.task.state && !previouslyUnavailable) return;
      entry.version = data.version;
      applyOutput(entry, data);
      publish(entry, "update");
    });
    entry.timeout = setTimeout(() => {
      entry.unsubscribeReply?.(); entry.unsubscribeReply = undefined; entry.timeout = undefined;
      if (active.has(entry.task.id) && (entry.task.state !== "unknown" || !entry.task.outputUnavailable)) {
        entry.task.state = "unknown"; entry.task.outputUnavailable = true; publish(entry, "update");
      }
    }, 1000);
    bus.emit("subagents:rpc:workflow_get", { requestId, workflowId: entry.task.id });
  }
  if (options.events) {
    unsubs.push(options.events.on("subagents:workflow_started", (data) => {
      if (!record(data) || typeof data.id !== "string") return;
      if (typeof data.toolCallId === "string" && pending.has(data.toolCallId)) starts.set(data.id, data);
      if (starts.size > 1000) starts.delete(starts.keys().next().value!);
    }));
    unsubs.push(options.events.on("subagents:workflow_settled", (data) => {
      if (!record(data) || typeof data.id !== "string") return;
      const entry = active.get(data.id);
      if (entry) settle(entry, data);
      else if (pending.size) {
        early.set(data.id, data);
        if (early.size > 1000) early.delete(early.keys().next().value!);
      }
    }));
  }
  unsubs.push(options.subscribeSession((event) => {
    if (!record(event) || typeof event.toolCallId !== "string") return;
    if (event.type === "tool_execution_start" && event.toolName === "SubagentWorkflow") {
      pending.set(event.toolCallId, record(event.args) && typeof event.args.name === "string" ? event.args.name : "Workflow");
      return;
    }
    if (event.type !== "tool_execution_end") return;
    const name = pending.get(event.toolCallId);
    if (!name) return;
    pending.delete(event.toolCallId);
    if (event.isError || !record(event.result) || !record(event.result.details) || typeof event.result.details.taskId !== "string") return;
    const id = event.result.details.taskId;
    const started = starts.get(id); starts.delete(id);
    const now = new Date().toISOString();
    const startedAt = typeof started?.startedAt === "number" && Number.isFinite(started.startedAt) && !Number.isNaN(new Date(started.startedAt).getTime()) ? new Date(started.startedAt).toISOString() : now;
    const entry: Entry = { task: { id, sessionId: options.sessionId, source: "workflow", ownerToolCallId: event.toolCallId, name: typeof started?.name === "string" ? started.name : name, state: "running", startedAt, updatedAt: now, output: "", outputTruncated: false } };
    active.set(id, entry);
    publish(entry, "start");
    const ended = early.get(id); early.delete(id);
    if (ended) { settle(entry, ended); return; }
    if (options.events?.emit) entry.timer = setInterval(() => query(entry), 1000);
    else { entry.task.state = "unknown"; entry.task.outputUnavailable = true; publish(entry, "update"); }
  }));
  return () => {
    disposed = true;
    for (const unsubscribe of unsubs) unsubscribe();
    for (const entry of active.values()) clear(entry);
    active.clear(); pending.clear(); early.clear(); starts.clear();
  };
}
