import { describe, expect, it, vi } from "vitest";
import {
  buildDiagnosticCommandLine,
  collectSessionDiagnostics,
  parseSessionDiagnostics,
  type SessionDiagnosticsRunner,
} from "./session-diagnostics";

describe("session diagnostics parsing", () => {
  it("parses TypeScript, ESLint stylish and ESLint unix output into one shape", () => {
    const output = [
      "src/a.ts(12,3): error TS2322: Type 'string' is not assignable to type 'number'.",
      "/repo/src/b.ts",
      "  4:7  warning  'x' is defined but never used  no-unused-vars",
      "src/c.ts:8:9: error - Unexpected token (parse-error)",
      "✖ 3 problems (2 errors, 1 warning)",
    ].join("\n");

    expect(parseSessionDiagnostics("typecheck", output, "/repo")).toEqual([
      {
        source: "typecheck",
        severity: "error",
        file: "src/a.ts",
        line: 12,
        column: 3,
        message: "Type 'string' is not assignable to type 'number'.",
        code: "TS2322",
      },
      {
        source: "typecheck",
        severity: "warning",
        file: "src/b.ts",
        line: 4,
        column: 7,
        message: "'x' is defined but never used",
        code: "no-unused-vars",
      },
      {
        source: "typecheck",
        severity: "error",
        file: "src/c.ts",
        line: 8,
        column: 9,
        message: "Unexpected token",
        code: "parse-error",
      },
    ]);
  });

  it("deduplicates identical diagnostics and strips ANSI colors", () => {
    const line = "src/a.ts(1,1): error TS1001: broken";
    const output = [
      `\x1b[31m${line}\x1b[0m`,
      line,
    ].join("\n");

    expect(parseSessionDiagnostics("typecheck", output, "/repo")).toHaveLength(1);
  });

  it("parses the real ESLint unix formatter output with [Error/rule] suffix", () => {
    const output = [
      "src/a.ts:3:9: Missing return type [Error/@typescript-eslint/explicit-module-boundary-types]",
      "src/b.ts:7:2: Unused variable [Warning/no-unused-vars]",
      "src/c.ts:11:5: Something odd [Warn]",
    ].join("\n");

    expect(parseSessionDiagnostics("lint", output, "/repo")).toEqual([
      {
        source: "lint",
        severity: "error",
        file: "src/a.ts",
        line: 3,
        column: 9,
        message: "Missing return type",
        code: "@typescript-eslint/explicit-module-boundary-types",
      },
      {
        source: "lint",
        severity: "warning",
        file: "src/b.ts",
        line: 7,
        column: 2,
        message: "Unused variable",
        code: "no-unused-vars",
      },
      {
        source: "lint",
        severity: "warning",
        file: "src/c.ts",
        line: 11,
        column: 5,
        message: "Something odd",
        code: undefined,
      },
    ]);
  });
});

describe("buildDiagnosticCommandLine", () => {
  it("quotes executables and arguments containing spaces", () => {
    expect(
      buildDiagnosticCommandLine("C:\\Program Files\\nodejs\\npm.cmd", [
        "run",
        "typecheck",
      ]),
    ).toBe('"C:\\Program Files\\nodejs\\npm.cmd" run typecheck');
  });

  it("escapes embedded double quotes and leaves simple tokens untouched", () => {
    expect(buildDiagnosticCommandLine("bun", ["run", 'say "hi"'])).toBe(
      'bun run "say ""hi"""',
    );
    expect(buildDiagnosticCommandLine("npm", ["run", "lint"])).toBe("npm run lint");
  });
});

describe("collectSessionDiagnostics", () => {
  it("runs only the two fixed scripts and records their checks", async () => {
    const runner = vi.fn<SessionDiagnosticsRunner>(async ({ args }) => ({
      stdout: args[args.length - 1] === "typecheck"
        ? "src/a.ts(2,4): error TS1001: broken\n"
        : "/repo/src/b.ts\n  1:2  warning  unused  no-unused-vars\n",
      stderr: "",
      exitCode: args[args.length - 1] === "typecheck" ? 2 : 0,
      durationMs: 10,
    }));
    const fixedNow = () => new Date("2026-12-19T10:00:00.000Z");

    const report = await collectSessionDiagnostics({
      checkoutRoot: "/repo",
      now: fixedNow,
      runner,
      sessionId: "session-1",
    });

    expect(runner).toHaveBeenCalledTimes(2);
    expect(runner.mock.calls.map(([call]) => call.args.slice(-2))).toEqual([
      ["run", "typecheck"],
      ["run", "lint"],
    ]);
    expect(report.checks.map((check) => check.source)).toEqual(["typecheck", "lint"]);
    expect(report.checks[0]?.ok).toBe(false);
    expect(report.checks[1]?.ok).toBe(true);
    expect(report.diagnostics.map((item) => [item.source, item.severity])).toEqual([
      ["typecheck", "error"],
      ["lint", "warning"],
    ]);
    expect(report.generatedAt).toBe("2026-12-19T10:00:00.000Z");
  });

  it("keeps a failed process as an actionable check instead of throwing", async () => {
    const runner = vi.fn<SessionDiagnosticsRunner>(async ({ args }) => {
      if (args[args.length - 1] === "typecheck") throw new Error("bun not found");
      return { stdout: "", stderr: "", exitCode: 0, durationMs: 1 };
    });

    const report = await collectSessionDiagnostics({
      checkoutRoot: "/repo",
      runner,
      sessionId: "session-1",
    });
    const typecheck = report.checks.find((check) => check.source === "typecheck");

    expect(typecheck).toMatchObject({ ok: false, exitCode: null, error: "bun not found" });
    expect(report.checks).toHaveLength(2);
    expect(report.diagnostics).toEqual([]);
  });

  it("surfaces a null-exit failure message in check.error", async () => {
    const runner = vi.fn<SessionDiagnosticsRunner>(async ({ args }) => {
      if (args[args.length - 1] === "typecheck") {
        return {
          stdout: "",
          stderr: "spawn ENOENT",
          exitCode: null,
          durationMs: 5,
        };
      }
      return { stdout: "", stderr: "", exitCode: 0, durationMs: 1 };
    });

    const report = await collectSessionDiagnostics({
      checkoutRoot: "/repo",
      runner,
      sessionId: "session-1",
    });
    const typecheck = report.checks.find((check) => check.source === "typecheck");

    expect(typecheck).toMatchObject({ ok: false, exitCode: null, error: "spawn ENOENT" });
  });
});
