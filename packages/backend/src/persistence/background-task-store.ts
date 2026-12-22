import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { limitBackgroundTaskOutput, type BackgroundTask } from "@pace/core";

export type BackgroundTaskStore = {
  read(sessionId: string): Promise<BackgroundTask[]>;
  save(sessionId: string, tasks: readonly BackgroundTask[]): Promise<void>;
  remove(sessionId: string): Promise<void>;
  flush(): Promise<void>;
};

export function isBackgroundTask(value: unknown, sessionId: string): value is BackgroundTask {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const task = value as Record<string, unknown>;
  return task.sessionId === sessionId && typeof task.id === "string" && typeof task.name === "string" &&
    (task.source === "agent" || task.source === "shell" || task.source === "workflow") &&
    ["queued", "running", "completed", "failed", "cancelled", "unknown"].includes(String(task.state)) &&
    typeof task.startedAt === "string" && typeof task.updatedAt === "string" &&
    typeof task.output === "string" && typeof task.outputTruncated === "boolean";
}

export function boundedBackgroundTasks(sessionId: string, tasks: readonly BackgroundTask[]): BackgroundTask[] {
  const clean = tasks.filter((task) => isBackgroundTask(task, sessionId)).map((task) => {
    const limited = limitBackgroundTaskOutput(task.output);
    return { ...task, output: limited.output, outputTruncated: task.outputTruncated || limited.truncated };
  });
  const settled = clean.filter((task) => task.state === "completed" || task.state === "failed" || task.state === "cancelled");
  const keep = new Set(settled.slice(-20).map((task) => task.id));
  return clean.filter((task) => task.state === "queued" || task.state === "running" || task.state === "unknown" || keep.has(task.id));
}

export function createFileBackgroundTaskStore({ dataDir }: { dataDir: string }): BackgroundTaskStore {
  const dir = join(dataDir, "background-tasks");
  const writes = new Map<string, Promise<void>>();
  const pathFor = (sessionId: string) => join(dir, `${createHash("sha256").update(sessionId).digest("hex")}.json`);
  const enqueue = (sessionId: string, operation: () => Promise<void>) => {
    const next = (writes.get(sessionId) ?? Promise.resolve()).catch(() => {}).then(operation);
    writes.set(sessionId, next);
    void next.then(() => { if (writes.get(sessionId) === next) writes.delete(sessionId); }, () => {});
    return next;
  };
  return {
    async read(sessionId) {
      await writes.get(sessionId);
      let raw: string;
      try { raw = await readFile(pathFor(sessionId), "utf8"); }
      catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
      try {
        const parsed: unknown = JSON.parse(raw);
        if (typeof parsed !== "object" || parsed === null || !("version" in parsed) || parsed.version !== 1 || !("tasks" in parsed) || !Array.isArray(parsed.tasks)) return [];
        return boundedBackgroundTasks(sessionId, parsed.tasks.filter((value: unknown): value is BackgroundTask => isBackgroundTask(value, sessionId)));
      } catch (error) { if (error instanceof SyntaxError) return []; throw error; }
    },
    save(sessionId, tasks) {
      const payload = JSON.stringify({ version: 1, tasks: boundedBackgroundTasks(sessionId, tasks) });
      return enqueue(sessionId, async () => {
        await mkdir(dir, { recursive: true });
        const target = pathFor(sessionId);
        const temporary = `${target}.${randomUUID()}.tmp`;
        try { await writeFile(temporary, payload, "utf8"); await rename(temporary, target); }
        finally { await rm(temporary, { force: true }); }
      });
    },
    remove(sessionId) { return enqueue(sessionId, () => rm(pathFor(sessionId), { force: true })); },
    async flush() { await Promise.all(writes.values()); },
  };
}
