import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SessionDiagnostics } from "@pace/core";
import { useSessionDiagnostics } from "./use-session-diagnostics";

function report(sessionId: string): SessionDiagnostics {
  return {
    sessionId,
    checkoutRoot: "/repo",
    generatedAt: "2026-12-19T10:00:00.000Z",
    checks: [],
    diagnostics: [],
    truncated: false,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useSessionDiagnostics", () => {
  it("drops an in-flight result after a session switch without locking the next run", async () => {
    const oldRun = deferred<SessionDiagnostics>();
    const newRun = deferred<SessionDiagnostics>();
    const run = vi.fn()
      .mockImplementationOnce(() => oldRun.promise)
      .mockImplementationOnce(() => newRun.promise);

    const { result, rerender } = renderHook(
      ({ sessionId }: { sessionId: string }) => useSessionDiagnostics({ sessionId, run }),
      { initialProps: { sessionId: "old" } },
    );

    // Fire without awaiting: the deferred is resolved only after the switch.
    act(() => { void result.current.run(); });
    expect(run).toHaveBeenCalledTimes(1);
    expect(result.current.running).toBe(true);

    act(() => { rerender({ sessionId: "new" }); });
    act(() => { void result.current.run(); });
    expect(run).toHaveBeenCalledTimes(2);

    await act(async () => {
      oldRun.resolve(report("old"));
      newRun.resolve(report("new"));
      await Promise.all([oldRun.promise, newRun.promise]);
    });

    await waitFor(() => expect(result.current.report?.sessionId).toBe("new"));
    await waitFor(() => expect(result.current.running).toBe(false));
  });

  it("does not apply a stale result after clear", async () => {
    const pending = deferred<SessionDiagnostics>();
    const run = vi.fn(() => pending.promise);
    const { result } = renderHook(() => useSessionDiagnostics({ sessionId: "s", run }));

    act(() => { void result.current.run(); });
    expect(result.current.running).toBe(true);
    act(() => { result.current.clear(); });
    await act(async () => {
      pending.resolve(report("s"));
      await pending.promise;
    });

    expect(result.current.report).toBeNull();
    expect(result.current.running).toBe(false);
  });
});
