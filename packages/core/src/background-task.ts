// Session-local background work is independent of the parent agent's run.
export type BackgroundTaskState =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled"
  | "unknown";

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

export const BACKGROUND_TASK_MAX_LINES = 200;
export const BACKGROUND_TASK_MAX_BYTES = 128 * 1024;

/** Keep the newest output without splitting a UTF-8 character. */
export function limitBackgroundTaskOutput(input: string): { output: string; truncated: boolean } {
  const lines = input.split("\n");
  const endsWithNewline = lines.length > 1 && lines[lines.length - 1] === "";
  if (endsWithNewline) lines.pop();
  const truncatedLines = lines.length > BACKGROUND_TASK_MAX_LINES;
  let output = lines.slice(-BACKGROUND_TASK_MAX_LINES).join("\n");
  if (endsWithNewline) output += "\n";

  const bytes = new TextEncoder().encode(output);
  if (bytes.length <= BACKGROUND_TASK_MAX_BYTES) {
    return { output, truncated: truncatedLines };
  }

  let start = bytes.length - BACKGROUND_TASK_MAX_BYTES;
  while (start < bytes.length && (bytes[start]! & 0xc0) === 0x80) start += 1;
  output = new TextDecoder().decode(bytes.subarray(start));
  return { output, truncated: true };
}
