import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AgentPresetPicker } from "./agent-preset-picker";

describe("AgentPresetPicker", () => {
  it("shows the current preset and lets the user switch to Plan", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<AgentPresetPicker selected="build" onChange={onChange} />);
    const trigger = screen.getByTestId("agent-preset-trigger");
    expect(trigger).toHaveTextContent("Build");
    await user.click(trigger);
    const planOption = await screen.findByText("Plan");
    await user.click(planOption);
    expect(onChange).toHaveBeenCalledWith("plan");
  });

  it("reflects the Plan selection in its trigger", () => {
    render(<AgentPresetPicker selected="plan" onChange={() => {}} />);
    expect(screen.getByTestId("agent-preset-trigger")).toHaveTextContent("Plan");
  });
});
