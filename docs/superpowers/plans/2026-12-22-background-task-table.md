# Background Task Table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Present session background tasks as a compact newest-first list with independently collapsible output.

**Architecture:** Update only the session background task widget. Keep task lifecycle and the outer panel unchanged; sort a filtered copy by start time and render each task as an independent Astryx disclosure. Preserve user modifications elsewhere in the main worktree.

**Tech Stack:** React, TypeScript, Astryx, Vitest and Testing Library.

---

### Task 1: Compact, independently collapsible task rows

**Files:**
- Modify: `apps/desktop/src/widgets/live-chat/session-background-tasks.tsx`
- Modify: `apps/desktop/src/app/styles.css`
- Modify: `docs/superpowers/specs/2026-12-22-background-task-table-design.md`
- Test: `apps/desktop/src/widgets/live-chat/session-background-tasks.test.tsx`

- [x] Add tests covering session filtering, default-closed output, independent opening and closing, latest-start-first sorting and stability across progress updates, ties and invalid timestamps, missing/truncated output, and task status semantics.
- [x] Run `bunx vitest run apps/desktop/src/widgets/live-chat/session-background-tasks.test.tsx` and verify the new tests fail against the old widget.
- [x] Implement the rows with existing Astryx disclosure, layout, status and semantic token primitives. Sort valid start timestamps descending; break ties by task ID, and put invalid timestamps last. Preserve actual output and all status messages behind each row's disclosure.
- [x] Rerun the focused tests, `bun run typecheck`, `bun run lint`, and `git diff --check`; inspect diagnostics and the exact diff. Commit only the new widget, its tests, related styles, design correction and this plan.
