# dsh-team 调研笔记

> 2027-01-02 · `Research` · 尚无可安装实现。先读[三款 DSH 竞品对比](14-architecture-comparison.md)与[扩展调研总览](10-team-reference-index.md)，再查分项证据。

## 方法

- 首轮 01–06 于 2026-12-26 核对本机 DSH `0.3.0-rc.5` 的文档、源码和实时服务，外部依据为官方规格、文档和仓库。
- 07–10 于 2027-01-02 核对论文原文、社区原帖、GitHub 仓库提交和许可，另复查本机 DSH `0.4.0-rc.2` 安装包的 Agent Teams 进程范围。社区报告仅作为故障和实验线索。
- 11–14 于 2027-01-02 固定三款竞品的提交，沿授权、执行、交付和恢复路径查阅实现与测试断言。相同交接场景用于分析设计，未实际运行。
- 每条笔记区分「已核对的事实」「推断/建议」「未验证」。研究结论不等于已批准规格；产品与架构决定见 [Wayfinder 地图](../../.scratch/dsh-team-research/map.md)。

## 索引

| # | 笔记 | 对应票 | 一句话结论 |
|---|---|---|---|
| 01 | [DSH 原生协作能力基线](01-dsh-native-collaboration-baseline.md) | [01](../../.scratch/dsh-team-research/issues/01-dsh-native-baseline.md) | 原生只有单 Host/单树/单 Session 协作；跨人跨机需外部权威服务 |
| 02 | [Agent 互操作协议](02-agent-interop-protocols.md) | [02](../../.scratch/dsh-team-research/issues/02-interop-protocols.md) | MCP/A2A/ACP/AG-UI 各守一层，都不是团队协作总线 |
| 03 | [多 Agent 协作与编排先例](03-agent-orchestration-prior-art.md) | [03](../../.scratch/dsh-team-research/issues/03-agent-orchestration-prior-art.md) | 借任务账本/交接/checkpoint/审批/隔离机制，不能直接当团队服务 |
| 04 | [人类团队与分布式协作先例](04-distributed-collaboration-prior-art.md) | [04](../../.scratch/dsh-team-research/issues/04-human-distributed-prior-art.md) | Git 是代码事实；CRDT 只适合草稿；至少一次 + 幂等 + fencing 租约 |
| 05 | [可行性综合与候选架构](05-feasibility-and-architecture.md) | 汇总 | **有条件可行**；推荐「本机 DSH 薄插件 + 显式团队协议 + Team Hub」 |
| 06 | [安全与治理](06-security-and-governance.md) | [09](../../.scratch/dsh-team-research/issues/09-security-and-governance.md) | 跨 Agent 内容一律不可信；本机授权不外包；v0 六道安全门与残余风险 |
| 07 | [23 篇论文](07-team-papers.md) | [10](../../.scratch/dsh-team-research/issues/10-evidence-review.md) | 同时考察联合验收、人工工作、调度顺序、隐私与恢复 |
| 08 | [18 条社区讨论](08-team-community.md) | 10 | 从冲突、重复派单和丢失回执提取可复现的问题 |
| 09 | [24 个高星开源项目和 7 个对照](09-team-projects.md) | 10 | 对照任务归属、按提交验收及本机权限，区分许可与版本 |
| 10 | [扩展调研总览](10-team-reference-index.md) | 10 | 用现有 Git 平台作对照，验证独立 Hub 的接管价值 |
| 11 | [dsh-team-hub 源码](11-dsh-team-hub-source.md) | [11](../../.scratch/dsh-team-research/issues/11-competitor-architecture.md) | 列表、响应和流都复核可见范围，执行环境仍共享 |
| 12 | [GatherThread 源码](12-gatherthread-source.md) | 11 | 分开管理执行授权、退出确认和 Git 交付 |
| 13 | [Relay 源码](13-relay-source.md) | 11 | 交接以指定成员接受为准。另行部署的 Runner 可自动修复和复核 |
| 14 | [架构比较与差异化](14-architecture-comparison.md) | 11 | 先验证接收人独立复测、识别过期证据与断线换人 |

## 尚未验证（研究阶段限制）

- 没有构建、安装或运行 `dsh-team` 插件；所有 Hub、协议、状态机与 UI 都是候选设计。
- 没有做故障注入、渗透测试、真实多机/多用户演练或成本测量；相关验收均为待执行清单。
- 首轮未验证 DSH LiveShare 所需的中继服务。它与笔记 13 的 `dsh-relay/relay` 是两个项目。未实测 DSH MCP client 与 MCP `2026-07-28`/Tasks 扩展的兼容性。
- 未验证目标团队是否有可用的 Git 必需评审/检查/合并队列；若没有，代码门禁需另设计。

