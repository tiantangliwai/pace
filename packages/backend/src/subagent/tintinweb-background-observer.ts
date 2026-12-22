import { limitBackgroundTaskOutput, type BackgroundTask, type BackgroundTaskState } from "@pace/core";

type ChildSession = { subscribe(listener: (event: unknown) => void): () => void };
type AgentRegistry = { getRecord(id: string): { session?: ChildSession; status?: string } | undefined };
type TrackInput = { agentId: string; ownerToolCallId: string; sessionId: string; name: string };
type Entry = {
  task: BackgroundTask;
  parts: Map<string, string>;
  textPart: number;
  timer?: ReturnType<typeof setInterval>;
  outputTimer?: ReturnType<typeof setTimeout>;
  unsubscribe?: () => void;
  disposed: boolean;
  startedMs: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function resultText(value: unknown): string | undefined {
  if (!isRecord(value) || !Array.isArray(value.content)) return undefined;
  const texts = value.content.filter((part) => isRecord(part) && part.type === "text" && typeof part.text === "string");
  return texts.length ? texts.map((part) => (part as { text: string }).text).join("\n") : undefined;
}

/** Observe only child sessions exposed by the loaded extension; never consume their results. */
export function createTintinwebBackgroundObserver(options: {
  registry: () => AgentRegistry | undefined;
  onUpdate: (task: BackgroundTask, phase: "start" | "update" | "end") => void;
  now?: () => Date;
}) {
  const entries = new Map<string, Entry>();
  const now = options.now ?? (() => new Date());
  let disposed = false;

  function cleanup(entry: Entry) {
    entry.disposed = true;
    if (entry.timer) clearInterval(entry.timer);
    entry.timer = undefined;
    if (entry.outputTimer) clearTimeout(entry.outputTimer);
    entry.outputTimer = undefined;
    entry.unsubscribe?.();
    entry.unsubscribe = undefined;
  }

  function publish(entry: Entry, phase: "start" | "update" | "end") {
    if (disposed || entry.disposed) return;
    entry.task.updatedAt = now().toISOString();
    options.onUpdate({ ...entry.task }, phase);
  }

  function updatePart(entry: Entry, key: string, text: string) {
    const limitedPart = limitBackgroundTaskOutput(text);
    entry.task.outputTruncated ||= limitedPart.truncated;
    entry.parts.set(key, limitedPart.output);
    // Old completed pieces are evicted to keep each observation bounded.
    while (entry.parts.size > 1) {
      const joined = [...entry.parts.values()].join("");
      const limited = limitBackgroundTaskOutput(joined);
      if (!limited.truncated && entry.parts.size <= 200) break;
      const first = entry.parts.keys().next().value;
      if (first === undefined) break;
      entry.parts.delete(first);
      entry.task.outputTruncated = true;
    }
    const output = limitBackgroundTaskOutput([...entry.parts.values()].join(""));
    entry.task.output = output.output;
    entry.task.outputTruncated ||= output.truncated;
    if (!entry.outputTimer) entry.outputTimer = setTimeout(() => {
      entry.outputTimer = undefined;
      publish(entry, "update");
    }, 100);
  }

  function onChildEvent(entry: Entry, event: unknown) {
    if (disposed || entry.disposed || !isRecord(event)) return;
    if (event.type === "tool_execution_update" || event.type === "tool_execution_end") {
      if (typeof event.toolCallId !== "string") return;
      const text = resultText(event.type === "tool_execution_update" ? event.partialResult : event.result);
      if (text !== undefined) updatePart(entry, `tool:${event.toolCallId}`, text);
    } else if (event.type === "message_update" && isRecord(event.assistantMessageEvent)) {
      const delta = event.assistantMessageEvent;
      if (delta.type === "text_delta" && typeof delta.delta === "string") {
        const key = `text:${entry.textPart}`;
        updatePart(entry, key, (entry.parts.get(key) ?? "") + delta.delta);
      }
    } else if (event.type === "message_end") {
      const key = `text:${entry.textPart}`;
      if (!entry.parts.has(key) && isRecord(event.message) && event.message.role === "assistant") {
        const text = resultText(event.message);
        if (text) updatePart(entry, key, text);
      }
      entry.textPart += 1;
    }
  }

  function track(input: TrackInput) {
    if (disposed) return;
    const prior = entries.get(input.agentId);
    if (prior) cleanup(prior);
    const time = now().toISOString();
    const entry: Entry = {
      task: { id: input.agentId, sessionId: input.sessionId, source: "agent", ownerToolCallId: input.ownerToolCallId, name: input.name, state: "running", startedAt: time, updatedAt: time, output: "", outputTruncated: false },
      parts: new Map(), textPart: 0, disposed: false, startedMs: Date.now(),
    };
    entries.set(input.agentId, entry);
    publish(entry, "start");
    entry.timer = setInterval(() => {
      if (disposed || entry.disposed) return;
      const session = options.registry()?.getRecord(input.agentId)?.session;
      if (session && typeof session.subscribe === "function") {
        clearInterval(entry.timer);
        entry.timer = undefined;
        const unsubscribe = session.subscribe((event) => onChildEvent(entry, event));
        if (entry.disposed || disposed) unsubscribe();
        else entry.unsubscribe = unsubscribe;
      } else if (Date.now() - entry.startedMs >= 30_000) {
        clearInterval(entry.timer);
        entry.timer = undefined;
        entry.task.outputUnavailable = true;
        publish(entry, "update");
      }
    }, 250);
  }

  function settle(agentId: string, state: Extract<BackgroundTaskState, "completed" | "failed" | "cancelled" | "unknown">, finalText?: string) {
    const entry = entries.get(agentId);
    if (!entry || entry.disposed || disposed) return;
    if (finalText && !entry.task.output.endsWith(finalText)) {
      const output = limitBackgroundTaskOutput(`${entry.task.output}${entry.task.output ? "\n" : ""}${finalText}`);
      entry.task.output = output.output;
      entry.task.outputTruncated ||= output.truncated;
    }
    entry.task.state = state;
    if (!entry.unsubscribe && !entry.task.output) entry.task.outputUnavailable = true;
    else if (entry.task.output) entry.task.outputUnavailable = false;
    publish(entry, "end");
    cleanup(entry);
    entries.delete(agentId);
  }

  function dispose() {
    disposed = true;
    for (const entry of entries.values()) cleanup(entry);
    entries.clear();
  }

  return { track, settle, dispose };
}
