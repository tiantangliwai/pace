# Session Background Tasks Implementation Plan

> Historical plan: implementation evolved during review; unchecked items below are not a live completion checklist. In particular, Agent correlation is implemented in `tintinweb-background-bridge.ts` rather than changing the existing `tintinweb.ts` shim. Workflow support uses the installed extension's optional lifecycle/RPC protocol.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show session-owned background Agent activity and managed shell output in a persistent task area.

**Architecture:** Session workers observe supported extensions or own explicitly managed processes. Gateway streams bounded task snapshots and persists lifecycle boundaries and an overwriteable, per-session bounded snapshot. Renderer projects snapshots by stable task identity, independently of the parent run state.

**Tech Stack:** TypeScript, Pi SDK, Electron, React, Astryx, Vitest.

---

## File map

- `packages/core/src/background-task.ts`: task snapshot contract and output limits.
- `packages/core/src/agent-runtime-event.ts`: task event and journal policy.
- `packages/backend/src/subagent/tintinweb-background-bridge.ts`: correlate background Agent calls using returned Agent IDs.
- `packages/backend/src/subagent/tintinweb-background-observer.ts`: observe actual child events via the installed extension registry.
- `packages/backend/src/drivers/pi-sdk-runtime-adapter.ts`: attach and dispose observers in the owning Session worker.
- `packages/backend/src/drivers/background-shell-manager.ts` and `pi-background-shell-extension.ts`: explicit managed process startup, output and exit events.
- `packages/backend/src/drivers/pi-builtin-extensions.ts` and `pi-guard-extension.ts`: register the tool and apply existing destructive-command approval to it.
- `packages/backend/src/persistence/background-task-store.ts` and `packages/backend/src/gateway/runtime-gateway.ts`: bounded, per-session atomic snapshots and live delivery.
- `apps/desktop/src/entities/session/session-runtime-model.ts`: session-local projection.
- `apps/desktop/src/widgets/live-chat/session-background-tasks.tsx` and `live-session-column.tsx`: task panel near the composer.

## Task 1: Stable contracts and bounded output

- [ ] Add the core types below and export them through `packages/core/src/index.ts`:

```ts
export type BackgroundTaskState = "queued" | "running" | "completed" | "failed" | "cancelled" | "unknown";
export type BackgroundTask = {
  id: string;
  sessionId: string;
  source: "agent" | "shell" | "workflow";
  ownerToolCallId?: string;
  name: string;
  state: BackgroundTaskState;
  startedAt: string;
  updatedAt: string;
  output: string;
  outputTruncated: boolean;
  outputUnavailable?: boolean;
  exitCode?: number | null;
};
```

- [ ] Add `background_task` to `AgentRuntimeEvent` with `phase: "start" | "update" | "end"`, `task: BackgroundTask`, `surface: "hidden"`, and `origin: "sdk"`; exclude `update` from `shouldJournalRuntimeEvent`.
- [ ] Add tests for UTF-8-safe output truncation to 200 lines and 128 KiB, including one overlong line, multibyte characters and a truncation indicator. Add tests ensuring journal start/end are kept and progress updates are excluded. Implement the minimum helper to pass the tests.
- [ ] Run `bun run test packages/core/src/background-task.test.ts packages/core/src/agent-runtime-event.test.ts` from this worktree; expect all tests to pass.

## Task 2: Agent identity and actual child progress

- [ ] Extend `packages/backend/src/subagent/tintinweb.test.ts` with two interleaved Agent calls, lifecycle messages delivered before their results, and `run_in_background: true`. Assert that result `details.agentId` joins each task to its exact `toolCallId`, that the initial tool result is not completion, and that no child attaches to an unrelated pending tool.
- [ ] Update `tintinweb.ts` to cache unmatched lifecycle events by source ID and finalize association from a returned ID or an explicit unambiguous `toolCallId`; never guess the last pending call. Preserve existing non-background behavior and tests.
- [ ] Add a tested observer with injected registry access and clock. Its narrow integration interface is:

```ts
type ChildSession = {
  subscribe(listener: (event: unknown) => void): () => void;
};
type AgentRegistry = {
  getRecord(id: string): { session?: ChildSession; status?: string } | undefined;
};
```

