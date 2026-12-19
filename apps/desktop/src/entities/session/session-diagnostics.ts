import { invoke } from "@/shared/runtime";
import type { SessionDiagnostics } from "@pace/core";

/** User-triggered read only: the backend runs fixed checks on the checkout. */
export function runSessionDiagnostics(sessionId: string) {
  return invoke<SessionDiagnostics>("run_session_diagnostics", { sessionId });
}
