# Dock Toggle Placement Implementation Plan

> **For agentic workers:** implement the approved design with focused tests.

**Goal:** Keep the Session Dock toggle visible and clickable when the window or Dock is resized.

**Architecture:** Move the existing trigger out of AppFrame's overlaid window titlebar into a reserved Chat-pane toolbar directly below that titlebar. Keep the same toggle state and hide it in Draft mode. Use a right inset to keep the resize handle's hit target separate.

**Tech Stack:** React, Astryx, Vitest, Playwright Electron.

### Implementation and verification

- [x] Update the workspace tests to require the toggle in the Chat-pane toolbar, outside the native titlebar and the Dock surface, and preserve Draft behavior. Run the focused tests and observe failure.
- [x] Update `apps/desktop/src/pages/agent-workspace.tsx` to pass the toggle into `AgentWorkspaceSessionsView` and render a dedicated non-shrinking toolbar in both split and non-split layouts. Remove it from `AppFrame.toolbarActions`.
- [x] Update `apps/desktop/src/widgets/session-dock/session-toolbar-actions.tsx` to render the existing non-rail-aligned `SessionDockTrigger`.
- [x] Update relevant workspace assertions for the new placement. Add an Electron smoke test that uses hit-testing and clicks after window and Dock resizing.
- [x] Run focused tests, typecheck, lint and the targeted Electron smoke test. The new smoke test passed; the existing wide-window smoke initially timed out loading Git changes, then passed in isolation.
