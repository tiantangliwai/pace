import type { SessionDiagnostics } from "@pace/core";

/**
 * Read-only diagnostics view shared by the Changes and Files surfaces. Rows
 * are navigation targets only; the result is never added to the conversation.
 */

function counts(report: SessionDiagnostics | null) {
  let errors = 0;
  let warnings = 0;
  for (const diagnostic of report?.diagnostics ?? []) {
    if (diagnostic.severity === "error") errors += 1;
    else if (diagnostic.severity === "warning") warnings += 1;
  }
  return { errors, warnings, total: report?.diagnostics.length ?? 0 };
}

export function sessionDiagnosticCounts(report: SessionDiagnostics | null) {
  return counts(report);
}

export function SessionDiagnosticsList({
  report,
  error,
  running,
  onOpenFile,
}: {
  report: SessionDiagnostics | null;
  error: string | null;
  running: boolean;
  onOpenFile?: (path: string, line: number) => void;
}) {
  if (!report && !error && !running) return null;

  const { errors, warnings, total } = counts(report);
  const failedChecks = (report?.checks ?? []).filter((check) => check.error);

  return (
    <section
      aria-label="Session diagnostics"
      className="shrink-0 border-b border-separator bg-surface px-3 py-2"
      data-testid="session-diagnostics"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-xs font-semibold text-foreground">Diagnostics</h3>
        {report ? (
          <p className="text-xs text-muted" data-testid="session-diagnostics-summary">
            {errors} errors · {warnings} warnings · {total} total
          </p>
        ) : null}
        {running ? (
          <p className="text-xs text-muted" role="status">Running checks…</p>
        ) : null}
      </div>

      {error ? (
        <p className="mt-1 text-xs text-danger" role="alert">{error}</p>
      ) : null}

      {failedChecks.map((check) => (
        <p className="mt-1 text-xs text-danger" key={check.source} role="alert">
          {check.source}: {check.error}
        </p>
      ))}

      {report && total === 0 && failedChecks.length === 0 ? (
        <p className="mt-1 text-xs text-muted">No diagnostics reported.</p>
      ) : null}

      {report && total > 0 ? (
        <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto">
          {report.diagnostics.map((diagnostic, index) => {
            const severityClass =
              diagnostic.severity === "error"
                ? "text-danger"
                : diagnostic.severity === "warning"
                  ? "text-warning"
                  : "text-muted";
            return (
              <li key={`${diagnostic.source}:${diagnostic.file}:${diagnostic.line}:${diagnostic.column}:${index}`}>
                <button
                  className="flex w-full min-w-0 cursor-pointer items-baseline gap-2 rounded px-1 py-0.5 text-left text-xs hover:bg-surface-hover"
                  data-testid="session-diagnostics-row"
                  type="button"
                  onClick={() => onOpenFile?.(diagnostic.file, diagnostic.line)}
                >
                  <span className={`shrink-0 font-semibold ${severityClass}`}>
                    {diagnostic.severity}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-mono text-foreground" title={diagnostic.file}>
                    {diagnostic.file}:{diagnostic.line}:{diagnostic.column}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-muted" title={diagnostic.message}>
                    {diagnostic.message}
                  </span>
                  {diagnostic.code ? (
                    <span className="shrink-0 font-mono text-muted">{diagnostic.code}</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
