// Read-only observation of subagents spawned into a parent Session by a Pi
// extension (ADR-0040: Pace never spawns). Renders a compact parent → child
// topology with per-child state, capabilities, usage and a parent-level total.
// Domain-aware (consumes SubagentRecord) -> widgets/, not shared/ui.

import { Text } from "@astryxdesign/core/Text";
import { VStack, HStack } from "@astryxdesign/core/Stack";
import type { SubagentRecord, SubagentState } from "@pace/core";

export type SubagentTopologyProps = {
  parentSessionId: string;
  records: readonly SubagentRecord[];
  formatCost?: (value: number) => string;
  formatTokens?: (value: number) => string;
};

const STATE_ORDER: Record<SubagentState, number> = {
  created: 0,
  started: 1,
  failed: 2,
  stopped: 3,
  completed: 4,
};

/**
 * The owner-keyed lookup can hold several keys for one child (a resumed child
 * keeps its sourceAgentId aliases), so collapse by childSessionId and keep the
 * latest record before drawing or adding up usage.
 */
export function normalizeSubagentRecords(
  records: readonly SubagentRecord[],
  parentSessionId?: string,
): SubagentRecord[] {
  const byChild = new Map<string, SubagentRecord>();
  for (const record of records) {
    if (parentSessionId && record.parentSessionId !== parentSessionId) {
      continue;
    }
    const previous = byChild.get(record.childSessionId);
    if (!previous || record.updatedAt >= previous.updatedAt) {
      byChild.set(record.childSessionId, record);
    }
  }
  return [...byChild.values()].sort(
    (a, b) =>
      STATE_ORDER[a.state] - STATE_ORDER[b.state] ||
      a.createdAt.localeCompare(b.createdAt),
  );
}

export function summarizeSubagentCost(
  records: readonly SubagentRecord[],
  parentSessionId?: string,
) {
  const unique = normalizeSubagentRecords(records, parentSessionId);
  const costUsd = unique.reduce(
    (sum, record) => sum + (record.usage?.costUsd ?? 0),
    0,
  );
  const totalTokens = unique.reduce(
    (sum, record) => sum + (record.usage?.totalTokens ?? 0),
    0,
  );
  const active = unique.filter(
    (record) => record.state === "started" || record.state === "created",
  ).length;
  return { costUsd, totalTokens, active, count: unique.length };
}

export function SubagentTopology({
  parentSessionId,
  records,
  formatCost = (value) => `$${value.toFixed(4)}`,
  formatTokens = (value) => `${value}`,
}: SubagentTopologyProps) {
  const children = normalizeSubagentRecords(records, parentSessionId);
  const summary = summarizeSubagentCost(children);

  return (
    <div
      aria-label="Subagent topology"
      className="flex min-w-0 flex-col gap-2"
      data-testid="subagent-topology"
      role="tree"
    >
      <HStack
        aria-level={1}
        className="min-w-0"
        data-testid="subagent-topology-parent"
        gap={2}
        role="treeitem"
        wrap="wrap"
      >
        <Text type="supporting">parent</Text>
        <Text className="min-w-0 break-all font-mono">{parentSessionId}</Text>
      </HStack>

      <Text as="p" data-testid="subagent-topology-summary" hasTabularNumbers type="supporting">
        {summary.count} subagents · {summary.active} active ·{" "}
        {formatCost(summary.costUsd)} · {formatTokens(summary.totalTokens)} tokens
      </Text>

      {children.length === 0 ? (
        <Text as="p" type="supporting">No subagents observed in this session.</Text>
      ) : (
        <VStack gap={1}>
          {children.map((record) => (
            <HStack
              aria-level={2}
              className="min-w-0 rounded-md bg-surface-muted px-2 py-1"
              data-testid="subagent-topology-node"
              gap={2}
              key={record.childSessionId}
              role="treeitem"
              wrap="wrap"
            >
              <Text as="span" data-testid="subagent-state" weight="medium">
                {record.state}
              </Text>
              <Text as="span" className="min-w-0 break-all font-mono" type="supporting">
                {record.childSessionId}
              </Text>
              <Text as="span" type="supporting">via {record.ownerToolCallId}</Text>
              {record.usage?.totalTokens !== undefined ? (
                <Text as="span" hasTabularNumbers type="supporting">
                  {formatTokens(record.usage.totalTokens)} tokens
                </Text>
              ) : null}
              {record.usage?.costUsd !== undefined ? (
                <Text as="span" hasTabularNumbers type="supporting">
                  {formatCost(record.usage.costUsd)}
                </Text>
              ) : null}
              {record.capabilities?.send || record.capabilities?.stop ? (
                <Text as="span" data-testid="subagent-capabilities" type="supporting">
                  {[
                    record.capabilities.send ? "send" : null,
                    record.capabilities.stop ? "stop" : null,
                  ]
                    .filter(Boolean)
                    .join("/")}
                </Text>
              ) : null}
            </HStack>
          ))}
        </VStack>
      )}
    </div>
  );
}