- [ ] Track each confirmed background Agent by ID; poll at 250 ms for at most 30 seconds for `record.session`. Subscribe once, and unsubscribe on terminal lifecycle, dispose, or replaced session. Display unavailable progress if no session appears. Do not consume results, steer or stop the Agent.
- [ ] Decode child `tool_execution_update.partialResult.content` as a cumulative snapshot keyed by child tool call ID, `tool_execution_end.result.content` as its final snapshot, and assistant `text_delta` as a delta. Apply the shared output limits; preserve text from distinct calls without duplicating cumulative updates. Avoid exposing non-text blocks as fabricated text.
- [ ] Write fake-timer tests for delayed session creation, incremental tool output, terminal result, unavailable session, interleaved Agents, stop/dispose cleanup and an end event arriving before session creation. Run `bun run test packages/backend/src/subagent/tintinweb.test.ts packages/backend/src/subagent/tintinweb-background-observer.test.ts`.
- [ ] Connect the observer to `pi-sdk-runtime-adapter.ts` in the parent Session worker; emit task events even after the parent run ends. Add an adapter test for a live background Agent after the parent becomes idle. Test unsupported registry versions as unavailable rather than pretending that progress exists.

## Task 3: Bounded storage and renderer projection

- [ ] Add `background-task-store.ts` with per-session serialized writes, atomic file replacement, maximum 200 lines/128 KiB per task, all active/unknown tasks and the 20 most recent terminal tasks. Test UTF-8 boundaries, write ordering, session isolation, cleanup on session deletion, failure handling and the retention limit.
- [ ] Connect store updates to Gateway events; debounce repeated output writes and flush latest state on shutdown. Persist lifecycle boundaries in the existing journal and bounded latest output only in the replaceable snapshot, never every streamed update.
- [ ] Include bounded task snapshots in session snapshot responses without initializing a cold Pi runtime. On cold recovery map previous queued/running states to unknown until a live source confirms them; merge snapshot and live events by sequence so stale reads cannot overwrite newer events. Test old snapshots, restart, live-read race and separate sessions.
- [ ] Project events in `session-runtime-model.ts` without changing parent run status. Add tests for upsert, replay ordering, terminal retention, parent idle with child running and switching between sessions.

## Task 4: Persistent UI

- [ ] Add `session-background-tasks.tsx` beside `live-session-column.tsx`; use Astryx layout, action and status primitives and existing semantic tokens. The Astryx `StatusDotPulsing` template is the reference; no new domain-agnostic shared component is needed.
- [ ] Add component tests for collapsed running count, expansion, actual log output, empty/unavailable output, terminal status, truncation, and no business-success inference. Render only tasks belonging to the viewed Session.
- [ ] Mount the component above `FullChatComposer` without replacing the existing draft/composer logic. Add a live-chat integration test confirming updates after the parent run ends and session switches do not leak tasks.
- [ ] Run the two new/modified desktop test files with `bun run test <paths>`.

## Task 5: Managed Shell and workflow sources

- [ ] Implement an explicit Pi background-shell tool registered by `pi-builtin-extensions.ts`; do not rewrite regular `bash` or scan the system process table. The tool starts a child under the Session cwd, returns a task ID immediately and sends actual stdout/stderr, spawn errors and exit code through the same task events. A command that detaches its own descendants is outside the observation guarantee.
- [ ] Extend `pi-guard-extension.ts` to check the new tool's `command` with the existing `isDangerCommand` and confirmation path before spawning. Test denied and accepted destructive commands, startup errors, nonzero exit, concurrent stdout/stderr, no output, delayed output and disposal on Node; never execute the PTY driver with Bun.
- [ ] For compatible `@tintinweb/pi-subagents` versions, use `subagents:workflow_started` / `subagents:workflow_settled` for workflow lifecycle and check `subagents:rpc:ping` capabilities before `subagents:rpc:workflow_get`. Poll and deduplicate versions, show only supplied logs, stop polling at settlement or disposal; unsupported versions show unknown/unavailable. Test missing features, delayed/out-of-order replies and settlement.
- [ ] `acp_delegate` has no verified protocol in this environment; do not infer completion or fabricate progress. Add it only when a protocol fixture is available.

## Task 6: Verification

- [ ] Run affected Vitest files, `bun run typecheck`, and `bun run lint` from the worktree. Do not run the full suite, build or Windows packaging unless explicitly requested under repo conventions.
- [ ] Manually verify a session running `functions.Agent` with `run_in_background: true` and a child that emits multiple real log lines: the panel updates while the parent is idle, completion means only the Agent completed, and a restart without live confirmation shows unknown. Verify a managed Shell task separately.
- [ ] Review the diff for unrelated changes, race conditions and data exposure. Preserve the original checkout's uncommitted changes; do not push or package.
