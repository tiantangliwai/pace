import { fireEvent, screen, within } from "@testing-library/react";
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
    const row = screen.getByRole("button", { name: /跟踪本次同步日志/ });
    expect(row).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(row);
    expect(screen.getByText(/ID: a/)).toBeVisible();
    expect(screen.getByText("actual log line")).toBeInTheDocument();
    expect(screen.getByText(/earlier output truncated/i)).toBeInTheDocument();
    expect(screen.getAllByText(/last activity/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/detached processes/i)).toBeInTheDocument();
    expect(screen.queryByText("other session")).not.toBeInTheDocument();
  });

  it("distinguishes missing progress and task completion from business success", () => {
    render(<SessionBackgroundTasks sessionId="s1" tasks={[{ ...task, output: "", outputUnavailable: true, state: "completed" }]} />);
    fireEvent.click(screen.getByRole("button", { name: /background tasks/i }));
    fireEvent.click(screen.getByRole("button", { name: /跟踪本次同步日志/ }));
    expect(screen.getByText(/output unavailable/i)).toBeVisible();
    expect(screen.getByText(/type: agent.*status: task finished/i)).toBeVisible();
    expect(screen.getByText("Task finished")).toBeVisible();
    expect(screen.queryByText(/success/i)).not.toBeInTheDocument();
  });

  it("sorts newest first without reordering on activity updates, with stable ties and invalid dates last", () => {
    const old = { ...task, id: "old", name: "Old", startedAt: "2026-12-22T09:00:00Z" };
    const newer = { ...task, id: "new", name: "New", startedAt: "2026-12-22T11:00:00Z" };
    const tie = { ...task, id: "tie", name: "Tie", startedAt: newer.startedAt };
    const invalid = { ...task, id: "invalid", name: "Invalid", startedAt: "invalid" };
    const { rerender } = render(<SessionBackgroundTasks sessionId="s1" tasks={[old, invalid, newer, tie]} />);
    fireEvent.click(screen.getByRole("button", { name: /background tasks/i }));
    const order = () => within(screen.getByRole("region", { name: "Background tasks" })).getAllByRole("button")
      .filter((button) => /New|Old|Tie|Invalid/.test(button.textContent ?? ""))
      .map((button) => button.textContent);
    expect(order().map((name) => name?.match(/New|Old|Tie|Invalid/)?.[0])).toEqual(["New", "Tie", "Old", "Invalid"]);
    rerender(<SessionBackgroundTasks sessionId="s1" tasks={[tie, invalid, { ...old, updatedAt: "2026-12-22T12:00:00Z" }, newer]} />);
    expect(order().map((name) => name?.match(/New|Old|Tie|Invalid/)?.[0])).toEqual(["New", "Tie", "Old", "Invalid"]);
  });

  it("allows independent expansion and collapse as task output updates", () => {
    const other = { ...task, id: "other", name: "Other task", output: "other output" };
    const { rerender } = render(<SessionBackgroundTasks sessionId="s1" tasks={[task, other]} />);
    fireEvent.click(screen.getByRole("button", { name: /background tasks/i }));
    const first = screen.getByRole("button", { name: /跟踪本次同步日志/ });
    const second = screen.getByRole("button", { name: /Other task/ });
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(second).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("actual log line")).not.toBeInTheDocument();
    fireEvent.click(first);
    fireEvent.click(second);
    expect(screen.getByText("actual log line")).toBeVisible();
    expect(screen.getByText("other output")).toBeVisible();
    rerender(<SessionBackgroundTasks sessionId="s1" tasks={[{ ...task, output: "updated output" }, other, { ...task, id: "new", name: "New task", startedAt: "2026-12-22T12:00:00Z" }]} />);
    expect(screen.getByText("updated output")).toBeVisible();
    expect(screen.getByRole("button", { name: /New task/ })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(first);
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("updated output")).not.toBeInTheDocument();
    expect(screen.getByText("other output")).toBeVisible();
  });

  it("does not carry an open task into a different session with the same id", () => {
    const { rerender } = render(<SessionBackgroundTasks sessionId="s1" tasks={[task]} />);
    fireEvent.click(screen.getByRole("button", { name: /background tasks/i }));
    fireEvent.click(screen.getByRole("button", { name: /跟踪本次同步日志/ }));
    expect(screen.getByText("actual log line")).toBeVisible();
    rerender(<SessionBackgroundTasks sessionId="s2" tasks={[{ ...task, sessionId: "s2", name: "Session two", output: "other session output" }]} />);
    expect(screen.getByRole("button", { name: /Session two/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("other session output")).not.toBeInTheDocument();
    expect(screen.queryByText("actual log line")).not.toBeInTheDocument();
  });
});
