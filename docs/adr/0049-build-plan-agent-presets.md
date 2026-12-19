# ADR-0049：Build / Plan Agent 预设

- 状态：Accepted
- 日期：2026-12-19
- 来源：OpenCode 对标评估（Plan/Build 预设 P1）
- 依赖：ADR-0048（只收紧 Guard）

## 背景

OpenCode 提供 build / plan 两种 agent，各自有权限与工具集。评估认为 Pace 可组合出等价能力但缺预设切换。需要在 Session Draft composer 上一键切换，且不引入通用配置 DSL。

## 决策

1. `packages/core/agent-preset.ts` 定义 `AgentPreset = "build" | "plan"` 与固定配置。`build` 是 identity（不排除任何工具）；`plan` 排除 `edit`/`write`/`bash`/`powershell`。
2. Plan 的只读行为来自工具集本身：模型没有编辑/写/shell 工具时，自然只会读代码并给出计划，而不是执行——这与 OpenCode plan agent 的机制相同。不做单独的提示词注入（SDK 的 `before_agent_start` 注入需要 per-session inline extension，与现有全局 builtin 加载模型冲突，不值得为等价行为引入）。
3. 预设在会话创建期生效：`SessionDraftSubmitEvent.preset` → `createSessionFromDraft` → `StartRuntimeInput.preset` → `create_session` → `CreateRuntimeSessionInput.preset` → runtime factory 的 `sessionOptions.excludeTools`。预设排除与宿主自身的 excludeTools **合并**（并集），只收紧不放宽。非法 preset 在 Gateway 边界被丢弃。
4. composer 上用 `AgentPresetPicker`（Astryx Selector，复用 CheckoutStrategyPicker 模式）切换，默认 build。放在 Composer Location row 旁。

## 后果

- 用户可以一键进入只读 Plan 模式，无需配置权限规则。
- 预设只在创建时生效；运行中的 Session 切换 preset 不在范围（需 SDK 的 setActiveTools，adapter 未暴露）。
- 与 Guard 扩展叠加：Plan 模式下写工具已被排除，Guard 的危险命令拦截也不会触发（无 shell 工具）。
