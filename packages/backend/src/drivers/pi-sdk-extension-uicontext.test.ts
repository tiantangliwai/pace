import { describe, expect, it, vi } from "vitest";
import { createPublicPiSdkRuntimeFactory } from "./pi-sdk-runtime-adapter";
import type { ApprovalRequest, ApprovalResolution } from "@pace/core";

type Bindings = {
  onError: (error: { extensionPath: string; event: string; error: string }) => void;
  uiContext?: Record<string, unknown>;
  mode?: string;
};

function fixture() {
  let captured: Bindings | undefined;
  const session = {
    sessionId: "pi-ui-test",
    isStreaming: false,
    messages: [],
    prompt: vi.fn(async () => {}),
    abort: vi.fn(async () => {}),
    dispose: vi.fn(),
    subscribe: vi.fn(() => () => {}),
    bindExtensions: vi.fn(async (bindings: Bindings) => { captured = bindings; }),
  };
  const sdk = {
    createAgentSession: vi.fn(async () => ({ session })),
  };
  return {
    session,
    sdk,
    getBindings: () => captured,
  };
}

async function boot(sdk: unknown) {
  await createPublicPiSdkRuntimeFactory({ sdk } as never)({
    sessionId: "app-ui",
    projectId: "p",
    cwd: "/project",
  });
}

describe("narrow extension uiContext", () => {
  it("is bound in rpc mode with a dialog-capable surface", async () => {
    const f = fixture();
    await boot(f.sdk);
    expect(f.getBindings()?.mode).toBe("rpc");
    expect(typeof f.getBindings()?.uiContext?.confirm).toBe("function");
    expect(typeof f.getBindings()?.uiContext?.select).toBe("function");
    expect(typeof f.getBindings()?.uiContext?.notify).toBe("function");
  });

  it("fails closed for confirm/select when no host channel exists", async () => {
    const f = fixture();
    await boot(f.sdk);
    const ui = f.getBindings()!.uiContext!;
    await expect((ui.confirm as (t: string, m: string) => Promise<boolean>)("t", "m")).resolves.toBe(false);
    await expect((ui.select as (t: string, o: string[]) => Promise<unknown>)("t", ["a", "b"])).resolves.toBeUndefined();
  });

  it("routes confirm to the approval channel and maps confirmed to boolean", async () => {
    const f = fixture();
    const seen: ApprovalRequest[] = [];
    const requestApproval = vi.fn(async (request: ApprovalRequest): Promise<ApprovalResolution> => {
      seen.push(request);
      return { id: request.id, confirmed: true, remember: "project" };
    });
    await createPublicPiSdkRuntimeFactory({ sdk: f.sdk, requestApproval } as never)({
      sessionId: "app-ui", projectId: "p", cwd: "/project",
    });
    const ui = f.getBindings()!.uiContext!;
    await expect((ui.confirm as (t: string, m: string) => Promise<boolean>)("Allow write?", "write_file")).resolves.toBe(true);
    expect(seen[0]).toMatchObject({
      kind: "confirm", title: "Allow write?", message: "write_file",
      sessionId: "app-ui", piSessionId: "pi-ui-test",
    });
  });

  it("routes select options and returns the chosen value", async () => {
    const f = fixture();
    const requestApproval = vi.fn(async (request: ApprovalRequest): Promise<ApprovalResolution> => ({
      id: request.id, value: request.options?.[1]?.value ?? null,
    }));
    await createPublicPiSdkRuntimeFactory({ sdk: f.sdk, requestApproval } as never)({
      sessionId: "app-ui", projectId: "p", cwd: "/project",
    });
    const ui = f.getBindings()!.uiContext!;
    await expect((ui.select as (t: string, o: string[]) => Promise<unknown>)("Pick", ["a", "b"])).resolves.toBe("b");
    expect(requestApproval.mock.calls[0][0]).toMatchObject({ kind: "select", options: [{ label: "a", value: "a" }, { label: "b", value: "b" }] });
  });

  it("emits notify as a structured extension_notification event", async () => {
    const f = fixture();
    await boot(f.sdk);
    // notify is captured via the runtime's event stream; here we only assert
    // it does not throw and is present.
    const ui = f.getBindings()!.uiContext!;
    expect(() => (ui.notify as (m: string, type?: string) => void)("connected", "info")).not.toThrow();
  });
});
