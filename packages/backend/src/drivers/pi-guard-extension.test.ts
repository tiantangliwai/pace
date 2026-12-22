import { describe, expect, it, vi } from "vitest";
import { createPaceGuardExtension, isDangerCommand } from "./pi-guard-extension";

type Handler = (event: unknown, ctx: { ui: { confirm: (t: string, m: string) => Promise<boolean> } }) => Promise<unknown>;

function captureHandler(options?: Parameters<typeof createPaceGuardExtension>[0]): Handler {
  const ext = createPaceGuardExtension(options);
  let handler: Handler = async () => undefined;
  (ext as unknown as { factory: (pi: { on: (event: string, h: Handler) => void }) => void }).factory({
    on: (event, h) => { if (event === "tool_call") handler = h; },
  });
  return handler;
}

describe("isDangerCommand", () => {
  it.each([
    "rm -rf /repo/node_modules",
    "git push --force origin main",
    "git push -f",
    "git reset --hard HEAD~1",
    "sudo apt-get install x",
    "echo RM -RF ok",
  ])("flags danger command: %s", (command) => {
    expect(isDangerCommand(command)).toBe(true);
  });

  it.each([
    "rm -r -f /repo/node_modules",
    "rm -f -r /repo/node_modules",
    "rm  -rf /repo/node_modules",
    "rm -rF /repo/node_modules",
    "git push origin -f",
    "git push origin main --force",
    "sudo\tapt-get install x",
  ])("flags an equivalent spelling of a danger command: %s", (command) => {
    expect(isDangerCommand(command)).toBe(true);
  });

  it.each(["rm file.txt", "git status", "ls -la", "npm run build", "git push origin main"])(
    "allows safe command: %s", (command) => {
      expect(isDangerCommand(command)).toBe(false);
    },
  );
});

describe("pace guard tool_call handler", () => {
  it("applies the destructive-command guard to managed background shells", async () => {
    const confirm = vi.fn(async () => false);
    const result = await captureHandler()(
      { type: "tool_call", toolName: "background_shell", toolCallId: "c1", input: { command: "rm -rf /repo" } },
      { ui: { confirm } },
    );
    expect(confirm).toHaveBeenCalledWith("Allow destructive command?", "rm -rf /repo");
    expect(result).toEqual({ block: true, reason: expect.stringContaining("denied") });
  });
  it("blocks a danger command when the user denies", async () => {
    const handler = captureHandler();
    const confirm = vi.fn(async () => false);
    const result = await handler(
      { type: "tool_call", toolName: "bash", toolCallId: "c1", input: { command: "rm -rf /repo" } },
      { ui: { confirm } },
    );
    expect(confirm).toHaveBeenCalledOnce();
    expect(result).toEqual({ block: true, reason: expect.stringContaining("denied") });
  });

  it("allows a danger command when the user approves", async () => {
    const handler = captureHandler();
    const confirm = vi.fn(async () => true);
    const result = await handler(
      { type: "tool_call", toolName: "bash", toolCallId: "c1", input: { command: "git push --force" } },
      { ui: { confirm } },
    );
    expect(confirm).toHaveBeenCalledOnce();
    expect(result).toBeUndefined();
  });

  it("does not prompt for a safe command", async () => {
    const handler = captureHandler();
    const confirm = vi.fn(async () => true);
    const result = await handler(
      { type: "tool_call", toolName: "bash", toolCallId: "c1", input: { command: "ls -la" } },
      { ui: { confirm } },
    );
    expect(confirm).not.toHaveBeenCalled();
    expect(result).toBeUndefined();
  });

  it("does not prompt for file writes by default", async () => {
    const handler = captureHandler();
    const confirm = vi.fn(async () => true);
    await handler(
      { type: "tool_call", toolName: "write", toolCallId: "c1", input: { path: "/repo/a.ts" } },
      { ui: { confirm } },
    );
    expect(confirm).not.toHaveBeenCalled();
  });

  it("prompts for file writes when explicitly enabled", async () => {
    const handler = captureHandler({ confirmWrites: true });
    const confirm = vi.fn(async () => false);
    const result = await handler(
      { type: "tool_call", toolName: "edit", toolCallId: "c1", input: { path: "/repo/a.ts" } },
      { ui: { confirm } },
    );
    expect(confirm).toHaveBeenCalledOnce();
    expect(result).toEqual({ block: true, reason: expect.stringContaining("denied") });
  });

  it("fails closed when confirm resolves false (no host channel)", async () => {
    const handler = captureHandler();
    const result = await handler(
      { type: "tool_call", toolName: "bash", toolCallId: "c1", input: { command: "sudo rm -rf /" } },
      { ui: { confirm: async () => false } },
    );
    expect(result).toMatchObject({ block: true });
  });
});
