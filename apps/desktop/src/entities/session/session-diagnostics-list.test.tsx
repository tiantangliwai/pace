import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { SessionDiagnostics } from "@pace/core";
import { SessionDiagnosticsList } from "./session-diagnostics-list";

function report(): SessionDiagnostics {
  return {
    sessionId: "session-1",
    checkoutRoot: "/repo",
    generatedAt: "2026-12-19T10:00:00.000Z",
    checks: [
      {
        source: "typecheck",
        command: "bun run typecheck",
        ok: false,
        exitCode: 2,
        durationMs: 12,
        output: "src/a.ts(12,3): error TS2322: bad type",
      },
      {
        source: "lint",
        command: "bun run lint",
        ok: true,
        exitCode: 0,
        durationMs: 8,
        output: "",
      },
    ],
    diagnostics: [
      {
        source: "typecheck",
        severity: "error",
        file: "src/a.ts",
        line: 12,
        column: 3,
        message: "bad type",
        code: "TS2322",
      },
      {
        source: "lint",
        severity: "warning",
        file: "src/b.ts",
        line: 4,
        column: 7,
        message: "unused import",
        code: "no-unused-vars",
      },
    ],
    truncated: false,
  };
}

describe("SessionDiagnosticsList", () => {
  it("shows counts and opens a diagnostic's file and line", async () => {
    const user = userEvent.setup();
    const onOpenFile = vi.fn();

    render(
      <SessionDiagnosticsList
        error={null}
        report={report()}
        running={false}
        onOpenFile={onOpenFile}
      />,
    );

    expect(screen.getByTestId("session-diagnostics-summary")).toHaveTextContent(
      "1 errors · 1 warnings · 2 total",
    );
    const rows = screen.getAllByTestId("session-diagnostics-row");
    expect(rows).toHaveLength(2);
    await user.click(rows[0] as HTMLElement);
    expect(onOpenFile).toHaveBeenCalledWith("src/a.ts", 12);
  });

  it("surfaces a failed check without inventing diagnostics", () => {
    render(
      <SessionDiagnosticsList
        error={null}
        report={{
          ...report(),
          diagnostics: [],
          checks: [
            {
              source: "typecheck",
              command: "bun run typecheck",
              ok: false,
              exitCode: null,
              durationMs: 0,
              output: "",
              error: "bun not found",
            },
          ],
        }}
        running={false}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("bun not found");
    expect(screen.getByTestId("session-diagnostics-summary")).toHaveTextContent(
      "0 errors · 0 warnings · 0 total",
    );
    expect(screen.queryAllByTestId("session-diagnostics-row")).toHaveLength(0);
  });

  it("stays hidden until a run has been requested", () => {
    render(<SessionDiagnosticsList error={null} report={null} running={false} />);
    expect(screen.queryByTestId("session-diagnostics")).not.toBeInTheDocument();
  });
});
