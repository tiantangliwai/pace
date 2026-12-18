<p align="center">
  <img src="build/icon-512.png" alt="" width="128" height="128">
</p>
<h1 align="center">Pace</h1>
<p align="center"><a href="https://pi.dev">Pi coding agent</a> 的桌面 GUI —— 支持 Windows x64、自定义服务商与中文界面。</p>

<p align="center"><a href="README_en.md">English</a> | 简体中文</p>

<p align="center">
  <a href="https://github.com/tiantangliwai/pace/releases/latest"><img src="https://img.shields.io/github/v/release/tiantangliwai/pace?display_name=tag" alt="Release"></a>
  <a href="https://github.com/tiantangliwai/pace"><img src="https://img.shields.io/badge/platform-Windows%20x64%20%7C%20macOS%20arm64%20%7C%20Linux%20x64-black" alt="Platform: Windows x64, macOS arm64 and Linux x64"></a>
  <a href="https://github.com/BubblePtr/pace"><img src="https://img.shields.io/badge/fork%20of-BubblePtr%2Fpace-blue" alt="Fork of BubblePtr/pace"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/tiantangliwai/pace" alt="License: Apache-2.0"></a>
</p>

Pi 是运行在终端里的 coding agent，拥有类似 VS Code 的扩展体系：扩展包可以提供工具、命令、技能、提示词和主题。Pace 把这份灵活性带到桌面端，让你自由定制一个真正属于自己的桌面 agent。Pace 的名字取自 *move at your own pace*（按自己的节奏前进）：开发者应当完全拥有自己的 agent，按自己的节奏开发与协作。

