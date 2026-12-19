import { afterEach, describe, expect, it, vi } from "vitest";
import { createApprovalStore } from "./approval-store";
import type { ApprovalRequest } from "@pace/core";

type Envelope = { type: string; event: { type: string; payload: Record<string, unknown> } };
type DepsInvoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

function harness() {
  let emit: (event: Envelope) => void = () => {};
  const invokeCommand = vi.fn(async () => ({}));
  const store = createApprovalStore({
    subscribeBackend: (listener) => { emit = listener as typeof emit; return () => {}; },
    invokeCommand: invokeCommand as DepsInvoke,
  });
  const raise = (request: ApprovalRequest) =>
    emit({ type: "event", event: { type: "approval_requested", payload: request as unknown as Record<string, unknown> } });
  const raiseRaw = (event: Envelope) => emit(event);
  return { store, invokeCommand, raise, raiseRaw };
}

const request = (id: number): ApprovalRequest => ({
  id, sessionId: "s", piSessionId: "pi", kind: "confirm",
  title: "Allow?", message: "write_file", timeoutMs: 30_000,
});

afterEach(() => vi.useRealTimers());

describe("approval store", () => {
  it("queues requests and shows one at a time", () => {
    const { store, raise } = harness();
    raise(request(1));
    raise(request(2));
    expect(store.getSnapshot()?.id).toBe(1);
  });

  it("ignores malformed approval events", () => {
    const { store, raiseRaw } = harness();
    raiseRaw({ type: "event", event: { type: "approval_requested", payload: { id: "not-a-number" } } });
    raiseRaw({ type: "event", event: { type: "something_else", payload: request(9) as unknown as Record<string, unknown> } });
    expect(store.getSnapshot()).toBeNull();
  });

  it("invokes resolve_approval with the decision and pumps the next request", async () => {
    const { store, raise, invokeCommand } = harness();
    raise(request(1));
    raise(request(2));
    await store.resolve({ id: 1, confirmed: true, remember: "session" });
    expect(invokeCommand).toHaveBeenCalledWith("resolve_approval", {
      piSessionId: "pi", id: 1, confirmed: true, remember: "session",
    });
    expect(store.getSnapshot()?.id).toBe(2);
  });

  it("maps select value through to the command", async () => {
    const { store, raise, invokeCommand } = harness();
    raise({ ...request(3), kind: "select" });
    await store.resolve({ id: 3, value: "beta" });
    expect(invokeCommand).toHaveBeenCalledWith("resolve_approval", {
      piSessionId: "pi", id: 3, value: "beta",
    });
  });

  it("auto-denies a timed-out request and pumps the queue", async () => {
    vi.useFakeTimers();
    const { store, raise, invokeCommand } = harness();
    raise(request(1));
    raise(request(2));

    await vi.advanceTimersByTimeAsync(30_000);

    expect(invokeCommand).toHaveBeenCalledWith("resolve_approval", {
      piSessionId: "pi", id: 1, confirmed: false, remember: "once",
    });
    expect(store.getSnapshot()?.id).toBe(2);
  });

  it("fails a timed-out select closed instead of choosing an option", async () => {
    vi.useFakeTimers();
    const { store, raise, invokeCommand } = harness();
    raise({ ...request(4), kind: "select" });

    await vi.advanceTimersByTimeAsync(30_000);

    expect(invokeCommand).toHaveBeenCalledWith("resolve_approval", {
      piSessionId: "pi", id: 4, value: null, remember: "once",
    });
    expect(store.getSnapshot()).toBeNull();
  });
});
