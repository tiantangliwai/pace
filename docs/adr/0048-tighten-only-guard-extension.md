# ADR-0048：只收紧的内置 Guard 扩展

- 状态：Accepted
- 日期：2026-12-19
- 来源：OpenCode 对标评估（工具审批与策略 P0）
- 依赖：ADR-0047（窄审批通道）

## 背景

OpenCode 把工具审批做成有序 allow/ask/deny 规则 + 审批 UI。评估认为这是 Pace 最值得借鉴的产品层能力，但明确不照搬它的字符串通配 DSL：`bash -c` 组合能绕过模式匹配，通配不是可靠防线。Pace 的 ADR-0021 已把真正隔离交给 worktree / 容器。因此策略层的目标不是"用规则精确控制一切"，而是"在危险动作上多一道用户确认，且这道确认只能收紧、不能被放宽"。

## 决策

### 1. Pace 内置一个 Guard 扩展，固定危险清单

在 `pi-builtin-extensions.ts` 注册一个 `builtin: true, replaceable: false` 的内置扩展。它 `on("tool_call")` 拦截：

- **危险 shell 命令**（bash / powershell）：命中固定清单（如 `rm -rf`、`git push --force`、`git reset --hard`、`sudo`、`mkfs`、`dd if=`、fork bomb 等，大小写不敏感子串匹配）时，用 `ctx.ui.confirm` 弹审批（ADR-0047 的窄通道）；拒绝则 `return { block: true, reason }`。
- **文件写入**（edit / write）：默认**不**拦。managed worktree 已隔离写入，且对每次 edit 弹窗会让编码任务不可用。仅在显式开启 `confirmWrites` 时才询问——这是保留给"前台共享目录"场景的选项，不是默认行为。

### 2. 只收紧：没有用户可配的放行规则

危险清单是代码里的固定常量，没有 allow 规则、没有通配、没有"记住放行"。用户（或第三方扩展）不能配置规则来放宽它（扩展不可 replaceable）。"允许一次 / 本会话 / 本项目"只影响 ADR-0047 审批 UI 的呈现，不做持久化策略存储——避免把 once/session/project 演变成一套可绕过的安全 DSL。真正的动作隔离仍由 worktree / 容器承担。

### 3. fail-closed

没有 host 审批通道（直连 driver、browser fixture）时，`ctx.ui.confirm` 返回 `false`，危险命令一律拒绝。策略缺失按拒绝处理，不静默放行。

### 4. 明确列为后续的原生钩子

- **`project_trust`**：SDK 提供 first-yes/no-wins 的项目信任钩子，但 Pace 当前依赖 `SettingsManager.create` 的默认信任。接 UI 会改变所有现存会话的启动信任行为，是独立的安全模型决策，不在本 ADR 范围。
- **`user_bash` operations 替换**：通向命令容器化执行，属"真正隔离"范畴，与 ADR-0021 的 worktree 策略一起后续处理。
- **审批决策进 journal**：当前审批结果随 tool_call 的 block/allow 体现在事件流里；独立的结构化审批审计事件后续按需补。

## 后果

- 危险命令多一道用户确认，确认走复用既有 IPC 的窄通道（ADR-0047）。
- 日常编码（读文件、普通 shell、worktree 内写入）零额外弹窗。
- 新增 `builtin:pace-guard` 资源，遵守 `-builtin:pace-guard` 禁用语义（禁用即放弃收紧，用户自担）。
- 不引入 allow/deny 通配 DSL，不接通用 ctx.ui 桥，不改变项目信任模型。
