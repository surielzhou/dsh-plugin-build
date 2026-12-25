# dsh-team 调研笔记

> 2026-12-26。阶段 `Research`；没有可安装实现。

## 方法

- 先核对本机运行版 DSH `0.3.0-rc.5`（随安装版 docs、包 README/源码、live `cordis_inspect`），再查外部一手资料。
- 外部资料只使用官方规格、官方文档/仓库；链接标注访问日期 2026-12-26。二手资料不作为核心事实。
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

## 尚未验证（研究阶段限制）

- 没有构建、安装或运行 `dsh-team` 插件；所有 Hub、协议、状态机与 UI 都是候选设计。
- 没有做故障注入、渗透测试、真实多机/多用户演练或成本测量；相关验收均为待执行清单。
- 本机未随包交付 LiveShare Relay，未验证真实 Relay 行为；未实测 DSH MCP client 与 MCP `2026-07-28`/Tasks 扩展的兼容性。
- 未验证目标团队是否有可用的 Git 必需评审/检查/合并队列；若没有，代码门禁需另设计。

