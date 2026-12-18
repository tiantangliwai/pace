# Extension Surface protocol (扩展面板协议)

Status: draft — 需真实需求门槛（见 §Gate）后才转 ready-for-agent
Feature: extension-surface-protocol
Created: 2026-12-19

> **Decision:** 实现 README「Extensibility」路线图第 1 条 —— 让 Pi 扩展注册自己的 Session Dock 面板，由与内置视图同一条事件流供数。协议落在 [ADR-0018](../../docs/adr/0018-runtime-gateway-api-and-pi-drivers.md) 预留的 extension UI 槽位上；不绑定 chord（[ADR-0042](../../docs/adr/0042-pace-as-chord-presentation-host.md) 已废弃），不做通用 `ctx.ui` 桥（[mcp-extension-ui](../mcp-extension-ui/HANDOFF.md) 已否决）。
> **Vocabulary:** CONTEXT.md **Session**, **Session Dock**, **Surface**, **Extension**, **Package**, **Event**。Architecture: `docs/architecture.md` 事件管道 + ADR-0018 / 0028 / 0032 / 0040。
> **Prerequisite:** 至少有一个真实、具体的扩展用例驱动（§Gate）。没有它，本 PRD 不进入实现。

## Gate — 真实需求门槛

「扩展贡献 GUI 面板」在本仓库被调研、提案、又撤回过三次（§History）。在投入实现前，必须同时满足：

1. 指出一个**真实存在的 Pi 扩展**（或用户自有扩展），它今天在 Pace 里因为「看不到扩展自己的状态/控件」而有具体、可复现的痛点；
2. 该痛点**不能**用现有手段解决：Packages 页的资源详情、设置页（如 mcp-settings）、聊天流里的 tool call/result、或扩展自己写的通知；
3. 该扩展愿意按本协议做一个最小适配（声明 manifest + 发 DTO），即「有人写第一块面板」。

三条任一不满足 → 保持 draft，不排期。这是 ADR-0042 废弃后仓库的明确立场（"等有真实扩展需求时重新决策"），不是拖延。

## Problem

Pace 复用 Pi 的 `Package → Extension / Skill / Prompt / Theme` 模型，Packages 页能装、删、更新、开关资源、看扩展错误（README:68-70）。但扩展只能在聊天流里留下工具调用与文本，**无法在 Session Dock 里拥有自己的面板**。README 把这件事列为路线图第一优先（README:72-76）：

> "Extensions cannot contribute GUI panels yet. … 1. **Extension Surface protocol**: let a Pi extension register its own panel, fed by the same event stream as the built-in views."

缺口有两处，二者不是一回事，不要混为一谈：

- **Surface 注册缺位**：`surface-registry.ts:12-37` 的 `SessionSurfaceId` 是写死的 `"changes" | "files" | "terminal" | "browser"`；ADR-0032:31-35 规划过 `provider` 字段（标记面板来源 `builtin` 或 extension id），但 `SessionSurfaceMeta` 至今没有它。扩展无处声明自己的面板，renderer 的 `AgentRuntimeEvent.surface` 也无人消费（架构文档描述的 surface 路由未落到渲染层）。
- **SDK UI request 缺位**（**本 PRD 不处理**）：Pi 扩展的 `ctx.ui.*`（notify/select/confirm/input）、RPC 模式的 `extension_ui_request` / `extension_ui_response`，在 Pace 里因未传 `uiContext` 而静默丢失。这条「通用 ctx.ui 桥」已在 2026-10-01 被明确否决，MCP 状态/登录改走设置页（[mcp-settings](../mcp-settings/PRD.md)），会话内 notify 暂缓（#416）。

本 PRD 只解决第一处：一个**声明式、数据驱动**的扩展面板协议。第二处维持现状。

## History — 为什么是现在这个形状

第三次尝试，前两次的结论必须继承，否则会重走一遍：

