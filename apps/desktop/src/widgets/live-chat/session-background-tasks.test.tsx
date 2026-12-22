import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { BackgroundTask } from "@pace/core";
import { render } from "@/test/render";
import { SessionBackgroundTasks } from "./session-background-tasks";

const task: BackgroundTask = {
  id: "a", sessionId: "s1", source: "agent", name: "跟踪本次同步日志", state: "running",
  startedAt: "2026-12-22T10:00:00Z", updatedAt: "2026-12-22T10:00:02Z",
  output: "actual log line", outputTruncated: true,
};

describe("SessionBackgroundTasks", () => {
  it("expands to show only the viewed session's actual output", () => {
    render(<SessionBackgroundTasks sessionId="s1" tasks={[task, { ...task, id: "b", sessionId: "s2", name: "other session" }]} />);
    expect(screen.getByRole("button", { name: /background tasks.*1 running/i })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: /background tasks/i }));
    expect(screen.getByText("跟踪本次同步日志")).toBeInTheDocument();
    expect(screen.getByText(/ID: a/)).toBeInTheDocument();
    expect(screen.getByText("actual log line")).toBeInTheDocument();
    expect(screen.getByText(/earlier output truncated/i)).toBeInTheDocument();
    expect(screen.getByText(/last activity/i)).toBeInTheDocument();
    expect(screen.getByText(/detached processes/i)).toBeInTheDocument();
    expect(screen.queryByText("other session")).not.toBeInTheDocument();
  });

  it("distinguishes missing progress and task completion from business success", () => {
    render(<SessionBackgroundTasks sessionId="s1" tasks={[{ ...task, output: "", outputUnavailable: true, state: "completed" }]} />);
    fireEvent.click(screen.getByRole("button", { name: /background tasks/i }));
    expect(screen.getByText(/output unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/task finished/i)).toBeInTheDocument();
    expect(screen.queryByText(/success/i)).not.toBeInTheDocument();
  });
});
