/**
 * Optional, read-only diagnostics for a Session checkout. Pace runs a fixed
 * set of local checks when the user asks, parses their text output and shows
 * the result in Changes / Files. Nothing here is injected back into the model.
 */

export type SessionDiagnosticSource = "typecheck" | "lint";

export type SessionDiagnosticSeverity = "error" | "warning" | "info";

export type SessionDiagnostic = {
  source: SessionDiagnosticSource;
  severity: SessionDiagnosticSeverity;
  /** Checkout-root-relative path when the output carries one. */
  file: string;
  line: number;
  column: number;
  message: string;
  code?: string;
};

export type SessionDiagnosticCheck = {
  source: SessionDiagnosticSource;
  command: string;
  ok: boolean;
  exitCode: number | null;
  durationMs: number;
  /** ANSI-stripped, bounded output for the check. */
  output: string;
  /** Set when the process could not be started or timed out. */
  error?: string;
};

export type SessionDiagnostics = {
  sessionId: string;
  checkoutRoot: string;
  generatedAt: string;
  checks: SessionDiagnosticCheck[];
  diagnostics: SessionDiagnostic[];
  truncated: boolean;
};
