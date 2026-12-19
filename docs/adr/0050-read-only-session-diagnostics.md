# ADR-0050：只读 Session 诊断展示层

- 状态：Accepted
- 日期：2026-12-19
- 来源：OpenCode 对标评估（LSP / formatter 诊断回路 P2）
- 依赖：ADR-0028（Surface）、ADR-0045（FSD 分层）

## 背景

OpenCode 把诊断结果纳入 agent 回路。Pace 已经有 Changes 与 Files 两个只读 Surface，但没有任何本地检查结果可看。直接接 LSP / formatter 并注入模型会扩大范围，也会把长输出塞进上下文。

## 决策

1. `run_session_diagnostics` 是用户显式触发的只读 RPC。后端在 Session 的 execution checkout 里只跑两个固定 script：`typecheck` 与 `lint`；不接受渲染层传来的命令字符串。
2. 包管理器由现有 `resolvePackageManagerCommand` 决定（npm / pnpm / bun），命令带 `CI=1`、`NO_COLOR=1`，超时 120s，输出有上限。进程无法启动或超时会作为 check 的一条 error 返回，不会让整个请求失败。
3. 后端把 TypeScript 与 ESLint 的两种常见文本格式解析成统一的 `SessionDiagnostic`：source、severity、checkout 相对路径、行列、消息、rule/code。解析不识别的行被忽略；重复诊断去重。
4. 结果只展示在 Changes 与 Files 的同一份诊断列表里：Changes 在条带旁显示错误/警告计数，Files 的行可点击并跳到对应文件和行。**诊断不进入 Session projection，不注入模型，不触发自动修复。**
5. 前端状态放 `entities/session/use-session-diagnostics.ts`，按用户动作执行并在切换 Session 时作废在途结果；`SessionDiagnosticsList` 放 entities 层，供两个 widget 复用。

## 后果

- 用户可以按需验证 agent 的改动，不增加后台常驻检查进程，也不污染上下文。
- 只能看到 script 的退出输出，没有 LSP 的语义跳转；真正的诊断回路需要后续另立 ADR。
- 检查读取的是 execution checkout，agent 正在写文件时结果可能不稳定；按钮在运行期间禁用，用户可稍后重跑。