| 时间 | 尝试 | 结论 |
| --- | --- | --- |
| 2026-09-12 | 宿主向扩展暴露能力（`globalThis` Symbol 注册表，`extension-host-contract/HANDOFF.md`） | 针对「起后台子会话」而非面板；子代理契约最终由 [subagent-contract](../subagent-contract/PRD.md) 以观测方式解决，不启宿主 runner |
| 2026-09-20~22 | chord presentation host：三轮 spike 全绿、ADR-0042 提案 | **2026-10-19 废弃**：Pi 1.2.0 移除 chord 依赖，chord 仍是实验 API，绑定成本过高；spike 代码从未进主线 |
| 2026-10-01 | 通用 `ctx.ui` 桥（RPC 语义 uiContext） | **否决**：MCP 管理改走设置页；不为通用对话框桥买单（mcp-extension-ui HANDOFF） |

教训：不绑定实验运行时（chord）、不构建通用能力强加给所有扩展（ctx.ui）、先证明真实需求再设计协议。下面方案据此把范围压到最小：扩展只声明**它要展示什么数据**，由 Pace 用内置渲染器画；扩展 UI 代码不进 Pace 进程。

## Non-goals

- 不做 chord / presentation host / facet / replicated state；不 import `@earendil-works/chord`（ADR-0042 已废弃）。
- 不做通用 `ctx.ui` 桥：`notify` / `select` / `confirm` / `input` / `custom` / `extension_ui_request|response` 全部不碰（mcp-extension-ui 已否决，#416）。
- 不加载或执行扩展的 UI 代码（React 组件 / esbuild 产物 / iframe）。MVP 只接受结构化 DTO，用 Pace 内置渲染器呈现；真实组件加载是后续 ADR 的主题。
- 不做 MCP 面板：MCP 状态/登录属于设置页（mcp-settings）。
- 不做「扩展宿主能力契约」（起子会话 / SDK 路径 / Symbol 注册表）——属 extension-host-contract 范畴。
- 不改变 CONTEXT.md 中 **Surface** 的内置四件套定义，也不把扩展面板提升为侧边栏根 Session。
- 不做扩展面板的持久化 Journal / replay（见 §Open questions 4）。

## Architecture

契约类型在 `packages/core`（与 `AgentRuntimeEvent` 同一 seam）：shim / 扩展适配层产生，Gateway 传输，renderer 只消费。扩展面板与内置 Surface 共用一条事件流，但**不复用** `AgentRuntimeEvent`（那是 Pi 事件的产品投影）；它是一类新的、扩展-owned 的事件。

数据链路（每根 Session 独立进程，ADR-0040）：

```text
Pi 扩展(session 子进程)
  ├─ registerSurface(manifest)          → 声明 id / title / provider=extension id
  └─ publishSurfaceData(id, dto)        → 结构化数据(Json)
        │  session-process-protocol.ts  ← 在联合类型加 surface_register / surface_data
        ▼
pi-sdk-driver → normalizer → 新事件变体 surface
        │  Gateway(runtime-gateway.ts) 盖 seq，扇出
        ▼
IPC envelope → runtime-gateway-client.ts
        ▼
renderer: surface-registry 动态注册 → SessionDock 挂载 → 内置渲染器按 schema 画 DTO
```

与现有管道的差异仅在三处：session 进程通道加两类消息、normalizer 多一种事件变体、surface-registry 从静态表变为「内置 + 动态」。Gateway 的 seq/journal/projection 机制原样复用，`~/.pi` 真相源与「Pace 只存投影」的边界不变。

## Contract

