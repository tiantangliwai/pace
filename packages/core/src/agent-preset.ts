// Agent presets bundle a tool deny-list and a system-prompt suffix so a user
// can switch between "build" (full tools) and "plan" (read-only, no writes or
// shell) in one action. The equivalent of OpenCode's build/plan agents without
// a general DSL. Configuration is fixed in code -- a preset can only tighten.

export type AgentPreset = "build" | "plan";

export type AgentPresetConfig = {
  /** Tools excluded at session creation (Pi's excludeTools option). */
  excludeTools: string[];
};

/**
 * Resolve a preset to its fixed config. `build` is the identity (no deny).
 * Plan's read-only behaviour comes from the tool set itself: with no edit/write
 * or shell tools, the model inspects and proposes a plan instead of acting --
 * the same mechanism OpenCode's plan agent uses. No separate prompt injection.
 */
export function resolveAgentPreset(preset: AgentPreset | undefined): AgentPresetConfig {
  if (preset === "plan") {
    return { excludeTools: ["edit", "write", "bash", "powershell", "background_shell"] };
  }
  return { excludeTools: [] };
}
