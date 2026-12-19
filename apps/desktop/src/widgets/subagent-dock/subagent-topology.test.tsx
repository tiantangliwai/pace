import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { SubagentRecord } from "@pace/core";
import {
  SubagentTopology,
  summarizeSubagentCost,
} from "./subagent-topology";

function record(overrides: Partial<SubagentRecord> = {}): SubagentRecord {
  return {
    childSessionId: "child-1",
    parentSessionId: "parent",
    ownerToolCallId: "call-1",
    state: "started",
    source: "pico",
    createdAt: "2026-12-19T10:00:00.000Z",
    updatedAt: "2026-12-19T10:00:01.000Z",
    ...overrides,
  };
}

describe("SubagentTopology", () => {
  it("deduplicates owner-keyed aliases and ignores records from another parent", () => {
    const records = [
      record({
        state: "started",
        updatedAt: "2026-12-19T10:00:01.000Z",
        usage: { costUsd: 0.01, totalTokens: 100 },
      }),
      record({
        ownerToolCallId: "call-1-alias",
        state: "completed",
        updatedAt: "2026-12-19T10:00:02.000Z",
        usage: { costUsd: 0.02, totalTokens: 200 },
        capabilities: { send: true },
      }),
      record({
        childSessionId: "other-child",
        parentSessionId: "another-parent",
        state: "failed",
        usage: { costUsd: 99, totalTokens: 9_999 },
      }),
      record({
        childSessionId: "child-2",
        ownerToolCallId: "call-2",
        state: "created",
        updatedAt: "2026-12-19T10:00:03.000Z",
      }),
    ];

    expect(summarizeSubagentCost(records, "parent")).toEqual({
      costUsd: 0.02,
      totalTokens: 200,
      active: 1,
      count: 2,
    });
  });

  it("renders the parent node, active-first children, usage and capabilities", () => {
    render(
      <SubagentTopology
        formatCost={(value) => `USD ${value.toFixed(2)}`}
        formatTokens={(value) => `${value}t`}
        parentSessionId="parent"
        records={[
          record({
            state: "completed",
            usage: { costUsd: 0.02, totalTokens: 200 },
            capabilities: { send: true },
          }),
          record({
            childSessionId: "child-2",
            ownerToolCallId: "call-2",
            state: "started",
            updatedAt: "2026-12-19T10:00:03.000Z",
            usage: { costUsd: 0.01, totalTokens: 100 },
          }),
        ]}
      />,
    );

    const topology = screen.getByTestId("subagent-topology");
    expect(within(topology).getByTestId("subagent-topology-parent")).toHaveTextContent("parent");
    expect(within(topology).getByTestId("subagent-topology-summary")).toHaveTextContent(
      "2 subagents · 1 active · USD 0.03 · 300t tokens",
    );
    expect(within(topology).getAllByTestId("subagent-state").map((node) => node.textContent)).toEqual([
      "started",
      "completed",
    ]);
    expect(within(topology).getByTestId("subagent-capabilities")).toHaveTextContent("send");
  });

  it("keeps the parent visible when no child was observed", () => {
    render(<SubagentTopology parentSessionId="parent" records={[]} />);

    expect(screen.getByTestId("subagent-topology-parent")).toHaveTextContent("parent");
    expect(screen.getByText("No subagents observed in this session.")).toBeInTheDocument();
    expect(screen.queryAllByTestId("subagent-topology-node")).toHaveLength(0);
  });
});