```ts
/** 一个扩展面板的静态声明。provider 即扩展 id，落 ADR-0032 规划的字段。 */
type ExtensionSurfaceManifest = {
  id: string;                    // 全 Session 内唯一；建议 `${extensionId}.${name}`
  provider: string;              // 扩展 id（非 "builtin"）
  title: string;
  hint?: string;                 // rail tooltip，单行
  icon?: string;                 // 内置图标名；缺省用通用扩展图标，避免扩展提供可执行代码
  flushContent?: boolean;        // 对齐 SessionSurfaceMeta 的 edge-to-edge 语义
};

/** 面板要展示的数据。Json-only：跨进程、可持久化、无函数、无 React 节点。 */
type ExtensionSurfaceData = {
  surfaceId: string;
  /** 由 manifest 声明的 schema 决定渲染器；MVP 仅内置 schema 集合。 */
  view: ExtensionSurfaceView;
  revision: number;              // 单调增，用于丢弃乱序/重复推送
};

type ExtensionSurfaceView =
  | { kind: "list";    items: { label: string; detail?: string; status?: string }[] }
  | { kind: "table";   columns: string[]; rows: (string | number)[][] }
  | { kind: "keyvalue"; entries: { label: string; value: string }[] }
  | { kind: "text";    content: string };
```

**为什么是封闭的 `view` 联合而不是任意 JSON：** 安全边界清晰（无代码执行），renderer 渲染器数量可控，也符合 ADR-0042 失败教训（不追求无限表现力）。新增 view kind 是一次明确的 PR + Design 页登记（见设计纪律）。

**事件变体**（加入 core 的 envelope union）：

```ts
| { type: "extension_surface_register"; manifest: ExtensionSurfaceManifest }
| { type: "extension_surface_data";    data: ExtensionSurfaceData }
```

注册先于数据；同一 `surfaceId` 重复注册以最后一次为准；`revision` 小的 data 丢弃。

**生命周期**：manifest 随 Session 注册，随该 Session 关闭/切换而卸载（与内置 Dock Surface 的 session-scoped 语义一致，ADR-0028）。不跨 Session 存活，不进全局注册表。

## UI consumers

**Slice 1（验证切片，门槛满足后）**：Session Dock 的 rail 在内置四件套之后追加「扩展面板」项——来自当前 Session 注册过的 `ExtensionSurfaceManifest`。点开后 `session-surface-content.tsx:36-90` 按 `view.kind` 分派到内置渲染器（`shared/ui/` 下新增只读原语，按设计纪律上 Design 页）。tooltip 用 `hint`，无数据时显示空态。

**Deferred**：面板在 Dock 中的显示顺序/固定、扩展面板的操作控件（按钮/输入框回写）、多实例、任意 React 组件、跨 Session 持久化。

## Design discipline

- 渲染原语（list/table/keyvalue/text 的只读展示）属领域无关，放 `apps/desktop/src/shared/ui/`，并在同 PR 登记到 `/design` 页（AGENTS.md 设计纪律）。
- token 走 `styles.css` 语义桥或 Astryx 一级 token，不硬编码颜色/间距。
- 先用 `bunx astryx build` 确认没有现成组件再手写。

## Slices

每个切片一个 PR；本 PRD 落地后再按 `docs/agents/issue-tracker.md` 开 GitHub Issue 并在下表填 `#N`（本轮未开任何远端 issue）。

| # | 类型 | 内容 |
| --- | --- | --- |
| 0 | chore | 满足 §Gate：记录驱动用例 + 点名真实扩展；不满足则本 PRD 保持 draft。 |
| 1 | feat(core) | `packages/core` 新增 `ExtensionSurfaceManifest` / `ExtensionSurfaceData` / `ExtensionSurfaceView` 与两种事件变体，导出；契约测试。 |
| 2 | feat(backend) | `session-process-protocol.ts` 联合类型加 `surface_register` / `surface_data`（按 ADR-0042 B0 教训统一 `type` 判别，不靠形状推断）；driver/server 按 type 分发；normalizer 落事件；Gateway 扇出。 |
| 3 | feat(adapter) | 扩展侧最小 shim：`registerSurface` / `publishSurfaceData`（Json-only 校验 + revision 去重），供第一个真实扩展适配；不在 SDK 内做通用 `ctx.ui`。 |
| 4 | feat(desktop) | `surface-registry` 支持动态注册扩展面板（带 provider）；`session-surface-content` 按 `view.kind` 分派；`shared/ui` 新增只读渲染原语 + Design 页登记。 |
| 5 | test/docs | 端到端：一个 fixture 扩展注册面板并推数据，验证随 Session 切换装卸、乱序 revision 丢弃；更新 `docs/architecture.md` 与 CONTEXT.md 相关词汇；README 路线图第 1 条标记已实现。 |

