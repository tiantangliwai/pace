# Readable expanded tool results

## Problem

Expanded tool results are currently serialized as compact JSON. Newlines inside string fields such as `details.diff` and `details.patch` are escaped, leaving a long line that is hard to read.

## Approved behavior

- In expanded chat tool results, display structured tool responses in a readable hierarchy with the original field names, values and array order. Render actual newline characters in string values as line breaks, including nested fields and content blocks; preserve indentation and whitespace in those values.
- Accept an object response or a JSON string that can be identified as a structured tool response, and decode JSON only once. Do not blindly replace `\\n`: literal backslash-n characters must stay literal. Ordinary text, invalid JSON and non-tool JSON remain unchanged.
- Keep the full original serialized result accessible for copying and inspection; formatting is presentation only and must not mutate persisted events, alter command execution, omit metadata, or interpret result text as HTML.
- Apply the same behavior for nested tools and existing bridge paths where the structured tool response is available. Truncation or unavailability must not be presented as complete output.

## Alternatives

Indented `JSON.stringify` alone formats object keys but still escapes embedded newlines. Global replacement of `\\n` can corrupt legitimate backslash sequences. A field-aware view with the original data available avoids both problems.

## Verification

Add unit and component tests for the provided multiline patch shape, nested strings, literal backslash-n, arrays, plain text, invalid JSON and errors, as well as any applicable nested/legacy bridge path. Run affected tests, typecheck and lint. Preserve all unrelated uncommitted work and implement in the existing isolated worktree.
