<p align="center">
  <img src="build/icon-512.png" alt="" width="128" height="128">
</p>
<h1 align="center">Pace</h1>
<p align="center">The desktop GUI for the <a href="https://pi.dev">Pi coding agent</a> — with Windows x64 support, custom providers and a Chinese interface.</p>

<p align="center">English | <a href="README.zh-CN.md">简体中文</a></p>

<p align="center">
  <a href="https://github.com/tiantangliwai/pace/releases/latest"><img src="https://img.shields.io/github/v/release/tiantangliwai/pace?display_name=tag" alt="Release"></a>
  <a href="https://github.com/tiantangliwai/pace"><img src="https://img.shields.io/badge/platform-Windows%20x64%20%7C%20macOS%20arm64%20%7C%20Linux%20x64-black" alt="Platform: Windows x64, macOS arm64 and Linux x64"></a>
  <a href="https://github.com/BubblePtr/pace"><img src="https://img.shields.io/badge/fork%20of-BubblePtr%2Fpace-blue" alt="Fork of BubblePtr/pace"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/tiantangliwai/pace" alt="License: Apache-2.0"></a>
</p>

Pi is a coding agent that runs in the terminal, extensible in the spirit of VS Code: packages contribute tools, commands, skills, prompts and themes. Pace brings that flexibility to the desktop, so you can shape a desktop agent that is truly your own. The name comes from *move at your own pace*: developers should keep full ownership of their agent and set their own rhythm.