## Acceptance criteria

- 一个真实扩展注册面板后，其 Session 的 Dock 出现该项；关闭该 Session 后消失，不影响其他 Session。
- 面板数据以 `view` 联合渲染，扩展不提供任何可执行 UI 代码；线上数据全部 `isJsonValue()`。
- `surface_register` 先于 `surface_data` 到达；较小 `revision` 的数据被丢弃；同一 id 重复注册不产生重复 rail 项。
- 默认 `bun run typecheck` / `bun run lint` / 受影响测试全绿；不跑全量、不打安装包（本地 fork 约定）。
- 现有四件套面板行为零回归。

## Open questions

1. **驱动用例是谁**（§Gate）：没有真实扩展之前，切片 1-5 不排期。这是 ADR-0042 废弃后的硬约束。
2. **数据通道归属**：走 ADR-0018 Gateway 事件槽位（本 PRD 方案），还是 future 的独立 surface service？前者现在就能做且不绑定实验 API，倾向前者；ADR-0042 B0 的「统一 type 判别」教训必须吸收到 `session-process-protocol.ts`。
3. **渲染表现力边界**：`view` 联合够不够？若真实扩展需要按钮回写（不是纯展示），是扩 `view` 还是另开「surface action」命令？先按纯展示，遇到真实需求再扩。
4. **是否入 Journal / replay**：面板数据要不要写进 `~/.pace` 投影、replay 时重现？倾向 MVP 不持久化（当前值即可），除非驱动用例明确要求历史。需与 ADR-0021 双轨持久化对齐后再定。
5. **信任与安全**：provider 是扩展 id，面板数据来自项目目录里的扩展代码。MVP 只读 DTO、无代码执行，风险可控；但仍需明确「伪装 provider」「超大 DTO」的处理（限流/尺寸上限）。
6. **图标来源**：`icon` 用内置图标名而非扩展提供组件，是否够用？若不够，评估一个受控的图标集合。
7. **与 surface 字段的关系**：`AgentRuntimeEvent.surface` 当前无人消费；扩展面板是否复用该字段做路由，还是完全独立（本 PRD 独立）？避免为对齐而无谓改动。

## 关联

- [ADR-0018](../../docs/adr/0018-runtime-gateway-api-and-pi-drivers.md) — Gateway / Driver 分层，extension UI 槽位（本 PRD 落点）
- [ADR-0028](../../docs/adr/0028-session-inspector-rail-surface-host.md) — Session Dock rail + 多实例/flush 语义
- [ADR-0032](../../docs/adr/0032-session-dock-and-trajectory-vocabulary.md) — Surface 词汇与规划的 provider 字段
- [ADR-0040](../../docs/adr/0040-root-session-process-isolation.md) — 每根 Session 独立进程
- [ADR-0042](../../docs/adr/0042-pace-as-chord-presentation-host.md)（已废弃）— chord 路线，勿重走
- [mcp-extension-ui/HANDOFF.md](../mcp-extension-ui/HANDOFF.md) — ctx.ui 桥否决记录
- [extension-host-contract/HANDOFF.md](../extension-host-contract/HANDOFF.md) — 宿主能力契约（不同问题）
- [mcp-settings/PRD.md](../mcp-settings/PRD.md) — MCP 管理的既定落点
- [subagent-contract/PRD.md](../subagent-contract/PRD.md) — 同类「领域无关投影协议」的写法范例
