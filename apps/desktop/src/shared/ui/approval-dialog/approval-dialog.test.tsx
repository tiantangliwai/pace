import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ApprovalRequest, ApprovalResolution } from "@pace/core";
import { ApprovalDialogContent } from "./approval-dialog";

const base = { id: 1, sessionId: "s", piSessionId: "pi", timeoutMs: 30_000 };

describe("ApprovalDialogContent", () => {
  it("offers only allow-once and deny for confirm (no unbacked remember scope)", async () => {
    const onResolve = vi.fn();
    const user = userEvent.setup();
    render(
      <ApprovalDialogContent
        request={{ ...base, kind: "confirm", title: "Allow tool?", message: "write_file" }}
        onResolve={onResolve}
      />,
    );
    expect(screen.getByText("write_file")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Allow this project" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Allow this session" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Allow once" }));
    expect(onResolve).toHaveBeenCalledWith({ id: 1, confirmed: true, remember: "once" } satisfies ApprovalResolution);
  });

  it("denies with remember once", async () => {
    const onResolve = vi.fn();
    const user = userEvent.setup();
    render(
      <ApprovalDialogContent
        request={{ ...base, kind: "confirm", title: "Allow?", message: "bash" }}
        onResolve={onResolve}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Deny" }));
    expect(onResolve).toHaveBeenCalledWith({ id: 1, confirmed: false, remember: "once" } satisfies ApprovalResolution);
  });

  it("renders select options and resolves the chosen value", async () => {
    const onResolve = vi.fn();
    const user = userEvent.setup();
    const request: ApprovalRequest = {
      ...base, kind: "select", title: "Pick", message: "servers",
      options: [{ label: "alpha", value: "alpha" }, { label: "beta", value: "beta" }],
    };
    render(<ApprovalDialogContent request={request} onResolve={onResolve} />);
    await user.click(screen.getByRole("button", { name: "beta" }));
    expect(onResolve).toHaveBeenCalledWith({ id: 1, value: "beta" } satisfies ApprovalResolution);
  });

  it("resolves input with the typed value", async () => {
    const onResolve = vi.fn();
    const user = userEvent.setup();
    render(
      <ApprovalDialogContent
        request={{ ...base, kind: "input", title: "URL", message: "paste", placeholder: "http://" }}
        onResolve={onResolve}
      />,
    );
    await user.type(screen.getByRole("textbox"), "http://cb");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(onResolve).toHaveBeenCalledWith({ id: 1, value: "http://cb" } satisfies ApprovalResolution);
  });
});
