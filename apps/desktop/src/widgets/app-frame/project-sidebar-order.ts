import type { ProjectRegistryEntry } from "@/entities/project/project-registry";

const storageKey = "pigui.projectSidebar.order.v1";
const changedEvent = "pigui:project-sidebar-order-changed";

export function readSidebarProjectOrder(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter((id): id is string => typeof id === "string"))]
      : [];
  } catch {
    return [];
  }
}

export function writeSidebarProjectOrder(ids: string[]) {
  window.localStorage.setItem(storageKey, JSON.stringify(ids));
  window.dispatchEvent(new Event(changedEvent));
}

export function subscribeSidebarProjectOrder(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };
  window.addEventListener(changedEvent, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(changedEvent, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function applySidebarProjectOrder(projects: ProjectRegistryEntry[], order: string[]) {
  const byId = new Map(projects.map((project) => [project.id, project]));
  const ordered = [...new Set(order)].flatMap((id) => {
    const project = byId.get(id);
    if (!project) return [];
    byId.delete(id);
    return [project];
  });
  // Newly added projects retain the registry's newest-first ordering at the top.
  return [...projects.filter((project) => byId.has(project.id)), ...ordered];
}

export function moveSidebarProject(
  ids: string[],
  fromId: string,
  targetId: string,
  edge: "before" | "after",
) {
  if (fromId === targetId || !ids.includes(fromId) || !ids.includes(targetId)) return ids;
  const next = ids.filter((id) => id !== fromId);
  next.splice(next.indexOf(targetId) + (edge === "after" ? 1 : 0), 0, fromId);
  return next;
}
