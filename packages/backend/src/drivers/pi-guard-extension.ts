// Pace's built-in "only tighten" guard. It asks the user before destructive
// shell commands and before writes leave the checkout, using the narrow
// ui.confirm approval channel (ADR-0047). It ships a fixed danger list: users
// cannot add allow rules that loosen it (no string DSL -- `bash -c` composition
// can bypass pattern matching; real isolation stays in worktrees/containers).
// When no UI channel exists, ui.confirm returns false (fail-closed).

import type { InlineExtension } from "@earendil-works/pi-coding-agent";

/** Substrings of a shell command that trigger a confirmation. Case-insensitive. */
export const DANGER_COMMAND_MARKERS: readonly string[] = [
  "rm -rf",
  "rm -fr",
  "git push --force",
  "git push -f",
  "git reset --hard",
  "git clean -fd",
  "git checkout --",
  "git restore .",
  "sudo ",
  "chmod 777",
  "mkfs",
  "dd if=",
  ":(){:|:&};:",
  "shutdown",
  "reboot",
];

export function isDangerCommand(command: string): boolean {
  const normalized = command.toLowerCase();
  return DANGER_COMMAND_MARKERS.some((marker) => normalized.includes(marker));
}

export type GuardOptions = {
  /** Ask before file writes (edit/write tools). Default false: managed worktrees
   * already isolate writes, and prompting on every edit is unusably noisy. */
  confirmWrites?: boolean;
  /** Ask before destructive shell commands. Default true. */
  confirmDangerCommands?: boolean;
};

/**
 * Create the inline guard extension. Registered as a built-in alongside
 * codemode/tool-search/mcp so it loads in every SDK session.
 */
export function createPaceGuardExtension(options: GuardOptions = {}): InlineExtension {
  const confirmWrites = options.confirmWrites ?? false;
  const confirmDangerCommands = options.confirmDangerCommands ?? true;
  return {
    name: "pace-guard",
    builtin: true,
    replaceable: false,
    factory: (pi) => {
      pi.on("tool_call", async (event, ctx) => {
        // Destructive shell commands.
        if (
          confirmDangerCommands &&
          (event.toolName === "bash" || event.toolName === "powershell") &&
          typeof event.input?.command === "string" &&
          isDangerCommand(event.input.command)
        ) {
          const allowed = await ctx.ui.confirm(
            "Allow destructive command?",
            event.input.command,
          );
          if (!allowed) {
            return { block: true, reason: "User denied the destructive command." };
          }
        }
        // File writes inside the checkout.
        if (
          confirmWrites &&
          (event.toolName === "write" || event.toolName === "edit")
        ) {
          const allowed = await ctx.ui.confirm(
            "Allow file change?",
            event.toolName === "write"
              ? `Write ${String(event.input?.path ?? "file")}`
              : `Edit ${String(event.input?.path ?? "file")}`,
          );
          if (!allowed) {
            return { block: true, reason: "User denied the file change." };
          }
        }
        return undefined;
      });
    },
  };
}