> [!NOTE]
> **This repository is the [`tiantangliwai/pace`](https://github.com/tiantangliwai/pace) fork of [`BubblePtr/pace`](https://github.com/BubblePtr/pace).** It tracks upstream Pace and adds Windows x64 support, a 简体中文 interface, custom providers and appearance themes. Pi remains the only engine and the architecture is unchanged; see [What this fork adds](#what-this-fork-adds).

> [!NOTE]
> Pace is in early `0.y.z` development. Only the latest version on GitHub Releases is supported. Journal and projection formats may change between minor versions; the in-app updater handles upgrades. Pi's session data is unaffected (see [Local data and recovery](#local-data-and-recovery)).

<p align="center">
  <img src="docs/assets/readme/home.png" alt="Pace home screen: New Chat with model picker and prompt suggestions" width="800">
</p>

## Highlights

- **Session timeline**: follow the agent's chain of thought and tool calls in order, with token usage and cost for every turn. Watch a run live, or replay a recorded session to see what each step did and what it cost.
- **Session Dock**: Changes, Files, Terminal and an embedded Browser share one sidebar next to the conversation.
- **Your Pi setup, as is**: Pace shares the sessions, auth and extensions under `~/.pi/agent`, and the Packages page manages Pi packages without leaving the app.
- **Pi remains the only engine**: Pace is not a fork of Pi or a separate runtime. Pi's local logs stay the source of truth; uninstalling Pace never deletes a Pi session.

## What this fork adds

- **Windows x64 support.** Project registration accepts drive-letter and UNC paths; checkouts, Changes, Files, chat file links and resource diagnostics handle native Windows paths, including case-insensitive and symlink boundaries. The terminal uses the Windows shell from `SHELL` / `ComSpec`, the default system menu bar is removed, and the window controls follow the app theme instead of leaving a light title-bar strip.
- **Windows x64 installer.** Build a local NSIS installer with `bun run dist:win` (or `bun run package:win`): one-click per-user install, 简体中文 / English setup, and in-place upgrades. The installer is unsigned. Packaging requires a Windows x64 host and supports `--binaries-mirror` / `--electron-mirror` for slow GitHub downloads.
- **English / 简体中文 interface.** Settings → General switches the interface language. The choice applies immediately, is remembered on this device, and untranslated text falls back to English.
- **Custom providers.** Settings → Providers → Custom providers adds entries to Pi's `models.json` with an API format (OpenAI Completions, OpenAI Responses or Anthropic Messages), base URL, API key and models. You can fetch models from the provider's `/models` endpoint, mark which models accept image input, and edit or remove an entry later; leaving the API-key field blank on edit keeps the stored key.
- **Appearance themes.** Settings → General offers Neutral, One Dark, One Dark Pro, Dracula, Nord and GitHub Dark, plus a follow-system / light / dark color mode. The theme applies immediately and is remembered on this device.
- **`@` composer menu.** Typing `@` opens one menu that lists skills and commands first, then workspace files. The sent value still uses Pi's own command syntax.
- **Bundled Pi 1.10.0** with fork fixes for session resume/fork identities, queued follow-up anchoring, cross-project session navigation, skill-folder selection and local resource overwrite checks.

## When Pace is not a fit

- You use Pi in the terminal and do not need a graphical view of cost, chain of thought or tool calls.
- You are on an Intel Mac, Windows on ARM or a 32-bit platform. This fork targets Windows x64; upstream installers cover Apple Silicon macOS and Linux x64.
- You want an agent client that does not depend on Pi. Pace has no agent loop of its own; Pi handles inference and context management.
- You need in-app browser OAuth on Windows today. Provider and MCP browser OAuth sign-in are disabled on Windows for now; configure API-key providers instead (see [Known limitations](#known-limitations)).

## Quick start

### Install

Windows x64 is the main target of this fork. Prebuilt installers are published on [this fork's Releases](https://github.com/tiantangliwai/pace/releases) when available, and can always be built locally. macOS and Linux use upstream release artifacts or a local build of the same source tree.

| Platform | Install | Updates |
| --- | --- | --- |
| Windows 10/11 (x64) | Run the NSIS installer from [this fork's Releases](https://github.com/tiantangliwai/pace/releases) or [build it locally](#build-the-windows-installer). | Installer updates in place; in-app updates require a published Release on this fork. |
| macOS 12+ (Apple Silicon) | Open the signed DMG from [upstream Releases](https://github.com/BubblePtr/pace/releases) and drag Pace into Applications, or build from source. | In-app |
| Linux AppImage (x64) | `chmod +x` the file from [upstream Releases](https://github.com/BubblePtr/pace/releases) and run it. Without FUSE, add `--appimage-extract-and-run`. | In-app |
| Linux deb (x64) | Install with `apt`. | Install the new package manually |

The Pi runtime is bundled, so no separate `pi` install is needed. Linux details: [`docs/release/linux.md`](docs/release/linux.md); macOS details: [`docs/release/macos.md`](docs/release/macos.md).

#### Build the Windows installer

Requires a Windows x64 host, Bun 1.3.x and Node 24; the build cannot be cross-compiled from another platform.

```sh
bun install
bun run dist:win          # -> dist/Pace-<version>-win-x64.exe
# or: bun run package:win # also runs bun install --frozen-lockfile
```

When GitHub downloads are slow, point electron-builder at mirrors:

```sh
node scripts/package-windows.mjs --skip-install --binaries-mirror=https://npmmirror.com/mirrors/electron-builder-binaries/ --electron-mirror=https://npmmirror.com/mirrors/electron/
```

The script also reads `ELECTRON_BUILDER_BINARIES_MIRROR` and `ELECTRON_MIRROR`.

- The installer is **unsigned**. Windows SmartScreen may warn on first run; choose **More info → Run anyway**.
- It installs per-user in one click (no installation-directory page); later installers update the existing install in place.
- In-app updates check releases on `tiantangliwai/pace`; publishing them requires `latest.yml`, the installer and its blockmap.

### Start your first session

1. On first launch, Pace checks the bundled Pi runtime, the data directory and your model provider login, and shows where data will be saved. If you are not signed in, configure a provider in Settings → Providers; on Windows use an API key, because browser OAuth is disabled there.
2. Select a project directory — on Windows this can be a drive-letter or UNC path — and create a session.
3. Optional: open Settings → General to switch between English and 简体中文 or pick an appearance theme; open Settings → Providers → Custom providers to add your own endpoint and models.
4. Send a first message, for example: *Explain this repo's architecture*.
5. Read the conversation in Live Chat, inspect the chain of thought and tool calls in Trajectory, and check the turn's token usage and cost in the status bar.

## Design principles

- **Pi owns the context.** Pi's session log under `~/.pi` is the single source of truth. Pace never assembles a prompt and never writes to that log; it stores only projections of Pi's event stream, in its own directory.
- **The event journal drives the UI.** Every Pi event is normalized, sequenced and appended to a journal. The live timeline, history replay and cost accounting are all derived from it.
- **The GUI never blocks the agent.** The backend runs in a separate Electron `utilityProcess` and each root session runs Pi in its own process, so heavy log parsing or a crashing session cannot freeze the window.
- **Built to be extended.** Event routing, the Session Dock and the gateway's capability model are designed so Pi extensions can add their own panels and controls. The protocol for that is the first item on the roadmap below.

How these principles turn into code: [`docs/architecture.md`](docs/architecture.md).

## Extensibility

Pace reuses Pi's `Package → Extension / Skill / Prompt / Theme` model unchanged. The **Packages** page in the sidebar installs, removes and updates packages, toggles individual resources, and adds local resources to Pi's convention directories. Local skill folders can be picked with a directory dialog, and package rows flag available updates while resource details show extension errors from the most recently active session. Changes apply to the next new session.

Extensions cannot contribute GUI panels yet. The roadmap, in priority order:

1. **Extension Surface protocol**: let a Pi extension register its own panel, fed by the same event stream as the built-in views.
2. **Multi-agent workflow visualization**: render multi-step and multi-agent runs as an execution topology instead of interleaved logs.
3. **Pluggable runtime tuning**: expose prompt injection, permissions and interruption policy as extension points, so behavior changes ship as packages rather than client patches.

## Local data and recovery

| Data | Installed app | `bun run dev` | Owner |
| --- | --- | --- | --- |
| Pi sessions, auth, extensions | `~/.pi/agent` (Windows: `%USERPROFILE%\.pi\agent`) | shared | Pi owns session truth; Pace manages user resource settings through the SDK and imports local resources. |
| Session journal, projections, preflight state | `~/.pace` (Windows: `%USERPROFILE%\.pace`) | `~/.pace-dev` | Pace. Override with `PACE_DATA_DIR` (`PIGUI_DATA_DIR` is a deprecated alias). |
| Renderer preferences (project registry, drafts, model choice, language, theme), Chromium profile | Electron userData (Windows: `%APPDATA%\Pace`; macOS: `~/Library/Application Support/Pace`; Linux: `~/.config/Pace`) | userData `-dev` | Pace. |

Deleting Pace's data directory loses only UI history and cost statistics. Pi session data is never touched, and Pi can rebuild its state from its own log at any time.

## Known limitations

- **Windows browser OAuth is disabled.** Provider and MCP browser sign-in fail closed on Windows until a safe browser bridge exists. Configure provider API keys in Settings → Providers; MCP servers that require OAuth cannot sign in from Pace on Windows yet.
- **The Windows installer is unsigned.** Expect a SmartScreen prompt on first run. Packaging currently requires a Windows x64 host.
- **Windows in-app updates need a fork Release.** The updater only finds builds published on `tiantangliwai/pace` with `latest.yml`, the installer and its blockmap; otherwise run a newer installer in place.
- **macOS and Linux artifacts come from upstream.** Fork-specific features require building this source tree locally.
- **Extension GUI panels are not available yet.** See [Extensibility](#extensibility).

## Support and security

- **Bugs and feature requests**: open an issue on [tiantangliwai/pace](https://github.com/tiantangliwai/pace/issues). If the issue also reproduces in upstream Pace, report it to [BubblePtr/pace](https://github.com/BubblePtr/pace/issues).
- **Security vulnerabilities**: do not open a public issue. Report privately as described in [SECURITY.md](SECURITY.md). Only the latest release is supported.
- **Release notes**: [this fork's Releases](https://github.com/tiantangliwai/pace/releases) and [`docs/release/`](docs/release/).

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md): setup, verification commands, branch rules and a good first PR. For this fork, clone `https://github.com/tiantangliwai/pace.git`, run `bun install` and `bun run dev`, and keep affected tests green while iterating (`bunx vitest run <paths…>`). Before opening a PR the full gate is `bun run typecheck`, `bun run lint`, `bun run test` and `bun run build`.

[`docs/architecture.md`](docs/architecture.md) maps the event pipeline and where each concern lives in the code; [`AGENTS.md`](AGENTS.md) holds the full rule set, written for humans and coding agents alike, including the local fork's packaging and push boundaries (package and push only when explicitly requested, and only to this fork). By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

Pace is released under the [Apache License 2.0](LICENSE). This fork is derived from [BubblePtr/pace](https://github.com/BubblePtr/pace) and stays under the same license. The Pace name and icon are not covered by that grant. Pi is a separate project with its own license.
