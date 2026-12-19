// Narrow extension UI approval channel. Pi extensions call ui.confirm/select/
// input; Pace routes only those three dialog methods to the renderer instead
// of building a general `ctx.ui` bridge (see .scratch/mcp-extension-ui/HANDOFF.md
// and docs/adr/0046-load-pi-builtin-extensions.md). TUI-only methods such as
// custom/setWidget/editor are deliberately absent: they keep the no-op default.

export type ApprovalKind = "confirm" | "select" | "input";

/** How long an approval waits before the SDK default is used (fail-closed). */
export const APPROVAL_TIMEOUT_MS = 30_000;

export type ApprovalOption = {
  label: string;
  value: string;
};

export type ApprovalRequest = {
  /** Correlation id, unique within a session process. */
  id: number;
  sessionId: string;
  piSessionId: string;
  kind: ApprovalKind;
  title: string;
  message: string;
  /** Options for `select`. */
  options?: ApprovalOption[];
  /** Prefill for `input`. */
  placeholder?: string;
  timeoutMs: number;
};

export type ApprovalRememberScope = "once" | "session" | "project";

export type ApprovalResolution = {
  id: number;
  /** confirm: the boolean answer. select/input: the chosen value, or null to cancel. */
  confirmed?: boolean;
  value?: string | null;
  remember?: ApprovalRememberScope;
};

/** Timeout and lost-channel path: never turn a permission gate into an approval. */
export function failClosedApprovalResolution(
  request: Pick<ApprovalRequest, "id" | "kind">,
): ApprovalResolution {
  return request.kind === "confirm"
    ? { id: request.id, confirmed: false, remember: "once" }
    : { id: request.id, value: null, remember: "once" };
}
