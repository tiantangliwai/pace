import type { BackgroundTask } from "@pace/core";
import type { PiEventBus } from "./shim";
import { parseTintinwebAgentResult } from "./tintinweb";
import { createTintinwebBackgroundObserver } from "./tintinweb-background-observer";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Bridge Agent calls and lifecycle notifications without inferring ownership from event ordering. */
export function observeTintinwebBackgroundTasks(options: {
  sessionId: string;
  events?: PiEventBus;
  subscribeSession: (listener: (event: unknown) => void) => () => void;
  onUpdate: (task: BackgroundTask, phase: "start" | "update" | "end") => void;
}) {
  const pending = new Map<string, { name: string; background: boolean }>();
  const active = new Set<string>();
  const terminal = new Map<string, { state: "completed" | "failed" | "cancelled"; text?: string }>();
  const observer = createTintinwebBackgroundObserver({
    registry: () => {
      const manager = (globalThis as Record<symbol, unknown>)[Symbol.for("pi-subagents:manager")];
      if (!isRecord(manager) || typeof manager.getRecord !== "function") return undefined;
      const getRecord = manager.getRecord.bind(manager) as (id: string) => unknown;
      return {
        getRecord(id) {
          const record = getRecord(id);
          if (!isRecord(record) || !isRecord(record.session) || typeof record.session.subscribe !== "function") return undefined;
          const subscribe = record.session.subscribe.bind(record.session) as (listener: (event: unknown) => void) => () => void;
          return { session: { subscribe } };
        },
      };
    },
    onUpdate: options.onUpdate,
  });
  const listeners: Array<() => void> = [];
  const settle = (data: unknown, state: "completed" | "failed" | "cancelled") => {
    if (!isRecord(data) || typeof data.id !== "string") return;
    const text = typeof data.result === "string" ? data.result : typeof data.error === "string" ? data.error : undefined;
    if (active.delete(data.id)) observer.settle(data.id, state, text);
    else if (pending.size > 0) {
      terminal.set(data.id, { state, text });
      if (terminal.size > 1_000) terminal.delete(terminal.keys().next().value!);
    }
  };
  if (options.events) {
    listeners.push(options.events.on("subagents:completed", (data) => settle(data, "completed")));
    listeners.push(options.events.on("subagents:failed", (data) => {
      const cancelled = isRecord(data) && (data.status === "stopped" || data.status === "aborted");
      settle(data, cancelled ? "cancelled" : "failed");
    }));
  }
  listeners.push(options.subscribeSession((event) => {
    if (!isRecord(event) || typeof event.toolCallId !== "string") return;
    if (event.type === "tool_execution_start" && event.toolName === "Agent") {
      const args = isRecord(event.args) ? event.args : {};
      if (typeof args.resume === "string") terminal.delete(args.resume);
      pending.set(event.toolCallId, {
        name: typeof args.description === "string" ? args.description : "Agent",
        background: args.run_in_background === true || args.run_in_background === "true",
      });
      return;
    }
    if (event.type !== "tool_execution_end") return;
    const call = pending.get(event.toolCallId);
    if (!call) return;
    pending.delete(event.toolCallId);
    const parsed = parseTintinwebAgentResult(event.result);
    if (event.isError || !parsed.sourceAgentId || (!call.background && parsed.status !== "background")) {
      if (!pending.size) terminal.clear();
      return;
    }
    const agentId = parsed.sourceAgentId;
    observer.track({ agentId, ownerToolCallId: event.toolCallId, sessionId: options.sessionId, name: call.name });
    const state = terminal.get(agentId);
    if (state) {
      terminal.delete(agentId);
      observer.settle(agentId, state.state, state.text);
    } else {
      active.add(agentId);
    }
    if (!pending.size) terminal.clear();
  }));
  return () => {
    for (const unsubscribe of listeners) unsubscribe();
    observer.dispose();
    active.clear();
    pending.clear();
    terminal.clear();
  };
}
