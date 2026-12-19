// Global queue for narrow extension approval dialogs. A Pi extension calling
// ui.confirm/select/input emits an `approval_requested` Gateway event; the
// dialog shows one request at a time and resolves it back through the Gateway.
// Kept outside PiRuntimeBridge so every bridge/mock stays unchanged.

import {
  failClosedApprovalResolution,
  type ApprovalRequest,
  type ApprovalResolution,
} from "@pace/core";
import { onBackendEvent, invoke } from "@/shared/runtime";

export type ApprovalStore = {
  subscribe(listener: () => void): () => void;
  getSnapshot(): ApprovalRequest | null;
  resolve(resolution: ApprovalResolution): Promise<void>;
  dispose(): void;
};

type Deps = {
  subscribeBackend: (listener: (event: { type: string; event: { type: string; payload: Record<string, unknown> } }) => void) => () => void;
  invokeCommand: <T>(command: string, args?: Record<string, unknown>) => Promise<T>;
};

export function createApprovalStore(deps: Deps): ApprovalStore {
  const queue: ApprovalRequest[] = [];
  const listeners = new Set<() => void>();
  let current: ApprovalRequest | null = null;
  let resolving = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const notify = () => { for (const listener of listeners) listener(); };
  const clearTimer = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const settle = async (resolution: ApprovalResolution) => {
    if (!current || resolving || resolution.id !== current.id) return;
    clearTimer();
    resolving = true;
    const active = current;
    current = null;
    notify();
    try {
      await deps.invokeCommand("resolve_approval", {
        piSessionId: active.piSessionId,
        id: resolution.id,
        ...(resolution.confirmed !== undefined ? { confirmed: resolution.confirmed } : {}),
        ...(resolution.value !== undefined ? { value: resolution.value } : {}),
        ...(resolution.remember ? { remember: resolution.remember } : {}),
      });
    } finally {
      resolving = false;
      pump();
    }
  };
  const pump = () => {
    if (resolving || current) return;
    clearTimer();
    current = queue.shift() ?? null;
    if (current) {
      const active = current;
      timer = setTimeout(() => {
        void settle(failClosedApprovalResolution(active));
      }, active.timeoutMs);
    }
    notify();
  };
  const fromPayload = (payload: Record<string, unknown>): ApprovalRequest | null => {
    if (
      typeof payload.id !== "number" ||
      typeof payload.sessionId !== "string" ||
      typeof payload.piSessionId !== "string" ||
      (payload.kind !== "confirm" && payload.kind !== "select" && payload.kind !== "input") ||
      typeof payload.title !== "string" ||
      typeof payload.message !== "string" ||
      typeof payload.timeoutMs !== "number"
    ) {
      return null;
    }
    return payload as unknown as ApprovalRequest;
  };

  const unsubscribe = deps.subscribeBackend((event) => {
    if (event.type !== "event" || event.event.type !== "approval_requested") return;
    const request = fromPayload(event.event.payload);
    if (!request) return;
    queue.push(request);
    pump();
  });

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => current,
    resolve(resolution) {
      return settle(resolution);
    },
    dispose() {
      clearTimer();
      unsubscribe();
      listeners.clear();
      queue.length = 0;
      current = null;
    },
  };
}

export const approvalStore = createApprovalStore({
  subscribeBackend: onBackendEvent,
  invokeCommand: invoke,
});
