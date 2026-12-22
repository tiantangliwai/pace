# Return withdrawn queued messages to the composer

## Goal

While an agent is running, withdrawing a queued follow-up should return its content to the same Session's composer and remove its withdrawn row instead of leaving a permanent Withdrawn status. If the composer already contains unsent text, append the returned message after it; preserve existing attachments.

## Behavior and data flow

- Send the existing withdrawal command. Only restore a message once the authoritative response confirms that specific queue entry is withdrawn, including a partial-failure response where that entry was in fact removed. A rejected, consumed or indeterminate withdrawal must not be treated as successful; show the error and preserve the existing draft.
- On confirmed withdrawal, append the returned queued prompt to the latest draft for the originating Session (replace only if that draft is empty), and import queued images as attachments without deleting current ones. Do not overwrite new text typed while the request was in flight.
- The queued prompt is the actual submitted text: text-file attachments and browser annotations have already been expanded into it, so they return as text rather than their original editable attachment/annotation objects. Restore image data as image attachments where available; do not silently lose images if conversion fails.
- Remove confirmed withdrawn entries from the visible queue, including on subsequent authoritative queue synchronization, rather than retaining a Withdrawn row. Other pending entries must remain visible and independently operable.
- Disable repeat actions for the same entry while its request is pending. Switching Sessions during a request must never inject the returned draft or images into another Session; preserve them for the originating Session or keep the withdrawal result recoverable with an explicit notice rather than silently dropping it.
- Preserve and report any failures affecting other queued entries. Never present a still-running or already-consumed message as safely withdrawn.

## Alternatives

Keeping Withdrawn rows with a separate restore button requires an extra action and does not satisfy the requested behavior. Replacing the whole composer would be simpler but can destroy unsent work. Automatic restoration that appends to the existing draft is preferred.

## Verification

Add tests for empty and nonempty drafts, in-flight edits, images and existing attachments, session changes, repeated clicks, successful and unsuccessful withdrawal, partial failure, queue refresh and concurrent messages. Run affected tests, typecheck and lint. Keep the original workspace's uncommitted changes intact; implementation in the existing isolated worktree remains separate until explicitly integrated.
