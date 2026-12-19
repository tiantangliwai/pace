import { Selector, SelectorOption } from "@astryxdesign/core/Selector";
import type { AgentPreset } from "@pace/core";
import { Bot as Robot, Pencil } from "@/shared/ui/icons";

export const agentPresetLabels: Record<AgentPreset, string> = {
  build: "Build",
  plan: "Plan",
};

/** Switch between Build (full tools) and Plan (no edits/write shell). */
export function AgentPresetPicker({
  selected,
  onChange,
}: {
  selected: AgentPreset;
  onChange: (preset: AgentPreset) => void;
}) {
  return (
    <div className="max-w-full" data-testid="agent-preset-picker">
      <Selector
        data-testid="agent-preset-trigger"
        isLabelHidden
        label="Agent mode"
        placement="below"
        renderOption={(option) => (
          <SelectorOption
            label={option.label}
            icon={option.icon}
            description={option.value === "plan"
              ? "Read-only: no file edits or shell. Produces a plan first."
              : "Full tool access to inspect and change files."}
          />
        )}
        options={[
          { value: "build", label: agentPresetLabels.build, icon: <Pencil aria-hidden="true" className="pigui-compact-menu-item-icon text-muted" /> },
          { value: "plan", label: agentPresetLabels.plan, icon: <Robot aria-hidden="true" className="pigui-compact-menu-item-icon text-muted" /> },
        ]}
        size="sm"
        startIcon={selected === "plan"
          ? <Robot aria-hidden="true" className="size-4 shrink-0 text-muted" />
          : <Pencil aria-hidden="true" className="size-4 shrink-0 text-muted" />}
        value={selected}
        variant="ghost"
        onChange={(value) => onChange(value === "plan" ? "plan" : "build")}
      />
    </div>
  );
}
