import { useCallback, useEffect, useRef, useState } from "react";
import type { SessionDiagnostics } from "@pace/core";
import { runSessionDiagnostics as runRemote } from "@/entities/session/session-diagnostics";

/**
 * Diagnostics are deliberately not a background query: a Session checkout may
 * be written by a running agent, so the checks start only when the user asks.
 */
export type SessionDiagnosticsView = {
  report: SessionDiagnostics | null;
  error: string | null;
  running: boolean;
  run: () => Promise<void>;
  clear: () => void;
};

export function useSessionDiagnostics({
  sessionId,
  run = runRemote,
}: {
  sessionId: string | null;
  run?: (sessionId: string) => Promise<SessionDiagnostics>;
}): SessionDiagnosticsView {
  const generation = useRef(0);
  const inFlight = useRef(false);
  const [report, setReport] = useState<SessionDiagnostics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    generation.current += 1;
    inFlight.current = false;
    setReport(null);
    setError(null);
    setRunning(false);
  }, [sessionId]);

  const execute = useCallback(async () => {
    if (!sessionId || inFlight.current) return;
    const currentGeneration = generation.current;
    inFlight.current = true;
    setRunning(true);
    setError(null);
    try {
      const next = await run(sessionId);
      if (currentGeneration === generation.current) {
        setReport(next);
      }
    } catch (cause) {
      if (currentGeneration === generation.current) {
        setReport(null);
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    } finally {
      inFlight.current = false;
      if (currentGeneration === generation.current) setRunning(false);
    }
  }, [run, sessionId]);

  const clear = useCallback(() => {
    generation.current += 1;
    setReport(null);
    setError(null);
    setRunning(false);
  }, []);

  return { report, error, running, run: execute, clear };
}
