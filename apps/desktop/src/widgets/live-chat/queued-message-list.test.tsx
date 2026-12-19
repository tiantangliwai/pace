import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PiQueuedMessage } from "@/entities/runtime/pi-runtime-bridge";
import { createSessionProjection } from "@/entities/session/session-projection";
import { QueuedMessageList } from "./queued-message-list";

function queued(id: string, status: PiQueuedMessage["status"]): PiQueuedMessage {
  return {
    id,
    piSessionId: "pi-1",
    body: id,
    status,
    createdAt: "2026-12-19T10:00:00.000Z",
  };
}

function setup() {
  const projection = {
    ...createSessionProjection({
      id: "s",
      projectId: "p",
      initialPrompt: "task",
      createdAt: "2026-12-19T10:00:00.000Z",
    }),
    followUpMode: "one-at-a-time" as const,
    queuedMessages: [queued("q1", "pending"), queued("q2", "withdrawn"), queued("q3", "pending")],
  };
  const onReorder = vi.fn();
  render(
    <QueuedMessageList
      projection={projection}
      onReorder={onReorder}
      onWithdraw={() => {}}
    />,
  );
  const list = screen.getByTestId("queued-message-list");
  const row = (id: string) => {
    const node = list.querySelector<HTMLElement>(`[data-queued-message-id="${id}"]`);
    if (!node) throw new Error(`missing queued row ${id}`);
    node.getBoundingClientRect = () => ({
      top: 0, left: 0, bottom: 100, right: 100, width: 100, height: 100, x: 0, y: 0,
      toJSON: () => ({}),
    });
    return node;
  };
  const dataTransfer = {
    dropEffect: "none",
    effectAllowed: "all",
    setData: vi.fn(),
  };
  return { row, onReorder, dataTransfer };
}

describe("QueuedMessageList reordering", () => {
  it("sends only pending ids to the backend", () => {
    const { row, onReorder, dataTransfer } = setup();

    fireEvent.dragStart(row("q1"), { dataTransfer });
    fireEvent.dragOver(row("q3"), { clientY: 90, dataTransfer });
    fireEvent.drop(row("q3"), { clientY: 90, dataTransfer });

    expect(onReorder).toHaveBeenCalledWith(["q3", "q1"]);
  });

  it("refuses a withdrawn row as a drop target", () => {
    const { row, onReorder, dataTransfer } = setup();

    fireEvent.dragStart(row("q1"), { dataTransfer });
    fireEvent.dragOver(row("q2"), { clientY: 90, dataTransfer });
    fireEvent.drop(row("q2"), { clientY: 90, dataTransfer });

    expect(onReorder).not.toHaveBeenCalled();
  });
});
