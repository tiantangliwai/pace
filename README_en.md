<p align="center">
  <img src="build/icon-512.png" alt="" width="128" height="128">
</p>
<h1 align="center">Pace</h1>
<p align="center">The desktop GUI for the <a href="https://pi.dev">Pi coding agent</a> — Windows x64 ready, with custom providers and a Chinese interface.</p>

<p align="center">English | <a href="README.zh-CN.md">简体中文</a></p>

<p align="center">
  <a href="https://github.com/tiantangliwai/pace/releases/latest"><img src="https://img.shields.io/github/v/release/tiantangliwai/pace?display_name=tag" alt="Release"></a>
  <a href="https://github.com/tiantangliwai/pace"><img src="https://img.shields.io/badge/platform-Windows%20x64%20%7C%20macOS%20arm64%20%7C%20Linux%20x64-black" alt="Platform: Windows x64, macOS arm64 and Linux x64"></a>
  <a href="https://github.com/BubblePtr/pace"><img src="https://img.shields.io/badge/fork%20of-BubblePtr%2Fpace-blue" alt="Fork of BubblePtr/pace"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/tiantangliwai/pace" alt="License: Apache-2.0"></a>
</p>

Pace is a desktop workbench for the [Pi coding agent](https://pi.dev). Pi is a terminal coding agent with a VS Code-style extension model: packages can contribute tools, commands, skills, prompts and themes. Pace carries that model to the desktop so the agent stays yours to shape. The name comes from *move at your own pace*: you own the agent and decide the rhythm.

> [!NOTE]
> **This repository is a fork of [`BubblePtr/pace`](https://github.com/BubblePtr/pace), maintained at [`tiantangliwai/pace`](https://github.com/tiantangliwai/pace).** It follows upstream Pace and adds Windows x64 support, a 简体中文 interface, custom providers and appearance themes. Pi is still the only engine and the architecture is unchanged — see [Fork-specific changes](#fork-specific-changes).

> [!NOTE]
> Pace is still in early `0.y.z` development, and only the latest GitHub Release is supported. Journal and projection formats may change between minor versions; the built-in updater handles upgrades. Pi's own session data is unaffected (see [Local data and recovery](#local-data-and-recovery)).

<p align="center">
  <img src="docs/assets/readme/home.png" alt="Pace home screen with the New Chat composer, model picker and prompt suggestions" width="800">
</p>

## Highlights

- **Session timeline**: read the agent's chain of thought and tool calls in order, with token usage and cost per turn. Follow a live run or replay a recorded session to see what each step did and what it spent.
- **Session Dock**: Changes, Files, Terminal and an embedded Browser share a single sidebar beside the conversation.
- **Your existing Pi setup**: Pace uses the sessions, auth and extensions under `~/.pi/agent`, and its Packages page manages Pi packages without leaving the app.
- **Pi stays the only engine**: Pace does not fork Pi or add a second runtime. Pi's local logs remain the source of truth, and uninstalling Pace never removes a Pi session.

## Fork-specific changes

- **Native Windows x64 support.** Project selection accepts drive-letter and UNC paths; checkouts, Changes, Files, chat file links and resource diagnostics handle Windows paths, including case-insensitive and symlink boundaries. The terminal uses the Windows shell from `SHELL` / `ComSpec`, the default system menu bar is gone, and the window controls follow the active app theme instead of leaving a pale title-bar strip.
- **Windows x64 installer.** Build an unsigned NSIS installer locally with `bun run dist:win` (or `bun run package:win`). It installs per-user in one click, ships 简体中文 and English setup screens, and upgrades an existing install in place. Packaging must run on a Windows x64 host; `--binaries-mirror` and `--electron-mirror` help when GitHub downloads are slow.
- **English and 简体中文 UI.** Settings → General switches the interface language immediately. The choice is stored on this device, and untranslated strings fall back to English.
- **Custom providers.** Settings → Providers → Custom providers edits entries in Pi's `models.json`: API format (OpenAI Completions, OpenAI Responses or Anthropic Messages), base URL, API key and models. Fetch the model list from the provider's `/models` endpoint, tick which models accept image input, then edit or delete the entry later. Leaving the API-key field blank while editing keeps the saved key.
- **Appearance themes.** Settings → General includes Neutral, One Dark, One Dark Pro, Dracula, Nord and GitHub Dark, with follow-system / light / dark color modes. Changes take effect immediately and are saved on this device.
- **Unified `@` menu in the composer.** Typing `@` lists skills and commands first, followed by workspace files. The text sent to Pi still uses Pi's own command syntax.
- **Bundled Pi 1.10.0**, plus fork fixes for session resume/fork identities, queued follow-up anchoring, cross-project session navigation, skill-folder selection and local resource overwrite checks.

## Who this is not for

- You use Pi purely in the terminal and do not need a graphical view of cost, chain of thought or tool calls.
- You are on an Intel Mac, Windows on ARM or a 32-bit platform. This fork targets Windows x64; upstream builds cover Apple Silicon macOS and Linux x64.
- You want an agent client that does not depend on Pi. Pace has no agent loop of its own — Pi handles inference and context management.
- You need browser OAuth inside the app on Windows today. Provider and MCP browser sign-in are disabled on Windows for now; use API-key providers instead (see [Known limitations](#known-limitations)).

## Getting started

### Install

Windows x64 is the primary target of this fork. Prebuilt installers appear on [this fork's Releases](https://github.com/tiantangliwai/pace/releases) when published, and can always be built locally. On macOS and Linux, use upstream release artifacts or build this source tree yourself.

| Platform | Install | Updates |
| --- | --- | --- |
| Windows 10/11 (x64) | Run the NSIS installer from [this fork's Releases](https://github.com/tiantangliwai/pace/releases), or [build it locally](#build-the-windows-installer). | The installer upgrades in place; in-app updates require a Release published on this fork. |
| macOS 12+ (Apple Silicon) | Open the signed DMG from [upstream Releases](https://github.com/BubblePtr/pace/releases) and drag Pace into Applications, or build from source. | In-app |
| Linux AppImage (x64) | `chmod +x` the file from [upstream Releases](https://github.com/BubblePtr/pace/releases) and run it. Without FUSE, add `--appimage-extract-and-run`. | In-app |
| Linux deb (x64) | Install with `apt`. | Install the new package manually |

The Pi runtime is bundled, so you do not need a separate `pi` install. See [`docs/release/linux.md`](docs/release/linux.md) for Linux and [`docs/release/macos.md`](docs/release/macos.md) for macOS.

#### Build the Windows installer

You need a Windows x64 host, Bun 1.3.x and Node 24. Cross-compiling from another platform is not supported.

```sh
bun install
bun run dist:win          # -> dist/Pace-<version>-win-x64.exe
# or: bun run package:win # also runs bun install --frozen-lockfile
```

If downloads from GitHub are slow, use electron-builder mirrors:

```sh
node scripts/package-windows.mjs --skip-install --binaries-mirror=https://npmmirror.com/mirrors/electron-builder-binaries/ --electron-mirror=https://npmmirror.com/mirrors/electron/
```

The script also honours `ELECTRON_BUILDER_BINARIES_MIRROR` and `ELECTRON_MIRROR`.

- The installer is **unsigned**, so Windows SmartScreen may warn on first launch. Choose **More info → Run anyway**.
- Installation is one-click and per-user (there is no install-directory page). Later installers update the existing install in place.
- In-app updates look for Releases on `tiantangliwai/pace`. Publishing one requires `latest.yml`, the installer and its blockmap.

### Your first session

1. On first launch, Pace checks the bundled Pi runtime, the data directory and your model provider login, and shows where data will be stored. If you are not signed in, configure a provider in Settings → Providers. On Windows use an API key; browser OAuth is disabled there.
2. Pick a project directory — on Windows, either a drive-letter or UNC path — and create a session.
3. Optional: open Settings → General to switch between English and 简体中文 or choose an appearance theme; use Settings → Providers → Custom providers to add your own endpoint and models.
4. Send a message, for example: *Explain this repo's architecture*.
5. Read the conversation in Live Chat, inspect chain of thought and tool calls in Trajectory, and check the turn's token usage and cost in the status bar.

## How Pace works

- **Pi owns the context.** Pi's session log under `~/.pi` is the single source of truth. Pace never assembles a prompt and never writes to that log; it persists only projections of Pi's event stream in its own directory.
- **The event journal drives the UI.** Every Pi event is normalized, sequenced and appended to a journal. The live timeline, history replay and cost accounting all derive from it.
- **The GUI never blocks the agent.** The backend runs in a dedicated Electron `utilityProcess`, and each root session runs Pi in its own process, so heavy log parsing or a crashing session cannot freeze the window.
- **Designed for extension.** Event routing, the Session Dock and the gateway capability model are built so Pi extensions can contribute panels and controls. That protocol is the first roadmap item below.

For the code-level map, read [`docs/architecture.md`](docs/architecture.md).

## Extensions

Pace reuses Pi's `Package → Extension / Skill / Prompt / Theme` model unchanged. The **Packages** page in the sidebar installs, removes and updates packages, toggles individual resources, and adds local resources to Pi's convention directories. Local skill folders can be chosen with a directory picker. Package rows flag available updates, and resource details show extension errors from the most recently active session. Changes take effect for the next new session.

Extensions cannot contribute GUI panels yet. Roadmap, in priority order:

1. **Extension Surface protocol**: let a Pi extension register its own panel, driven by the same event stream as the built-in views.
2. **Multi-agent workflow visualization**: render multi-step and multi-agent runs as an execution topology instead of interleaved logs.
3. **Pluggable runtime tuning**: expose prompt injection, permissions and interruption policy as extension points, so behaviour changes ship as packages instead of client patches.

## Local data and recovery

| Data | Installed app | `bun run dev` | Owner |
| --- | --- | --- | --- |
| Pi sessions, auth, extensions | `~/.pi/agent` (Windows: `%USERPROFILE%\.pi\agent`) | shared | Pi owns session truth; Pace manages user resource settings through the SDK and imports local resources. |
| Session journal, projections, preflight state | `~/.pace` (Windows: `%USERPROFILE%\.pace`) | `~/.pace-dev` | Pace. Override with `PACE_DATA_DIR` (`PIGUI_DATA_DIR` is a deprecated alias). |
| Renderer preferences (project registry, drafts, model choice, language, theme), Chromium profile | Electron userData (Windows: `%APPDATA%\Pace`; macOS: `~/Library/Application Support/Pace`; Linux: `~/.config/Pace`) | userData `-dev` | Pace. |

Deleting Pace's data directory loses only UI history and cost statistics. Pi session data is never touched, and Pi can rebuild its state from its own log at any time.

## Known limitations

- **Browser OAuth is disabled on Windows.** Provider and MCP browser sign-in fail closed on Windows until a safe browser bridge exists. Configure provider API keys in Settings → Providers; MCP servers that require OAuth cannot sign in from Pace on Windows yet.
- **The Windows installer is unsigned.** Expect a SmartScreen warning on first run. Packaging currently requires a Windows x64 host.
- **Windows in-app updates require a fork Release.** The updater only finds builds published on `tiantangliwai/pace` with `latest.yml`, the installer and its blockmap; otherwise run a newer installer in place.
- **macOS and Linux artifacts come from upstream.** To use fork-specific changes on those platforms, build this source tree locally.
- **Extension GUI panels are not available yet.** See [Extensions](#extensions).

## Support and security

- **Bugs and feature requests**: open an issue on [tiantangliwai/pace](https://github.com/tiantangliwai/pace/issues). If the problem also reproduces in upstream Pace, report it to [BubblePtr/pace](https://github.com/BubblePtr/pace/issues).
- **Security vulnerabilities**: do not open a public issue. Report privately as described in [SECURITY.md](SECURITY.md). Only the latest release is supported.
- **Release notes**: [this fork's Releases](https://github.com/tiantangliwai/pace/releases) and [`docs/release/`](docs/release/).

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md) for setup, verification commands, branch rules and a good first PR. For this fork, clone `https://github.com/tiantangliwai/pace.git`, run `bun install` and `bun run dev`, and keep affected tests green while iterating (`bunx vitest run <paths…>`). Before opening a PR, run the full gate: `bun run typecheck`, `bun run lint`, `bun run test` and `bun run build`.

[`docs/architecture.md`](docs/architecture.md) maps the event pipeline and where each concern lives in the code. [`AGENTS.md`](AGENTS.md) is the complete rule set for human and agent contributors, including this local fork's packaging and push boundaries (package and push only when explicitly requested, and only to this fork). By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

Pace is released under the [Apache License 2.0](LICENSE). This fork is derived from [BubblePtr/pace](https://github.com/BubblePtr/pace) and stays under the same license. The Pace name and icon are not covered by that grant. Pi is a separate project with its own license.
