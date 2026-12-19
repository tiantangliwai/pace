// Child-process side of the narrow approval channel. Extensions call
// ui.confirm/select/input inside the session process; the requester emits a
// ui_request to the parent and waits for the correlated ui_response. The
// parent's answer is fed back through `resolveUiResponse`.

import {
  failClosedApprovalResolution,
  type ApprovalRequest,
  type ApprovalResolution,
} from "@pace/core";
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
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const finish = (resolution: ApprovalResolution) => {
        if (settled) return;
        settled = true;
        if (timer !== undefined) clearTimeout(timer);
        pending.delete(request.id);
        resolve(resolution);
      };
      pending.set(request.id, finish);
      // The renderer also times out and clears its dialog. This is the child
      // side backstop: an extension must never hang on a lost/noisy channel.
      timer = setTimeout(
        () => finish(failClosedApprovalResolution(request)),
        Math.max(0, request.timeoutMs),
      );
      timer.unref?.();
      send({ type: "ui_request", request });
    }),
    resolveUiResponse: (resolution) => {
      pending.get(resolution.id)?.(resolution);
    },
  };
}
