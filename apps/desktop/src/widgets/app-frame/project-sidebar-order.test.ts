import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applySidebarProjectOrder,
  moveSidebarProject,
  readSidebarProjectOrder,
  subscribeSidebarProjectOrder,
  writeSidebarProjectOrder,
} from "./project-sidebar-order";

const project = (id: string) => ({ id, path: id, displayName: id, addedAt: "2026-01-01" });
const projects = [project("c"), project("b"), project("a")];

describe("sidebar project order", () => {
  beforeEach(() => window.localStorage.clear());

  it("defaults to registry order and preserves manually ordered projects with new projects first", () => {
    expect(applySidebarProjectOrder(projects, [])).toEqual(projects);
    expect(applySidebarProjectOrder(projects, ["a", "b", "missing", "a"]).map((p) => p.id))
      .toEqual(["c", "a", "b"]);
  });

  it("moves before and after, without changing unknown or identical projects", () => {
    expect(moveSidebarProject(["c", "b", "a"], "a", "c", "before")).toEqual(["a", "c", "b"]);
    expect(moveSidebarProject(["c", "b", "a"], "c", "a", "after")).toEqual(["b", "a", "c"]);
    expect(moveSidebarProject(["c", "b", "a"], "missing", "a", "after")).toEqual(["c", "b", "a"]);
    expect(moveSidebarProject(["c", "b", "a"], "a", "a", "before")).toEqual(["c", "b", "a"]);
  });

  it("persists and notifies in the current window and on storage events", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSidebarProjectOrder(listener);
    writeSidebarProjectOrder(["a", "b"]);
    expect(readSidebarProjectOrder()).toEqual(["a", "b"]);
    expect(listener).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new StorageEvent("storage", { key: "pigui.projectSidebar.order.v1" }));
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it("ignores malformed saved data and deduplicates IDs", () => {
    window.localStorage.setItem("pigui.projectSidebar.order.v1", "invalid");
    expect(readSidebarProjectOrder()).toEqual([]);
    window.localStorage.setItem("pigui.projectSidebar.order.v1", JSON.stringify(["a", 7, "a", "b"]));
    expect(readSidebarProjectOrder()).toEqual(["a", "b"]);
  });
});
