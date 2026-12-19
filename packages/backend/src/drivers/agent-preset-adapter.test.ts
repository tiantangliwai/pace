import { describe, expect, it, vi } from "vitest";
import { createPublicPiSdkRuntimeFactory } from "./pi-sdk-runtime-adapter";

function harness() {
  const session = {
    sessionId: "pi-preset", isStreaming: false, messages: [],
    prompt: vi.fn(async () => {}), abort: vi.fn(async () => {}), dispose: vi.fn(),
    subscribe: vi.fn(() => () => {}), bindExtensions: vi.fn(async () => {}),
  };
  const createAgentSession = vi.fn(async () => ({ session }));
  const sdk = { createAgentSession };
  return { sdk, createAgentSession };
}

describe("agent preset applied at session creation", () => {
  it("plan preset adds write/shell tools to excludeTools", async () => {
    const { sdk, createAgentSession } = harness();
    await createPublicPiSdkRuntimeFactory({ sdk: sdk as never })({
      sessionId: "s", projectId: "p", cwd: "/repo", preset: "plan",
    });
    const options = (createAgentSession.mock.calls as unknown as Array<[{ excludeTools?: string[] }]>)[0][0];
    expect(options.excludeTools).toEqual(expect.arrayContaining(["edit", "write", "bash", "powershell"]));
  });

  it("build preset leaves tools untouched", async () => {
    const { sdk, createAgentSession } = harness();
    await createPublicPiSdkRuntimeFactory({ sdk: sdk as never })({
      sessionId: "s", projectId: "p", cwd: "/repo", preset: "build",
    });
    const options = (createAgentSession.mock.calls as unknown as Array<[{ excludeTools?: string[] }]>)[0][0];
    expect(options.excludeTools).toBeUndefined();
  });

  it("preset exclusions are merged with host exclusions, never replacing them", async () => {
    const { sdk, createAgentSession } = harness();
    await createPublicPiSdkRuntimeFactory({
      sdk: sdk as never,
      sessionOptionsFor: async () => ({ excludeTools: ["web_fetch"] }),
    })({ sessionId: "s", projectId: "p", cwd: "/repo", preset: "plan" });
    const options = (createAgentSession.mock.calls as unknown as Array<[{ excludeTools?: string[] }]>)[0][0];
    expect(options.excludeTools).toEqual(expect.arrayContaining(["web_fetch", "edit", "write"]));
  });
});
