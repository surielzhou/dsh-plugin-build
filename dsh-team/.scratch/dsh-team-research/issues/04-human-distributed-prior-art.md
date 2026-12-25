# 人类团队与分布式协作先例

Type: research
Status: resolved
Blocked by:

## Question

从人类开发协作与分布式系统的一手资料提炼可复用模式，至少覆盖：

- Git 托管平台（PR/审查、代码所有、合并队列）如何把「代码事实」与「任务状态」分开；
- CRDT/多人编辑（Yjs、Automerge）与基于事件日志的协作，何时适合共享计划/文档、何时不适合代码；
- 持久执行/消息系统（如 Temporal、NATS JetStream）的投递、重试、幂等、租约/所有权与失败恢复先例；
- 实时多人开发工具（如 Live Share / Zed 等，能取得一手资料者）的边界与安全教训。

产出：`dsh-team/docs/research/04-distributed-collaboration-prior-art.md`，给出每条模式对 DSH 团队插件的适用条件与反例。

## Answer

人类团队协作的四条硬约束：① 代码事实在 Git 提交/引用，PR 评审、必需检查与合并队列是外部门禁，任务 `done` 不能反推代码已合并；② CRDT 只保证共享草稿收敛（Automerge 同属性并发写会选确定赢家并保留 conflicts，Yjs 不能在 YDoc 内执行权限），不能替代任务归属/审批或代码合并；③ NATS JetStream 是至少一次投递且去重窗口有限，Temporal 的「observed as completed exactly once」不保证副作用只发生一次，因此要 Hub 单写者 + 业务幂等键 + 带 fencing token 的租约 + 持久 dueAt/审批等待；④ 团队即租户，身份/角色/审批权/审计需显式建模（批准权应独立于写权限）。详见 [人类团队与分布式协作先例](../../../docs/research/04-distributed-collaboration-prior-art.md)。
