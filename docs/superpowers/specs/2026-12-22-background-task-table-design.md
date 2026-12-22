# Session background task table

## Goal

Make multiple background tasks easy to scan without losing access to their actual progress. This changes presentation only; it does not discover additional processes or change task execution.

## Design

- Keep the existing session-scoped, initially collapsed background task panel and running-task count.
- When the panel is open, display a compact, table-like list with task name, source, state and last-activity time. Indicate state accessibly as text as well as a status dot.
- Sort by start time, newest first; updating progress must not move an existing task. Preserve input order for equal timestamps, and place invalid timestamps after valid ones while preserving their input order.
- Each task is independently collapsed by default and can be opened and closed using a keyboard-accessible control. Opening one task does not open or close another.
- The expanded area shows the task ID, start time, last activity, exit code when present, actual output, and the existing unavailable or truncated notices. No fake preview or business-success conclusion is generated.
- Keep the explanation that only supported agents and managed processes are observable, and that task state does not establish business success. Ensure long names and output do not overflow; adapt the columns for narrow chat areas while preserving access to all details.
- Continue filtering by the currently viewed session. Switching sessions must not reveal another session's tasks. Task outputs and statuses update as before; expanding or collapsing does not modify task data.

## Implementation and verification

Use existing Astryx layout, status and disclosure components where suitable, with semantic tokens. Keep the change in the existing session background tasks widget; no new backend protocol or persistent state is needed. Add focused tests for newest-first ordering, stable ordering while output changes, independent expand/collapse, session isolation, and output/status edge cases. Run the affected tests, typecheck, lint, and inspect the resulting diff without disturbing the user's unrelated uncommitted changes.
