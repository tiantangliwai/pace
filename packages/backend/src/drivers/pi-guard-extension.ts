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

/**
 * Split a combined short flag cluster (`-rf`, `-fr`) into individual tokens so
 * `rm -r -f` and `rm -fr` cannot slip past the substring markers. Long flags
 * (`--force`) and non-flag tokens are left intact.
 */
function normalizeCommandTokens(command: string): string[] {
  return command
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .flatMap((token) => {
      if (!/^-[a-z]{2,}$/.test(token)) return [token];
      return token.slice(1).split("").map((flag) => `-${flag}`);
    });
}

export function isDangerCommand(command: string): boolean {
  const normalized = command.toLowerCase();
  if (DANGER_COMMAND_MARKERS.some((marker) => normalized.includes(marker))) {
    return true;
  }

  // Whitespace folding catches `rm  -rf`, `sudo\t...` and other variants the
  // raw substring pass misses.
  const folded = normalized.replace(/\s+/g, " ").trim();
  if (DANGER_COMMAND_MARKERS.some((marker) => folded.includes(marker))) {
    return true;
  }

  const tokens = normalizeCommandTokens(command);
  const has = (flag: string) => tokens.includes(flag);

  // `rm -r -f`, `rm -fR`, `rm --recursive --force`: the destructive pair may be
  // split across tokens or written as long flags.
  const rmIndex = tokens.findIndex((token) => token === "rm" || token.endsWith("/rm"));
  if (rmIndex !== -1) {
    const recursive = has("-r") || has("--recursive");
    const force = has("-f") || has("--force");
    if (recursive && force) return true;
  }

  // `git push origin -f` / `git push -f origin main`: force may come after the
  // remote, so scan the rest of the command rather than expecting adjacency.
  for (let index = 0; index < tokens.length - 1; index += 1) {
    if (tokens[index] === "git" && tokens[index + 1] === "push") {
      const rest = tokens.slice(index + 2);
      if (rest.includes("-f") || rest.includes("--force")) return true;
    }
  }

  return false;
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
          (event.toolName === "bash" || event.toolName === "powershell" || event.toolName === "background_shell") &&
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
