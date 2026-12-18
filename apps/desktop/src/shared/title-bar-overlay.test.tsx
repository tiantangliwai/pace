import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { saveTheme } from "@/shared/theme";

import { useTitleBarOverlaySync } from "./title-bar-overlay";

const invoke = vi.hoisted(() =>
  vi.fn<(...args: unknown[]) => Promise<boolean>>(() => Promise.resolve(true)),
);

vi.mock("@/shared/runtime", () => ({
  invoke,
}));

interface OverlayStub {
  visible: boolean;
  rect: { right: number };
  listeners: Set<() => void>;
}

function installOverlay(stub: OverlayStub) {
  Object.defineProperty(window.navigator, "windowControlsOverlay", {
    configurable: true,
    value: {
      visible: stub.visible,
      getTitlebarAreaRect: () => stub.rect as DOMRect,
      addEventListener: (_type: string, listener: () => void) => stub.listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => stub.listeners.delete(listener),
    },
  });
}

function installLayout(colors: { backgroundColor: string; color: string } | null) {
  const layout = document.createElement("div");
  layout.className = "pigui-app-layout";
  if (colors) {
    layout.style.backgroundColor = colors.backgroundColor;
    layout.style.color = colors.color;
  }
  document.body.appendChild(layout);

  return layout;
}

beforeEach(() => {
  invoke.mockClear();
  window.localStorage.clear();
});

afterEach(() => {
  document.body.innerHTML = "";
  delete (
    window.navigator as Navigator & { windowControlsOverlay?: unknown }
  ).windowControlsOverlay;
});

describe("useTitleBarOverlaySync", () => {
  it("stays inert when the Window Controls Overlay is absent", () => {
    installLayout({ backgroundColor: "rgb(27, 27, 27)", color: "rgb(250, 250, 250)" });

    const { result } = renderHook(() => useTitleBarOverlaySync());

    expect(result.current).toBe("0px");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("reports the caption-button inset and pushes the theme colors", () => {
    installOverlay({ visible: true, rect: { right: 886 }, listeners: new Set() });
    installLayout({ backgroundColor: "rgb(27, 27, 27)", color: "rgb(250, 250, 250)" });

    const { result } = renderHook(() => useTitleBarOverlaySync());

    // 1024 - 886: everything right of the titlebar area belongs to the buttons.
    expect(result.current).toBe("138px");
    expect(invoke).toHaveBeenCalledWith("set_title_bar_overlay", {
      color: "rgb(27, 27, 27)",
      symbolColor: "rgb(250, 250, 250)",
    });
  });

  it("does not push colors when the body background is transparent", () => {
    installOverlay({ visible: true, rect: { right: 886 }, listeners: new Set() });
    installLayout(null);

    const { result } = renderHook(() => useTitleBarOverlaySync());

    expect(result.current).toBe("138px");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("re-syncs when the theme changes", () => {
    installOverlay({ visible: true, rect: { right: 886 }, listeners: new Set() });
    installLayout({ backgroundColor: "rgb(27, 27, 27)", color: "rgb(250, 250, 250)" });

    renderHook(() => useTitleBarOverlaySync());
    expect(invoke).toHaveBeenCalledTimes(1);

    act(() => {
      saveTheme("one-dark");
    });

    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("keeps the inset in step with overlay geometry changes", () => {
    const stub: OverlayStub = { visible: true, rect: { right: 886 }, listeners: new Set() };
    installOverlay(stub);
    installLayout({ backgroundColor: "rgb(27, 27, 27)", color: "rgb(250, 250, 250)" });

    const { result } = renderHook(() => useTitleBarOverlaySync());
    expect(result.current).toBe("138px");

    // Maximize: the caption buttons move with the wider window.
    stub.rect.right = 1906;
    act(() => {
      for (const listener of stub.listeners) listener();
    });

    expect(result.current).toBe("0px");
  });
});
