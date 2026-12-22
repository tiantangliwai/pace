import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { join } from "node:path";
import { limitBackgroundTaskOutput, type BackgroundTask } from "@pace/core";

type TaskPhase = "start" | "update" | "end";
type Listener = (task: BackgroundTask, phase: TaskPhase) => void;
type Running = { child: ChildProcess; task: BackgroundTask; stopping: boolean; finished: boolean; timer?: ReturnType<typeof setTimeout>; done: Promise<void>; resolve: () => void };

/** Owns only processes launched by this Session. Detached descendants may escape its control. */
export function createBackgroundShellManager(sessionId: string) {
  const listeners = new Set<Listener>();
  const running = new Set<Running>();
  let disposed = false;
  const emit = (record: Running, phase: TaskPhase) => {
    record.task.updatedAt = new Date().toISOString();
    for (const listener of listeners) listener({ ...record.task }, phase);
  };
  const finish = (record: Running, state: BackgroundTask["state"], exitCode: number | null) => {
    if (record.finished) return;
    record.finished = true;
    if (record.timer) clearTimeout(record.timer);
    record.task.state = state;
    record.task.exitCode = exitCode;
    running.delete(record);
    emit(record, "end");
    record.resolve();
  };
  const append = (record: Running, text: string) => {
    if (record.finished || !text) return;
    const limited = limitBackgroundTaskOutput(record.task.output + text);
    record.task.output = limited.output;
    record.task.outputTruncated ||= limited.truncated;
    if (!record.timer) record.timer = setTimeout(() => {
      record.timer = undefined;
      if (!record.finished) emit(record, "update");
    }, 100);
  };
  return {
    subscribe(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    start(input: { command: string; cwd: string; toolCallId: string }): Promise<string> {
      if (disposed) return Promise.reject(new Error("Background shell manager is closed."));
      const now = new Date().toISOString();
      const child = spawn(input.command, { cwd: input.cwd, shell: true, detached: process.platform !== "win32", windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
      let resolveDone!: () => void;
      const done = new Promise<void>((resolve) => { resolveDone = resolve; });
      const record: Running = {
        child, stopping: false, finished: false, done, resolve: resolveDone,
        task: { id: randomUUID(), sessionId, source: "shell", ownerToolCallId: input.toolCallId, name: input.command.slice(0, 120), state: "queued", startedAt: now, updatedAt: now, output: "", outputTruncated: false },
      };
      running.add(record);
      emit(record, "start");
      child.stdout?.setEncoding("utf8");
      child.stderr?.setEncoding("utf8");
      child.stdout?.on("data", (text: string) => append(record, text));
      child.stderr?.on("data", (text: string) => append(record, text));
      child.on("close", (code) => finish(record, record.stopping ? "cancelled" : code === 0 ? "completed" : "failed", code));
      return new Promise((resolve, reject) => {
        child.once("spawn", () => {
          if (record.finished) return;
          record.task.state = "running";
          emit(record, "update");
          resolve(record.task.id);
        });
        child.once("error", (error) => {
          append(record, `Process error: ${error.message}\n`);
          finish(record, "failed", null);
          reject(error);
        });
      });
    },
    async dispose() {
      disposed = true;
      const active = [...running];
      for (const record of active) {
        record.stopping = true;
        if (!record.child.pid) continue;
        if (process.platform === "win32") {
          // taskkill needs a live leader; descendants that outlive it are not
          // safely identifiable on Windows without OS-level job containment.
          if (record.child.exitCode !== null || record.child.signalCode !== null) continue;
          const taskkill = spawn(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "taskkill.exe"), ["/PID", String(record.child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
          taskkill.on("error", () => { record.child.kill(); });
        } else {
          // The shell leader may exit before a child holding its pipes does.
          try { process.kill(-record.child.pid, "SIGKILL"); } catch {
            if (record.child.exitCode === null && record.child.signalCode === null) record.child.kill("SIGKILL");
          }
        }
      }
      let timeout: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([Promise.all(active.map((record) => record.done)), new Promise<void>((resolve) => { timeout = setTimeout(resolve, 3000); })]);
      if (timeout) clearTimeout(timeout);
      for (const record of active) if (!record.finished) finish(record, "unknown", null);
      listeners.clear();
    },
  };
}