> [!NOTE]
> **本仓库是 [`BubblePtr/pace`](https://github.com/BubblePtr/pace) 的 [`tiantangliwai/pace`](https://github.com/tiantangliwai/pace) fork。** 它在跟进上游 Pace 的同时，增加了 Windows x64 支持、简体中文界面、自定义服务商与外观主题。Pi 仍是唯一引擎，整体架构不变；差异见[这个 fork 增加了什么](#这个-fork-增加了什么)。

> [!NOTE]
> Pace 处于 `0.y.z` 早期开发阶段，仅支持 GitHub Releases 上的最新版本。journal 与 projection 的存储格式可能随次版本更新而变化，应用内更新器负责完成升级；Pi 的 session 数据不受影响（见[本地数据与恢复](#本地数据与恢复)）。

<p align="center">
  <img src="docs/assets/readme/home.png" alt="Pace 主界面：New Chat、模型选择与提示建议" width="800">
</p>

## 亮点

- **Session 时间线**：按顺序查看 agent 的思维链和工具调用，以及每一轮的 token 用量与费用。可以实时跟进一次运行，也可以回放已记录的 session，看清每一步做了什么、花了多少。
- **Session Dock**：Changes、Files、Terminal 和内嵌 Browser 共享对话旁的同一个侧边栏。
- **你的 Pi 环境原样可用**：Pace 共享 `~/.pi/agent` 下的 session、认证与扩展；Packages 页面让你无需离开应用即可管理 Pi 扩展包。
- **Pi 仍是唯一引擎**：Pace 不是 Pi 的分支，也不是另一套运行时。session 数据以 Pi 的本地日志为准；卸载 Pace 不会删除任何 Pi session。

## 这个 fork 增加了什么

- **Windows x64 支持。** 项目注册接受盘符路径与 UNC 路径；checkout、Changes、Files、聊天文件链接与资源诊断都能处理原生 Windows 路径（包括大小写不敏感与符号链接边界）。终端使用 `SHELL` / `ComSpec` 指定的 Windows shell，移除了系统默认菜单栏，窗口控制按钮跟随应用主题，不再留下浅色标题栏条。
- **Windows x64 安装包。** 通过 `bun run dist:win`（或 `bun run package:win`）在本地构建 NSIS 安装包：一键按用户安装、支持简体中文 / 英文安装界面、后续安装包原地升级。安装包未签名。打包需要 Windows x64 宿主，并支持 `--binaries-mirror` / `--electron-mirror` 镜像参数以应对 GitHub 下载缓慢。
- **英文 / 简体中文界面。** Settings → General（设置 → 通用）可切换界面语言；立即生效、保存在本机，尚未翻译的文本保持英文。
- **自定义服务商。** Settings → Providers（设置 → 服务商）的 Custom providers 区域可向 Pi 的 `models.json` 添加服务商：支持 OpenAI Completions、OpenAI Responses 或 Anthropic Messages 三种 API 格式，填写 Base URL、API Key 与模型列表；可从服务商的 `/models` 端点拉取模型、勾选哪些模型支持图片输入，并随时编辑或删除。编辑时留空 API Key 会保留已保存的密钥。
- **外观主题。** Settings → General 提供 Neutral、One Dark、One Dark Pro、Dracula、Nord 与 GitHub Dark 六套主题，以及跟随系统 / 浅色 / 深色模式；主题立即生效并保存在本机。
- **`@` 输入菜单。** 输入 `@` 打开统一菜单：先列出 skills 与 commands，再列出工作区文件；发送时仍使用 Pi 自己的命令语法。
- **内置 Pi 1.10.0**，并包含本 fork 对 session 恢复/分叉身份、排队追问锚定、跨项目 session 跳转、skill 目录选择与本地资源覆盖检查的修复。

## 什么时候不需要 Pace

- 你只在终端里用 Pi，不需要图形界面来查看费用、思维链或工具调用。
- 你使用 Intel Mac、Windows on ARM 或 32 位平台。本 fork 面向 Windows x64；上游安装包覆盖 Apple Silicon Mac 与 Linux x64。
- 你想要一个不依赖 Pi 的 agent 客户端。Pace 自己没有 agent 执行循环，推理与上下文管理均由 Pi 负责。
- 你当前就需要在 Windows 上使用应用内浏览器 OAuth 登录。服务商与 MCP 的浏览器 OAuth 登录在 Windows 上暂时禁用，请改用 API Key 配置（见[已知限制](#已知限制)）。

## 快速开始

### 安装

本 fork 主要面向 Windows x64。有预编译安装包时会在[本 fork 的 Releases](https://github.com/tiantangliwai/pace/releases) 发布，也可以随时本地构建。macOS 与 Linux 可使用上游发布产物，或从同一源码树本地构建。

| 平台 | 安装 | 更新 |
| --- | --- | --- |
| Windows 10/11（x64） | 运行[本 fork 的 Releases](https://github.com/tiantangliwai/pace/releases) 中的 NSIS 安装包，或[本地构建](#构建-windows-安装包)。 | 安装包原地更新；应用内更新需要本 fork 已发布 Release。 |
| macOS 12+（Apple Silicon） | 打开[上游 Releases](https://github.com/BubblePtr/pace/releases) 中签名并公证的 DMG，把 Pace 拖入“应用程序”，或从源码构建。 | 应用内更新 |
| Linux AppImage（x64） | 从[上游 Releases](https://github.com/BubblePtr/pace/releases) 下载后 `chmod +x` 运行；缺少 FUSE 时加 `--appimage-extract-and-run`。 | 应用内更新 |
| Linux deb（x64） | 用 `apt` 安装。 | 手动安装新包 |

Pi 运行时已随应用内置，无需单独安装 `pi`。更多 Linux 说明见 [`docs/release/linux.md`](docs/release/linux.md)，macOS 见 [`docs/release/macos.md`](docs/release/macos.md)。

#### 构建 Windows 安装包

需要 Windows x64 宿主、Bun 1.3.x 与 Node 24；不支持从其他平台交叉构建。

```sh
bun install
bun run dist:win          # -> dist/Pace-<version>-win-x64.exe
# 或：bun run package:win # 额外执行 bun install --frozen-lockfile
```

GitHub 下载缓慢时，可指定 electron-builder 镜像：

```sh
node scripts/package-windows.mjs --skip-install --binaries-mirror=https://npmmirror.com/mirrors/electron-builder-binaries/ --electron-mirror=https://npmmirror.com/mirrors/electron/
```

脚本也会读取 `ELECTRON_BUILDER_BINARIES_MIRROR` 与 `ELECTRON_MIRROR`。

- 安装包**未签名**。首次运行可能触发 Windows SmartScreen 提示，选择“更多信息 → 仍要运行”。
- 一键按用户安装（没有安装目录选择页）；后续安装包会原地升级现有安装。
- 应用内更新会检查 `tiantangliwai/pace` 上的 Release；发布时需要同时上传 `latest.yml`、安装包及其 blockmap。

### 开始第一个 session

1. 首次启动时，Pace 会检查内置 Pi 运行时、数据目录和模型服务商登录状态，并显示数据的保存位置。如尚未登录，在 Settings → Providers 配置服务商；Windows 上请使用 API Key，因为浏览器 OAuth 当前被禁用。
2. 选择一个项目目录（Windows 支持盘符路径与 UNC 路径），新建 session。
3. 可选：打开 Settings → General 在英文与简体中文间切换，或选择外观主题；打开 Settings → Providers → Custom providers 添加自己的端点与模型。
4. 发送第一条消息，比如：*解释一下这个仓库的架构*。
5. 在 Live Chat 中阅读对话，在 Trajectory 中查看思维链和工具调用，在状态栏查看本轮的 token 用量与费用。

## 设计原则

- **上下文归 Pi 所有。** `~/.pi` 下的 Pi session 日志是唯一事实来源。Pace 从不组装提示词，也从不写入该日志；它持久化的只是 Pi 事件流的投影，存放在自己的目录里。
- **界面由事件日志驱动。** 每个 Pi 事件都会被标准化、编号并追加进 journal。实时时间线、历史回放与费用统计全部由此推导。
- **GUI 永不阻塞 agent。** 后端运行在独立的 Electron `utilityProcess` 中，每个根 session 都在自己的进程里运行 Pi，繁重的日志解析或 session 崩溃都无法冻结窗口。
- **为扩展而生。** 事件路由、Session Dock 和 gateway 能力模型的设计目标，就是让 Pi 扩展能贡献自己的面板与控件；对应的协议是下面路线图的第一项。

这些原则如何落地为代码，见 [`docs/architecture.md`](docs/architecture.md)。

## 扩展机制

Pace 原样复用 Pi 的 `Package → Extension / Skill / Prompt / Theme` 模型。侧边栏的 **Packages** 页可以安装、卸载和更新扩展包，启用或停用其中的单个资源，也可以把本地资源加入 Pi 的约定目录；本地 skill 目录可以通过目录选择器挑选。扩展包行会标记可用更新，资源详情会展示最近活跃 session 中的扩展错误。所有变更在下一个新建 session 时生效。

扩展暂时还无法贡献 GUI 面板。按优先级排列的路线图：

1. **Extension Surface 协议**：让 Pi 扩展注册自己的面板，由与内置视图相同的事件流驱动。
2. **多 agent 工作流可视化**：把多步骤、多 agent 的运行渲染成执行拓扑图，而不是交织在一起的日志。
3. **可插拔的运行时调优**：把提示词注入、权限管控和中断策略开放为扩展点，行为改动以扩展包的形式发布，无需修改客户端代码。

## 本地数据与恢复

| 数据 | 安装版 | `bun run dev` | 归属 |
| --- | --- | --- | --- |
| Pi session、认证、扩展 | `~/.pi/agent`（Windows：`%USERPROFILE%\.pi\agent`） | 共享 | session 真相归 Pi 所有；Pace 通过 SDK 管理用户资源配置并导入本地资源。 |
| session journal、projection、预检状态 | `~/.pace`（Windows：`%USERPROFILE%\.pace`） | `~/.pace-dev` | Pace。可用 `PACE_DATA_DIR` 覆盖（`PIGUI_DATA_DIR` 为已弃用别名）。 |
| 渲染层偏好（项目注册表、草稿、模型选择、语言、主题）、Chromium 用户配置 | Electron userData（Windows：`%APPDATA%\Pace`；macOS：`~/Library/Application Support/Pace`；Linux：`~/.config/Pace`） | userData `-dev` | Pace。 |

删除 Pace 的数据目录只会丢失界面历史与费用统计，绝不会触及 Pi session 数据；Pi 随时可以从自己的日志完整重建状态。

## 已知限制

- **Windows 上的浏览器 OAuth 暂时禁用。** 服务商与 MCP 的浏览器登录在 Windows 上会直接失败，直到实现安全的浏览器桥。请在 Settings → Providers 配置 API Key；需要 OAuth 的 MCP 服务暂时无法在 Pace 中登录。
- **Windows 安装包未签名。** 首次运行会遇到 SmartScreen 提示；打包目前只能在 Windows x64 宿主上执行。
- **Windows 应用内更新依赖本 fork 的 Release。** 只有 `tiantangliwai/pace` 发布了包含 `latest.yml`、安装包与 blockmap 的 Release，应用内更新才能找到；否则请手动运行新版安装包原地升级。
- **macOS 与 Linux 产物来自上游。** 想使用本 fork 的改动，需要本地构建这份源码。
- **扩展暂时还不能贡献 GUI 面板。** 见[扩展机制](#扩展机制)。

## 支持与安全

- **Bug 与功能请求**：在 [tiantangliwai/pace](https://github.com/tiantangliwai/pace/issues) 提交 Issue；如果问题在上游 Pace 也能复现，也可以提交到 [BubblePtr/pace](https://github.com/BubblePtr/pace/issues)。
- **安全漏洞**：请勿提交公开 Issue，按 [SECURITY.md](SECURITY.md) 的说明私下报告。仅支持最新版本。
- **版本说明**：[本 fork 的 Releases](https://github.com/tiantangliwai/pace/releases) 与 [`docs/release/`](docs/release/)。

## 参与贡献

从 [CONTRIBUTING.md](CONTRIBUTING.md) 开始：环境搭建、验证命令、分支规范和第一个练手 PR。在本 fork 中请克隆 `https://github.com/tiantangliwai/pace.git`，运行 `bun install` 与 `bun run dev`；日常开发只需运行受影响的测试（`bunx vitest run <paths…>`），提交 PR 前再跑完整门槛：`bun run typecheck`、`bun run lint`、`bun run test`、`bun run build`。

[`docs/architecture.md`](docs/architecture.md) 描绘了事件流水线以及各职责对应的代码位置；[`AGENTS.md`](AGENTS.md) 是完整规则集，人类贡献者与 coding agent 同样适用，其中也包含本 fork 的打包与推送边界（只有明确要求时才打包、推送，且只推送到本 fork）。参与本项目即表示你同意遵守[行为准则](CODE_OF_CONDUCT.md)。

## 许可证

Pace 以 [Apache License 2.0](LICENSE) 发布。本 fork 派生自 [BubblePtr/pace](https://github.com/BubblePtr/pace)，沿用同一许可证。Pace 的名称与图标不在该授权范围内。Pi 是独立项目，有自己的许可证。
