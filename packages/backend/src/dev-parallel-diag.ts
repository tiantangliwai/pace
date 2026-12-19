// TEMPORARY diagnostic logger for the parallel-session investigation.
// Removed after the root cause is found. Writes to a fixed workspace file so
// the agent can read timing even when the dev terminal is not visible.
import { appendFileSync } from "node:fs";

const LOG_PATH = "D:/project/PiAgent/.workbuddy/parallel-diag.log";

export function diag(tag: string, detail: Record<string, unknown> = {}) {
  try {
    const line = `${new Date().toISOString()} pid=${process.pid} ${tag} ${JSON.stringify(detail)}\n`;
    appendFileSync(LOG_PATH, line, "utf8");
  } catch {
    // Diagnostics must never affect behaviour.
  }
}
