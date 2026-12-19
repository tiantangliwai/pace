import { execFile } from "node:child_process";
import { isAbsolute, relative } from "node:path";
import { homedir } from "node:os";
import type {
  SessionDiagnostic,
  SessionDiagnosticCheck,
  SessionDiagnosticSource,
  SessionDiagnostics,
} from "@pace/core";
import {
  pathPrefixedWithCommandDir,
  resolvePackageManagerCommand,
} from "./package-manager-command";

/**
 * Fixed, user-triggered checks for a Session checkout. No shell string is
 * accepted from the renderer and no result is fed back to the agent.
 */

export const SESSION_DIAGNOSTIC_TIMEOUT_MS = 120_000;
const MAX_OUTPUT_CHARS = 64_000;
const MAX_DIAGNOSTICS = 500;

export type SessionDiagnosticRunResult = {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
};

export type SessionDiagnosticsRunner = (input: {
  command: string;
  args: string[];
  cwd: string;
  timeoutMs: number;
}) => Promise<SessionDiagnosticRunResult>;

let resolvedManager: string[] | undefined;

export function resolveDiagnosticsPackageManager(): string[] {
  if (!resolvedManager) {
    resolvedManager =
      resolvePackageManagerCommand({
        env: process.env,
        homeDir: homedir(),
        platform: process.platform,
      }) ?? ["npm"];
  }
  return resolvedManager;
}

export const defaultSessionDiagnosticsRunner: SessionDiagnosticsRunner = async ({
  command,
  args,
  cwd,
  timeoutMs,
}) => {
  const started = Date.now();
  const env = {
    ...process.env,
    CI: "1",
    FORCE_COLOR: "0",
    NO_COLOR: "1",
    PATH: pathPrefixedWithCommandDir(process.env.PATH ?? process.env.Path, command),
  };
  try {
    const { stdout, stderr } = await new Promise<{ stdout: string; stderr: string }>(
      (resolveResult, reject) => {
        execFile(
          command,
          args,
          {
            cwd,
            env,
            timeout: timeoutMs,
            maxBuffer: 2 * 1024 * 1024,
            shell: process.platform === "win32",
            windowsHide: true,
          },
          (error, stdout, stderr) => {
            if (error) {
              reject(Object.assign(error, { stdout: stdout ?? "", stderr: stderr ?? "" }));
              return;
            }
            resolveResult({ stdout: stdout ?? "", stderr: stderr ?? "" });
          },
        );
      },
    );
    return { stdout, stderr, exitCode: 0, durationMs: Date.now() - started };
  } catch (error) {
    const failure = error as {
      stdout?: string;
      stderr?: string;
      code?: number | string;
      killed?: boolean;
      message?: string;
    };
    const timedOut = failure.killed === true;
    return {
      stdout: failure.stdout ?? "",
      stderr:
        failure.stderr ??
        (timedOut
          ? `Timed out after ${timeoutMs}ms.`
          : failure.message ?? "The diagnostic command could not be started."),
      exitCode: typeof failure.code === "number" ? failure.code : null,
      durationMs: Date.now() - started,
    };
  }
};

function stripAnsi(value: string) {
  return value.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
}

function boundedOutput(value: string) {
  const clean = stripAnsi(value).trim();
  if (clean.length <= MAX_OUTPUT_CHARS) return { output: clean, truncated: false };
  return {
    output: `${clean.slice(0, MAX_OUTPUT_CHARS)}\n… output truncated`,
    truncated: true,
  };
}

function relativePath(file: string, cwd: string) {
  const normalized = file.trim().replace(/^\.\//, "").replace(/\\/g, "/");
  if (!normalized || !isAbsolute(file)) return normalized;
  const relativeValue = relative(cwd, file).replace(/\\/g, "/");
  return relativeValue.startsWith("..") ? normalized : relativeValue;
}

function severity(value: string): SessionDiagnostic["severity"] {
  const normalized = value.toLowerCase();
  if (normalized === "error" || normalized === "fatal") return "error";
  if (normalized === "warn" || normalized === "warning") return "warning";
  return "info";
}

const TYPESCRIPT_LINE =
  /^(.*?)\((\d+),(\d+)\):\s+(error|warning)\s+(TS\d+):\s*(.+)$/i;
const ESLINT_UNIX_LINE =
  /^(.*?):(\d+):(\d+):\s+(error|warning)\s+-\s+(.+?)(?:\s+\(([^)]+)\))?$/i;
