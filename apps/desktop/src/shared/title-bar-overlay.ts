/**
 * Keep the Windows Window Controls Overlay inside the app theme.
 *
 * On Windows Pace hides the native title bar and lets the OS draw its
 * min/max/close buttons on top of Pace's own 40px header band (Window
 * Controls Overlay). The strip behind those buttons is painted by the OS in
 * `titleBarOverlay.color`, which starts at the neutral light theme — without
 * this sync, switching to a dark theme left that strip white (the top "表头"
 * stayed light while the rest of the window followed the theme).
 *
 * Two responsibilities, one hook:
 * 1. Push the resolved body background/foreground of the active theme to the
 *    main process (`set_title_bar_overlay`) whenever the appearance changes.
 * 2. Report how much right-hand space the caption buttons occupy so the
 *    header band can keep its actions clear of them — the same job the macOS
 *    traffic lights do on the left via `--pigui-chrome-safe-left`.
 *
 * When the overlay is absent (browser dev server, Linux frame, macOS) the
 * hook is inert: `"0px"` and no IPC.
 */

import { useEffect, useState } from "react";

import { invoke } from "@/shared/runtime";
import { useAppearance } from "@/shared/theme";

interface WindowControlsOverlay {
  visible: boolean;
  getTitlebarAreaRect(): DOMRect;
  addEventListener(type: "geometrychange", listener: () => void): void;
  removeEventListener(type: "geometrychange", listener: () => void): void;
}

function getWindowControlsOverlay(): WindowControlsOverlay | null {
  const overlay = (
    navigator as Navigator & { windowControlsOverlay?: WindowControlsOverlay }
  ).windowControlsOverlay;

  return overlay ?? null;
}

/**
 * Width of the caption-button strip: everything right of the titlebar area.
 * The rect and `window.innerWidth` are both CSS pixels, matching the CSS var.
 */
function overlaySafeRight(overlay: WindowControlsOverlay | null): string {
  if (!overlay || !overlay.visible) {
    return "0px";
  }

  const inset = Math.round(window.innerWidth - overlay.getTitlebarAreaRect().right);

  return inset > 0 ? `${inset}px` : "0px";
}

/**
 * Resolved theme colors of the app body, straight from the DOM so every
 * theme (neutral, One Dark, Dracula, …) and light/system mode is covered
 * without duplicating palette tables here.
 */
function readWindowChromeColors(): { color: string; symbolColor: string } | null {
  const layout = document.querySelector<HTMLElement>(".pigui-app-layout");

  if (!layout) {
    return null;
  }

  const style = getComputedStyle(layout);
  const color = style.backgroundColor;
  const symbolColor = style.color;

  // Fully transparent background would leave the strip unreadable; skip
  // rather than pushing a color the OS cannot render meaningfully.
  if (!color || !symbolColor || color === "rgba(0, 0, 0, 0)") {
    return null;
  }

  return { color, symbolColor };
}

/**
 * Right-hand inset for the header band (`--pigui-chrome-safe-right`), and a
 * side effect that recolors the overlay strip with the active theme.
 */
export function useTitleBarOverlaySync(): string {
  const { theme, mode } = useAppearance();
  const [safeRight, setSafeRight] = useState("0px");

  useEffect(() => {
    const overlay = getWindowControlsOverlay();

    const sync = () => {
      setSafeRight(overlaySafeRight(overlay));

      if (!overlay || !overlay.visible) {
        return;
      }

      const colors = readWindowChromeColors();

      if (colors) {
        // Fire-and-forget: the overlay is cosmetic; a failed call (or the
        // browser-fallback rejection) must never surface to the user.
        void invoke("set_title_bar_overlay", colors).catch(() => {});
      }
    };

    sync();
    overlay?.addEventListener("geometrychange", sync);

    return () => {
      overlay?.removeEventListener("geometrychange", sync);
    };
    // Theme/mode changes re-resolve the DOM colors; the effect re-runs on both.
  }, [theme, mode]);

  return safeRight;
}
