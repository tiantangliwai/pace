import { describe, expect, it } from "vitest";
import { resolveAgentPreset } from "./agent-preset";

describe("resolveAgentPreset", () => {
  it("build is the identity preset (no denied tools)", () => {
    expect(resolveAgentPreset(undefined).excludeTools).toEqual([]);
    expect(resolveAgentPreset("build").excludeTools).toEqual([]);
  });

  it("plan denies edit/write/shell tools", () => {
    const config = resolveAgentPreset("plan");
    expect(config.excludeTools).toEqual(["edit", "write", "bash", "powershell", "background_shell"]);
  });
});
