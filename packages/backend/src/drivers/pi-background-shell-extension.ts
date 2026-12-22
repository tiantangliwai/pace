import type { DefaultResourceLoader, InlineExtension } from "@earendil-works/pi-coding-agent";
import { createBackgroundShellManager } from "./background-shell-manager";

type ShellManager = ReturnType<typeof createBackgroundShellManager>;
// This channel is private to Pace, unlike the extension event bus shared with third-party code.
const managers = new WeakMap<object, ShellManager>();
export function registerBackgroundShellManager(resourceLoader: DefaultResourceLoader, manager: ShellManager) { managers.set(resourceLoader, manager); }
export function backgroundShellManagerFor(resourceLoader: unknown): ShellManager | undefined {
  return resourceLoader !== null && typeof resourceLoader === "object" ? managers.get(resourceLoader) : undefined;
}

export function createPaceBackgroundShell(sessionId: string): { manager: ShellManager; extension: InlineExtension } {
  const manager = createBackgroundShellManager(sessionId);
  return {
    manager,
    extension: {
      name: "pace-background-shell", builtin: true, replaceable: false,
      factory(pi) {
        pi.registerTool({
          name: "background_shell",
          label: "Background shell",
          description: "Start a managed shell command that continues after this tool returns. Its real output and exit state appear in the current session's background tasks. Do not use for commands that daemonize or detach their own children. A successful exit does not prove the business operation succeeded.",
          promptSnippet: "Start a managed background shell command whose progress is visible in this session.",
          parameters: { type: "object", properties: { command: { type: "string", description: "Command to run from the current workspace." } }, required: ["command"], additionalProperties: false },
          async execute(toolCallId, params, signal, _onUpdate, ctx) {
            if (signal?.aborted) throw new Error("Background shell launch cancelled.");
            if (!params || typeof params !== "object" || !("command" in params) || typeof params.command !== "string" || !params.command.trim()) throw new Error("A non-empty command is required.");
            const taskId = await manager.start({ command: params.command, cwd: ctx.cwd, toolCallId });
            return { content: [{ type: "text", text: `Background shell started: ${taskId}. Check the Session background task panel for output and exit status.` }], details: { taskId } };
          },
        });
      },
    },
  };
}
