import { useState, type CSSProperties } from "react";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import type { BackgroundTask } from "@pace/core";

const statusLabels: Record<BackgroundTask["state"], string> = {
  queued: "Queued",
  running: "Running",
  completed: "Task finished",
  failed: "Task failed",
  cancelled: "Cancelled",
  unknown: "Status unknown",
};

const taskColumns: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 2fr) minmax(0, 0.7fr) minmax(0, 1.2fr) minmax(0, 1.4fr)",
  alignItems: "center",
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  fontSize: "var(--text-body-size)",
};

const truncatedText: CSSProperties = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

function startTime(task: BackgroundTask): number {
  const time = Date.parse(task.startedAt);
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}

function BackgroundTaskRow({ task }: { task: BackgroundTask }) {
  const [open, setOpen] = useState(false);
  const activity = new Date(task.updatedAt);
  return (
    <Collapsible
      className="session-background-task-row"
      style={{ borderBlockStart: "var(--border-width) solid var(--border)", paddingBlock: "var(--spacing-2)" }}
      isOpen={open}
      onOpenChange={setOpen}
      trigger={
        <HStack as="span" gap={2} style={taskColumns}>
          <strong style={truncatedText} title={task.name}>{task.name}</strong>
          <small style={truncatedText} title={task.source}>{task.source}</small>
          <HStack as="span" gap={1} vAlign="center" style={truncatedText}>
            <StatusDot label={statusLabels[task.state]} variant={task.state === "running" ? "accent" : task.state === "failed" ? "error" : "neutral"} isPulsing={task.state === "running"} />
            <small style={truncatedText} title={statusLabels[task.state]}>{statusLabels[task.state]}</small>
          </HStack>
          <time style={truncatedText} dateTime={task.updatedAt} title={activity.toLocaleString()}>{activity.toLocaleTimeString()}</time>
        </HStack>
      }
    >
      {open ? (
        <VStack gap={2}>
          <small style={{ overflowWrap: "anywhere" }}>Task: {task.name} · Type: {task.source} · Status: {statusLabels[task.state]}</small>
          <small style={{ overflowWrap: "anywhere" }}>ID: {task.id} · Started <time dateTime={task.startedAt}>{new Date(task.startedAt).toLocaleString()}</time> · Last activity <time dateTime={task.updatedAt}>{activity.toLocaleString()}</time>{task.exitCode != null ? ` · Exit code ${task.exitCode}` : ""}</small>
          {task.outputTruncated ? <p>Earlier output truncated.</p> : null}
          {task.output ? <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{task.output}</pre> : <p>{task.outputUnavailable ? "Output unavailable." : "No output observed yet."}</p>}
        </VStack>
      ) : null}
    </Collapsible>
  );
}

export function SessionBackgroundTasks({ sessionId, tasks }: {
  sessionId: string;
  tasks: readonly BackgroundTask[];
}) {
  const visible = tasks.filter((task) => task.sessionId === sessionId)
    .sort((a, b) => startTime(b) - startTime(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (!visible.length) return null;
  const running = visible.filter((task) => task.state === "running" || task.state === "queued").length;
  return (
    <section aria-label="Background tasks" style={{ width: "100%", maxWidth: "var(--chat-reading-width)", alignSelf: "center" }}>
      <Collapsible trigger={`Background tasks · ${running} running`} defaultIsOpen={false}>
        <VStack gap={2} style={{ maxHeight: "calc(var(--spacing-10) * 5)", overflowY: "auto" }}>
          <small>Only managed tasks and supported agents are shown; detached processes may not be observed. Task status does not confirm a business outcome.</small>
          <HStack as="span" gap={2} style={{ ...taskColumns, paddingInlineEnd: "calc(1em + var(--spacing-2))", color: "var(--muted)" }}>
            <small>Task</small><small>Type</small><small>Status</small><small>Last activity</small>
          </HStack>
          {visible.map((task) => <BackgroundTaskRow key={`${sessionId}:${task.id}`} task={task} />)}
        </VStack>
      </Collapsible>
    </section>
  );
}
