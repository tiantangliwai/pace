# Session Dock toggle placement

## Problem

The session Dock toggle is in the global window titlebar while the Dock surface bar is rendered above that chrome. On Windows the native caption-button inset can shift the toggle underneath Dock actions such as Run diagnostics. Window resizing, maximization and Dock resizing make overlap more likely.

## Approved design

Place the existing Show dock / Hide dock control in a dedicated, non-shrinking area at the right edge of the Chat pane's top band, below the window titlebar. It stays in the Chat pane whether the Dock is open or closed, tracks the split as it is resized, and is not overlaid by Dock controls or native window controls. Retain its accessible labels, keyboard operation, and current toggle behavior. Hide it for a Session Draft as today. Do not change the system browser or the Dock's contents.

## Verification

Use automated interaction tests for open/close and panel/trigger separation, and a real browser/Electron layout test with resize, maximize-equivalent sizes and split dragging when the environment allows it. Verify that hit-testing the control targets it and that Run diagnostics remains independently accessible. Report any visual or platform validation that cannot be performed.