const ESLINT_STYLISH_LINE =
  /^\s+(\d+):(\d+)\s+(error|warning)\s+(.+?)(?:\s+([A-Za-z@][\w@/.-]*))?\s*$/i;

/** Parses the two text formats the fixed checks emit; unknown lines are ignored. */
export function parseSessionDiagnostics(
  source: SessionDiagnosticSource,
  output: string,
  cwd: string,
): SessionDiagnostic[] {
  const found: SessionDiagnostic[] = [];
  const seen = new Set<string>();
  let currentFile: string | undefined;

  const add = (diagnostic: SessionDiagnostic) => {
    const key = [
      diagnostic.source,
      diagnostic.file,
      diagnostic.line,
      diagnostic.column,
      diagnostic.severity,
      diagnostic.message,
      diagnostic.code ?? "",
    ].join(":");
    if (seen.has(key) || found.length >= MAX_DIAGNOSTICS) return;
    seen.add(key);
    found.push(diagnostic);
  };

  for (const raw of stripAnsi(output).split(/\r?\n/)) {
    const line = raw.trimEnd();
    const typescript = TYPESCRIPT_LINE.exec(line);
    if (typescript) {
      add({
        source,
        severity: severity(typescript[4] ?? ""),
        file: relativePath(typescript[1] ?? "", cwd),
        line: Number(typescript[2]),
        column: Number(typescript[3]),
        message: typescript[6]?.trim() ?? "",
        code: typescript[5],
      });
      continue;
    }

    const unix = ESLINT_UNIX_LINE.exec(line);
    if (unix) {
      add({
        source,
        severity: severity(unix[4] ?? ""),
        file: relativePath(unix[1] ?? "", cwd),
        line: Number(unix[2]),
        column: Number(unix[3]),
        message: unix[5]?.trim() ?? "",
        code: unix[6],
      });
      currentFile = undefined;
      continue;
    }

    const stylish = ESLINT_STYLISH_LINE.exec(line);
    if (stylish && currentFile) {
      add({
        source,
        severity: severity(stylish[3] ?? ""),
        file: currentFile,
        line: Number(stylish[1]),
        column: Number(stylish[2]),
        message: stylish[4]?.trim() ?? "",
        code: stylish[5],
      });
      continue;
    }

    if (line.trim() && !line.trim().startsWith("✖")) {
      currentFile = relativePath(line.trim(), cwd);
    }
  }

  return found;
}

export async function collectSessionDiagnostics(input: {
  sessionId: string;
  checkoutRoot: string;
  runner?: SessionDiagnosticsRunner;
  timeoutMs?: number;
  now?: () => Date;
}): Promise<SessionDiagnostics> {
  const runner = input.runner ?? defaultSessionDiagnosticsRunner;
  const timeoutMs = input.timeoutMs ?? SESSION_DIAGNOSTIC_TIMEOUT_MS;
  const manager = resolveDiagnosticsPackageManager();
  const checks: SessionDiagnosticCheck[] = [];
  const diagnostics: SessionDiagnostic[] = [];
  let truncated = false;

  for (const definition of [
    { source: "typecheck" as const, script: "typecheck" },
    { source: "lint" as const, script: "lint" },
  ]) {
    const args = [...manager.slice(1), "run", definition.script];
    const command = [manager[0] ?? "npm", ...args].join(" ");
    try {
      const result = await runner({
        command: manager[0] ?? "npm",
        args,
        cwd: input.checkoutRoot,
        timeoutMs,
      });
      const combined = [result.stdout, result.stderr].filter(Boolean).join("\n");
      const bounded = boundedOutput(combined);
      const parsed = parseSessionDiagnostics(
        definition.source,
        combined,
        input.checkoutRoot,
      );
      truncated ||= bounded.truncated || parsed.length >= MAX_DIAGNOSTICS;
      checks.push({
        source: definition.source,
        command,
        ok: result.exitCode === 0,
        exitCode: result.exitCode,
        durationMs: result.durationMs,
        output: bounded.output,
      });
      diagnostics.push(...parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      checks.push({
        source: definition.source,
        command,
        ok: false,
        exitCode: null,
        durationMs: 0,
        output: "",
        error: message,
      });
    }
  }

  return {
    sessionId: input.sessionId,
    checkoutRoot: input.checkoutRoot,
    generatedAt: (input.now?.() ?? new Date()).toISOString(),
    checks,
    diagnostics,
    truncated,
  };
}
