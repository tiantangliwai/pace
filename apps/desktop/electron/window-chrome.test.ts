import { describe, expect, it } from "vitest";
import { platformWindowChrome } from "./window-chrome";

describe("platform window chrome", () => {
  it("keeps macOS traffic lights and vibrancy on darwin", () => {
    expect(platformWindowChrome("darwin")).toEqual({
      titleBarStyle: "hidden",
      trafficLightPosition: { x: 16, y: 13 },
      transparent: true,
      vibrancy: "under-window",
      visualEffectState: "followWindow",
      backgroundColor: "#00000000",
    });
  });

  it("lets the window manager draw the Linux title bar", () => {
    expect(platformWindowChrome("linux")).toEqual({ frame: true });
  });

  it("draws the Windows caption buttons over the header band via the overlay", () => {
    expect(platformWindowChrome("win32")).toEqual({
      titleBarStyle: "hidden",
      titleBarOverlay: {
        // Neutral light body/foreground; the renderer re-syncs these with the
        // active theme through `set_title_bar_overlay`.
        color: "#f1f1f1",
        symbolColor: "#171717",
        height: 40,
      },
    });
  });

  it("falls back to a decorated frame on unknown platforms", () => {
    expect(platformWindowChrome("freebsd" as NodeJS.Platform)).toEqual({ frame: true });
  });
});
