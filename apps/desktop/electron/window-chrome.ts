/**
 * Native window chrome per OS.
 *
 * macOS hides the title bar so Pace's 40px header can host the traffic lights.
 * Windows does the same through the Window Controls Overlay: the OS draws its
 * min/max/close buttons on top of Pace's own header band, so switching the app
 * theme also recolors the strip that used to be the (always light) native
 * title bar. The renderer keeps the overlay colors in sync with the active
 * theme (`set_title_bar_overlay` in main.ts) and reserves right-hand space for
 * the buttons via `--pigui-chrome-safe-right`.
 *
 * Linux keeps the default decorated frame: the window manager draws the title
 * and min/max/close. Hiding the title bar there is frameless with no caption
 * controls at all, and Pace draws none of its own, so the window would be
 * impossible to minimize, maximize or close.
 */
export type TitleBarOverlayOptions = {
  /** Background of the caption-button strip; synced with the app theme. */
  color: string;
  /** Foreground of the caption-button glyphs. */
  symbolColor: string;
  /** Matches Pace's 40px header band so the buttons center in it. */
  height: number;
};

export type WindowChromeOptions = {
  frame?: boolean;
  titleBarStyle?: "hidden";
  titleBarOverlay?: TitleBarOverlayOptions;
  trafficLightPosition?: { x: number; y: number };
  transparent?: boolean;
  vibrancy?: "under-window";
  visualEffectState?: "followWindow";
  backgroundColor?: string;
};

export function platformWindowChrome(platform: NodeJS.Platform): WindowChromeOptions {
  if (platform === "darwin") {
    return {
      titleBarStyle: "hidden",
      trafficLightPosition: { x: 16, y: 13 },
      // Transparent web contents are required for vibrancy to show through
      // CSS; `sidebar` material is too dense to read as glass.
      transparent: true,
      vibrancy: "under-window",
      visualEffectState: "followWindow",
      backgroundColor: "#00000000",
    };
  }

  if (platform === "win32") {
    return {
      titleBarStyle: "hidden",
      titleBarOverlay: {
        // Neutral light theme values. The renderer replaces them with the
        // active theme's body colors right after the window loads.
        color: "#f1f1f1",
        symbolColor: "#171717",
        height: 40,
      },
    };
  }

  return { frame: true };
}
