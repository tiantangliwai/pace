import type { BackgroundTask } from "@pace/core";
import { boundedBackgroundTasks, type BackgroundTaskStore } from "../persistence/background-task-store";

type State = {
  tasks: Map<string, BackgroundTask>;
  watermark: number;
  loading: Promise<void>;
  timer?: ReturnType<typeof setTimeout>;
  dirty: boolean;
  deleted: boolean;
  error?: unknown;
};

/** Maintain one in-memory, sequenced view and an overwriteable bounded disk snapshot. */
export function createBackgroundTaskController(store?: BackgroundTaskStore) {
  const states = new Map<string, State>();
  const tombstones = new Set<string>();

  function getState(sessionId: string): State {
    const existing = states.get(sessionId);
    if (existing) return existing;
    const state: State = { tasks: new Map(), watermark: 0, loading: Promise.resolve(), dirty: false, deleted: tombstones.has(sessionId) };
    states.set(sessionId, state);
    if (store && !state.deleted) {
      state.loading = store.read(sessionId).then((tasks) => {
        if (state.deleted) return;
        for (const task of tasks) {
          if (!state.tasks.has(task.id)) {
            state.tasks.set(task.id, task.state === "queued" || task.state === "running" ? { ...task, state: "unknown" } : task);
          }
        }
        state.tasks = new Map(boundedBackgroundTasks(sessionId, [...state.tasks.values()]).map((task) => [task.id, task]));
      });
      void state.loading.catch(() => {});
    }
    return state;
  }

  async function save(sessionId: string, state: State) {
    await state.loading;
    if (!store || state.deleted || !state.dirty) return;
    state.dirty = false;
    try {
      await store.save(sessionId, boundedBackgroundTasks(sessionId, [...state.tasks.values()]));
      state.error = undefined;
    } catch (error) {
      state.dirty = true;
      state.error = error;
      throw error;
    }
  }

  function schedule(sessionId: string, state: State) {
    if (!store || state.timer) return;
    state.timer = setTimeout(() => {
      state.timer = undefined;
      void save(sessionId, state).catch(() => {});
    }, 300);
    state.timer.unref?.();
  }

  return {
    record(sessionId: string, task: BackgroundTask, seq: number) {
      if (tombstones.has(sessionId) || task.sessionId !== sessionId) return;
      const state = getState(sessionId);
      state.tasks.delete(task.id);
      state.tasks.set(task.id, task);
      state.tasks = new Map(boundedBackgroundTasks(sessionId, [...state.tasks.values()]).map((item) => [item.id, item]));
      state.watermark = Math.max(state.watermark, seq);
      state.dirty = true;
      schedule(sessionId, state);
    },
    unconfirmedTasks(sessionId: string) {
      const state = states.get(sessionId);
      if (!state || state.deleted) return [];
      return [...state.tasks.values()].filter((task) => task.state === "running" || task.state === "queued").map((task) => ({ ...task, state: "unknown" as const }));
    },
    async snapshot(sessionId: string) {
      const state = getState(sessionId);
      await state.loading;
      return { watermark: state.watermark, tasks: state.deleted ? [] : boundedBackgroundTasks(sessionId, [...state.tasks.values()]) };
    },
    async remove(sessionId: string) {
      tombstones.add(sessionId);
      const state = getState(sessionId);
      state.deleted = true;
      if (state.timer) clearTimeout(state.timer);
      state.timer = undefined;
      await state.loading;
      await store?.remove(sessionId);
      state.tasks.clear();
    },
    async flush() {
      for (const [sessionId, state] of states) {
        if (state.timer) clearTimeout(state.timer);
        state.timer = undefined;
        await save(sessionId, state);
        if (state.error) throw state.error;
      }
      await store?.flush();
    },
  };
}
