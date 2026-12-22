# Readable Tool Results Implementation Plan

> **For agentic workers:** implement the approved presentation-only change with focused tests.

**Goal:** Render multiline values in expanded structured tool results while preserving access to the raw output.

**Architecture:** The shared ChatToolDetail already receives serialized outputs from both top-level and nested calls, including the legacy bridge. Detect structured tool envelopes there, decode JSON once, and generate a readable hierarchy; keep the original string in an Astryx disclosure. Leave ordinary strings and unrelated JSON unchanged. No runtime or persisted data changes.

**Tech Stack:** React, Astryx Collapsible, TypeScript, Vitest.

### Task 1: Format structured result values

**Files:** `apps/desktop/src/shared/ui/chat/chat-tool.tsx`, `apps/desktop/src/shared/ui/chat/chat-tool.test.tsx`.

- [x] Add failing tests for the user's `content` + `details.diff`/`details.patch` shape, nested multiline text, literal backslash-n, arrays, empty/null/scalar values, invalid JSON and ordinary output.
- [x] Implement a safe presentation-only parser for recognized text/image content blocks and `details.diff`/`details.patch`. Decode JSON once, preserve numeric source spelling, disambiguate path keys, and include every leaf; multiline strings use actual newline characters. Fall back to the unmodified output for all other input or unsupported numeric source tracking.
- [x] Render the formatted result in the existing result section, with the original output accessible in a Collapsible disclosure. Keep errors and nested tool calls compatible. Run focused tests.

### Task 2: Integration and verification

**Files:** `apps/desktop/src/shared/ui/chat/chat-tool-step.test.tsx`, `apps/desktop/src/entities/session/cot-view.test.ts`.

- [x] Add regression tests to exercise expanded top-level/nested calls and JSON string/object results through the existing runtime projection; verify that multiline values are visible and the raw output remains available.
- [x] Run the relevant Vitest files, `bun run typecheck`, `bun run lint`, and `git diff --check`. Check modified files through LSP. Record any limitations and commit only this change in the existing isolated worktree.
