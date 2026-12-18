// Child-process side of the narrow approval channel. Extensions call
// ui.confirm/select/input inside the session process; the requester emits a
// ui_request to the parent and waits for the correlated ui_response. The
// parent's answer is fed back through `resolveUiResponse`.

import type { ApprovalRequest, ApprovalResolution } from "@pace/core";
import type { SessionProcessMessage } from "./session-process-protocol";

export type ChildApprovalBridge = {
  requester: (request: ApprovalRequest) => Promise<ApprovalResolution>;
  /** Called by the message loop when a ui_response arrives from the parent. */
  resolveUiResponse: (resolution: ApprovalResolution) => void;
};

export function createChildApprovalBridge(
  send: (message: SessionProcessMessage) => void,
): ChildApprovalBridge {
  const pending = new Map<number, (resolution: ApprovalResolution) => void>();
  return {
    requester: (request) => new Promise<ApprovalResolution>((resolve) => {
      pending.set(request.id, resolve);
      send({ type: "ui_request", request });
    }),
    resolveUiResponse: (resolution) => {
      const resolve = pending.get(resolution.id);
      if (!resolve) return;
      pending.delete(resolution.id);
      resolve(resolution);
    },
  };
}
