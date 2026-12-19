# ADR-0047：扩展 UI 的窄审批通道

- 状态：Accepted
- 日期：2026-12-19
- 来源：OpenCode 对标评估（`ctx.ui` 静默反转缺口）与 ADR-0046 已知缺口

## 背景

Pace 在 `bindExtensions` 时只传 `onError`，没有传 `uiContext`。SDK 因此使用 `noOpUIContext`，其中 `confirm()` 恒返回 `false`、`select()` 恒返回 `undefined`。这不是"对话框看不见"这么轻：权限拦截类扩展（如 Pi 官方 `permission-gate`，`on("tool_call")` + `ui.select`）要么把所有工具调用静默拒绝，要么在拿到 `undefined` 后静默放行——**权限语义被反转**。`ctx.ui.notify` 也被丢弃，MCP 登录要求 `ctx.hasUI` 而静默失败（ADR-0046 已列为已知缺口）。

历史上 `.scratch/mcp-extension-ui/HANDOFF.md` 明确否决"通用 `ctx.ui` 桥"，把 MCP 管理放进设置页、会话内 notify 暂缓（#416）。ADR-0018 在 Gateway 上为 extension UI request 预留了槽位但未定义协议。extension-surface PRD 仍是 draft + Gate。任何新方案都不能借机绕过这些决策——尤其不能上通用面板协议或完整 `ExtensionUIContext`。

## 决策

### 1. 只接对话框三方法，不做通用桥

给 `bindExtensions` 传一个**窄 uiContext**：只实现 `confirm` / `select` / `input` 三个对话框方法和 `notify` 通知方法，其余 TUI 专属方法（`custom` / `setWidget` / `editor` / theme / footer 等）保持 SDK 的 no-op 默认。host 用 `mode: "rpc"` 绑定，令 `ctx.hasUI === true`，从而让依赖 `hasUI` 的 MCP OAuth 流程可用。这是一个有意的封闭子集：它不实现 `ExtensionUIContext` 全量接口，不加载扩展 UI 代码，不碰 ADR-0018 预留的通用 extension UI 槽位——那条路留给 extension-surface PRD 的真实需求 Gate。

### 2. 三边往返复用现有三层 IPC，新增反向消息类型

对话框要阻塞等待用户回答，单向 event 通道不够。`session-process-protocol.ts` 在既有 `request` / `response` / `event` 之外并列新增两种消息：`ui_request`（子 → 父，携带 `ApprovalRequest`）与 `ui_response`（父 → 子进程，携带 `ApprovalResolution`），两端按 `type` 判别、忽略不认识的类型（沿用协议注释的既有约定）。子进程侧 `createChildApprovalBridge` 用 `id` 关联等待；父进程 driver 收到 `ui_request` 后 emit `approval_requested` Gateway driver event。

Gateway 新增 `resolve_approval` 命令；renderer 的全局 Approval Dialog 在 `approval_requested` 时把请求入队（一次显示一个），用户选"允许一次 / 拒绝"后经 `resolve_approval` 回传。`resolve_approval` 必须进入 `bypassQueue` 集合：它要解除的往往正是占着 session 串行链的 `send_prompt`，排在后面会死锁。决议的 `remember` 字段保留 `once` / `session` / `project` 类型供后续策略层使用，但本 ADR 不实现任何按 session/project 缓存与匹配：弹层因此只暴露"允许一次 / 拒绝"，不展示无法兑现的"记住本会话/本项目"按钮。

### 3. fail-closed，绝不静默放行

没有 host 通道（直连 driver / browser fixture）或等待超时时，`confirm` 返回 `false`、`select` / `input` 返回 `undefined`。权限决策缺失一律按拒绝处理。超时不是文档约定而是两处实际行为：renderer 的 `ApprovalStore` 按 `request.timeoutMs` 自动回传 fail-closed resolution 并清掉弹窗/推进队列；子进程 bridge 同时设置 backstop timer，避免 renderer/父进程失联时扩展永久挂起。两端共用 `failClosedApprovalResolution`（confirm → `confirmed:false`，select/input → `value:null`，均 `remember:"once"`），迟到的 `ui_response` 被忽略。审批决策的"记住规则"作用域（once / session / project）随 resolution 回传，供后续策略层消费；本 ADR 不实现策略存储与匹配，那属于后续只收紧的 deny 策略。

### 4. 位置遵守 FSD

审批事件/类型进 `packages/core`（跨 renderer ↔ backend seam）；外部 store 与 dialog 都在 `apps/desktop/src/shared/`（shared 内部依赖合法），不放 `features/`——`shared/ui` 不得 import `features`（ADR-0045 §1）。CONTEXT.md 新增 **Approval** 术语并同步 `dev/ui-intent/regions.ts`；dialog 同 PR 注册 `/design` 页与 `self-built-ui.md`。

## 后果

- `ctx.hasUI === true`，MCP 的 `/mcp` 状态、login/logout/reconnect 与启动问题汇报恢复可见；仍需真实浏览器 OAuth 连线验证。
- 权限拦截扩展的 `ui.confirm/select` 不再静默反转：无 UI 时一律拒绝，有 UI 时走审批弹层。
- 协议新增两种消息类型，但旧进程忽略未知类型，向后兼容；直连路径无审批通道，安全降级为拒绝。
- `resolve_approval` 加入 Gateway 命令白名单与 bypassQueue。
- 不实现：通用 extension UI 面板、策略存储/匹配、`editor`/`custom` 等 TUI 方法、审批决策进 journal（后续 P0 只收紧策略阶段处理）。
