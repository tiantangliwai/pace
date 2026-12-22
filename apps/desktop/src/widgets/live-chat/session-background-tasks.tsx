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

export function SessionBackgroundTasks({ sessionId, tasks }: {
  sessionId: string;
  tasks: readonly BackgroundTask[];
}) {
  const visible = tasks.filter((task) => task.sessionId === sessionId);
  if (!visible.length) return null;
  const running = visible.filter((task) => task.state === "running" || task.state === "queued").length;
  return (
    <section aria-label="Background tasks" style={{ width: "100%", maxWidth: "var(--chat-reading-width)", alignSelf: "center" }}>
      <Collapsible trigger={`Background tasks · ${running} running`} defaultIsOpen={false}>
        <VStack gap={2} style={{ maxHeight: "calc(var(--spacing-10) * 5)", overflowY: "auto" }}>
          <small>Only managed tasks and supported agents are shown; detached processes may not be observed. Task status does not confirm a business outcome.</small>
          {visible.map((task) => (
            <section key={task.id} aria-label={task.name}>
              <HStack gap={2} vAlign="center">
                <StatusDot label={statusLabels[task.state]} variant={task.state === "running" ? "accent" : task.state === "failed" ? "error" : "neutral"} isPulsing={task.state === "running"} />
                <strong>{task.name}</strong>
                <small>{task.source} · {statusLabels[task.state]}</small>
              </HStack>
              <small>ID: {task.id} · Started <time dateTime={task.startedAt}>{new Date(task.startedAt).toLocaleString()}</time> · Last activity <time dateTime={task.updatedAt}>{new Date(task.updatedAt).toLocaleString()}</time>{task.exitCode != null ? ` · Exit code ${task.exitCode}` : ""}</small>
              {task.outputTruncated ? <p>Earlier output truncated.</p> : null}
              {task.output ? <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{task.output}</pre> : <p>{task.outputUnavailable ? "Output unavailable." : "No output observed yet."}</p>}
            </section>
          ))}
        </VStack>
      </Collapsible>
    </section>
  );
}
