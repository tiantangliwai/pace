import { afterEach, describe, expect, it, vi } from "vitest";
import { createChildApprovalBridge } from "./session-process-approval";
import type { ApprovalRequest, ApprovalResolution } from "@pace/core";
import type { SessionProcessMessage } from "./session-process-protocol";

const request = (id: number): ApprovalRequest => ({
  id,
  sessionId: "session-1",
  piSessionId: "pi-1",
  kind: "confirm",
  title: "Allow tool?",
  message: "write_file",
  timeoutMs: 30_000,
});

afterEach(() => vi.useRealTimers());

describe("child approval bridge", () => {
  it("sends a ui_request and resolves it by the correlated id", async () => {
    const sent: SessionProcessMessage[] = [];
    const bridge = createChildApprovalBridge(message => sent.push(message));

    const first = bridge.requester(request(1));
    const second = bridge.requester(request(2));

    expect(sent).toEqual([
      { type: "ui_request", request: request(1) },
      { type: "ui_request", request: request(2) },
    ]);

    bridge.resolveUiResponse({ id: 2, confirmed: false });
    bridge.resolveUiResponse({ id: 1, confirmed: true });

    await expect(first).resolves.toEqual({ id: 1, confirmed: true });
    await expect(second).resolves.toEqual({ id: 2, confirmed: false });
  });

  it("ignores a response with no matching pending request", () => {
    const bridge = createChildApprovalBridge(() => {});
    expect(() => bridge.resolveUiResponse({ id: 99, confirmed: true })).not.toThrow();
  });

  it("resolves each request only once", async () => {
    const bridge = createChildApprovalBridge(() => {});
    const spy = vi.fn();
    const promise = bridge.requester(request(1)).then(spy);
    bridge.resolveUiResponse({ id: 1, confirmed: true, remember: "session" });
    bridge.resolveUiResponse({ id: 1, confirmed: false });
    await promise;
    expect(spy).toHaveBeenCalledOnce();
    expect(spy).toHaveBeenCalledWith({ id: 1, confirmed: true, remember: "session" });
  });

  it("fails closed on timeout and ignores a late parent response", async () => {
    vi.useFakeTimers();
    const bridge = createChildApprovalBridge(() => {});
    const promise = bridge.requester({ ...request(7), timeoutMs: 25 });

    await vi.advanceTimersByTimeAsync(25);
    await expect(promise).resolves.toEqual({ id: 7, confirmed: false, remember: "once" });
    expect(() => bridge.resolveUiResponse({ id: 7, confirmed: true })).not.toThrow();
  });
});
