// A narrow approval dialog for extension ui.confirm/select/input requests.
// Follows the Astryx Dialog + DialogHeader + Button composition used by the
// MCP settings dialogs. Registered on the /design page like every shared/ui
// component (AGENTS.md design-system discipline).

import { useState, type HTMLAttributes } from "react";
import { useSyncExternalStore } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack, HStack } from "@astryxdesign/core/Stack";
import type { ApprovalRequest, ApprovalResolution, ApprovalRememberScope } from "@pace/core";
import {
  approvalStore,
  type ApprovalStore,
} from "@/shared/approval/approval-store";

export type ApprovalDialogProps = HTMLAttributes<HTMLDivElement> & {
  store?: ApprovalStore;
};

function ConfirmChoices({
  onResolve,
}: {
  onResolve: (scope: ApprovalRememberScope | "deny") => void;
}) {
  // Only "once" is real today: ADR-0047 §3 defers policy storage/matching, so
  // session/project "remember" buttons would be promises the backend cannot
  // keep (no cache consumes the scope). Keep the surface honest.
  return (
    <HStack gap={2} wrap="wrap">
      <Button variant="primary" label="Allow once" onClick={() => onResolve("once")} />
      <Button variant="ghost" label="Deny" onClick={() => onResolve("deny")} />
    </HStack>
  );
}

function SelectChoices({
  request,
  onResolve,
}: {
  request: ApprovalRequest;
  onResolve: (value: string) => void;
}) {
  return (
    <VStack gap={1}>
      {(request.options ?? []).map((option) => (
        <Button
          key={option.value}
          variant="secondary"
          label={option.label}
          onClick={() => onResolve(option.value)}
        />
      ))}
      <Button variant="ghost" label="Cancel" onClick={() => onResolve("")} />
    </VStack>
  );
}

function InputChoice({
  request,
  onResolve,
}: {
  request: ApprovalRequest;
  onResolve: (value: string) => void;
}) {
  const [value, setValue] = useState("");
  return (
    <VStack gap={2}>
      <TextInput
        isLabelHidden
        label={request.title}
        placeholder={request.placeholder ?? ""}
        value={value}
        width="100%"
        onChange={setValue}
      />
      <HStack gap={2} justify="end">
        <Button variant="ghost" label="Cancel" onClick={() => onResolve("")} />
        <Button variant="primary" label="Submit" onClick={() => onResolve(value)} />
      </HStack>
    </VStack>
  );
}

/** Static view of one approval, reused by the live dialog and the design page. */
export function ApprovalDialogContent({
  request,
  onResolve,
}: {
  request: ApprovalRequest;
  onResolve: (resolution: ApprovalResolution) => void;
}) {
  const confirm = (scope: ApprovalRememberScope | "deny") =>
    onResolve(scope === "deny"
      ? { id: request.id, confirmed: false, remember: "once" }
      : { id: request.id, confirmed: true, remember: scope });
  const choose = (value: string) =>
    onResolve({ id: request.id, value: value === "" ? null : value });

  return (
    <>
      <Text as="p">{request.message}</Text>
      {request.kind === "confirm" ? <ConfirmChoices onResolve={confirm} /> : null}
      {request.kind === "select" ? <SelectChoices request={request} onResolve={choose} /> : null}
      {request.kind === "input" ? <InputChoice request={request} onResolve={choose} /> : null}
    </>
  );
}

export function ApprovalDialog({ store = approvalStore, ...rest }: ApprovalDialogProps) {
  const request = useSyncExternalStore(store.subscribe, store.getSnapshot);
  if (!request) return null;
  return (
    <div data-testid="approval-dialog" {...rest}>
      <Dialog aria-label={request.title} isOpen purpose="required" onOpenChange={() => {}}>
        <Layout
          header={<DialogHeader title={request.title} onOpenChange={() => {}} />}
          content={
            <LayoutContent>
              <VStack gap={3}>
                <ApprovalDialogContent
                  request={request}
                  onResolve={(resolution) => { void store.resolve(resolution); }}
                />
              </VStack>
            </LayoutContent>
          }
        />
      </Dialog>
    </div>
  );
}
