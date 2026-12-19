# ADR-0051：只读子代理拓扑与成本汇总

- 状态：Accepted
- 日期：2026-12-19
- 来源：OpenCode 对标评估（Multi-agent workflow visualization P1）
- 依赖：ADR-0040（Session 独立进程 / Pace 不 spawn 子代理）

## 背景

Pace 已经从事件流里读取 `SubagentRecord`，并在 Trajectory Inspector 中为单个 `Agent` 步骤提供子会话入口。但父会话下所有子代理的状态、能力的总体视图没有落点，成本也无法汇总。

## 决策

1. `SubagentTopology` 放在 `widgets/subagent-dock/`，消费现有的 owner-keyed `SubagentLookup`，不新增后端命令，不改变 Pace“只观察、不 spawn”的边界。
2. 同一 `childSessionId` 可能因 `sourceAgentId` 别名在 lookup 中占多个 key。绘制与求和前按 `childSessionId` 去重并保留 `updatedAt` 最新的记录，再按父 Session 过滤。
3. 视图展示父节点、每个子代理的状态/拥有工具调用、capabilities、token 与成本，并给出父级 `count / active / costUsd / totalTokens` 汇总。活动状态排在终态之前。
4. 入口是 Trajectory Inspector 的空态：未选中步骤时显示拓扑；选中步骤时仍走原 Inspector，不挤占单步详情。

## 后果

- 用户能在不改 agent 行为的前提下看到子代理拓扑和成本，不需要把子代理提升为根 Session。
- 拓扑是不可交互的只读视图；send/stop 仍只在选中对应 `Agent` 步骤时由 Inspector 提供。
- 若未来有嵌套多层的子代理，当前数据模型只描述“父 Session → 子代理”一层，需要新 ADR 扩展。
