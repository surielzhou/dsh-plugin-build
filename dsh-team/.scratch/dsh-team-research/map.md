# 地图：dsh-team 团队开发插件可行性调研

> 状态：研究轮完成（2026-12-26）；9 张票中 5 张 research 已 resolved，05–08 待用户决定；不进入实现。

## Destination

回答「能否基于 DSH 做团队开发插件，让多人使用 DSH 开发推进任务，并让插件间有明确的通信机制」：以本机运行版 DSH 0.3.0-rc.5 的能力为事实基础，对照外部互操作协议、多 Agent 协作系统与人类团队协作先例，产出候选拓扑、通信契约边界、风险清单与最小验证实验；把开发前必须由用户拍板的问题留成票。本 map 不产出可安装插件。

## Notes

- 目标目录：`dsh-team/`（仓库根，独立插件项目）；研究笔记在 `dsh-team/docs/research/`。
- 运行版事实以本机 Desktop profile 的 DSH `0.3.0-rc.5` 为准：随安装版 docs、源码与 `cordis_inspect`。不修改用户 profile。
- 调研日期：2026-12-26；外部资料均以当时可访问的一手页面为准，固定版本/访问日期，避免把二手总结当事实。
- 五条研究线并行：DSH 原生协作基线、Agent 互操作协议、多 Agent 编排先例、人类团队与分布式协作先例、跨 Agent 安全与治理；由 lead 汇总综合判断。
- 综合判断已落在 [可行性综合：从「多 Agent」到「多人团队」还缺什么](../../docs/research/05-feasibility-and-architecture.md)：有条件可行；推荐「本机 DSH 薄插件 + 显式团队协议 + 外部 Team Hub」，但主拓扑仍待票 05 由用户确认。
- 硬约束：遵守工作区 [AGENTS.md](../../../AGENTS.md)（session log 是唯一事实来源、不新增 Session 事件类型、敏感信息不入库、写操作需确认）。这些约束只用于评估候选架构，尚未进入实现。

## Decisions so far

- [DSH 原生协作基线（01）](issues/01-dsh-native-baseline.md)：0.3.0-rc.5 原生只有单 Host/单 subagent 树或单 Session 分享；Remote 配对是 owner 权限，LiveShare 未启用且 Relay 不随包交付；跨人跨机的团队事实需要外部权威服务。→ [笔记](../../docs/research/01-dsh-native-collaboration-baseline.md)
- [Agent 互操作协议（02）](issues/02-interop-protocols.md)：MCP 2026-07-28、A2A v1.0、ACP v1（v2 Preview）、AG-UI 1.0 各解决一层，均不是团队协作总线；Team API 掌握状态机，协议只做适配/呈现。→ [笔记](../../docs/research/02-agent-interop-protocols.md)
- [多 Agent 协作先例（03）](issues/03-agent-orchestration-prior-art.md)：Claude Code Agent Teams、OpenAI Agents SDK、Microsoft Agent Framework、LangGraph、CrewAI 都以单应用/单次 run 编排为单位，缺团队身份与租户；借任务账本、显式交接、checkpoint、审批门禁、工作区隔离、预算。→ [笔记](../../docs/research/03-agent-orchestration-prior-art.md)
- [人类与分布式协作先例（04）](issues/04-human-distributed-prior-art.md)：Git 是代码事实与外部合并门禁；CRDT 只做共享草稿；至少一次投递 + 幂等 + fencing 租约 + 持久计时/审批等待；团队即租户。→ [笔记](../../docs/research/04-distributed-collaboration-prior-art.md)
- [跨 Agent 安全与治理（09）](issues/09-security-and-governance.md)：跨 Agent 内容一律不可信；Hub 只请求本机动作，不能授予/代答本机权限；单写 + fencing + 预算/回路控制 + 数据最小化；记录残余风险。→ [笔记](../../docs/research/06-security-and-governance.md)

> 以上为研究结论，不等于产品/架构决定。非 research 票仍 open。

## Not yet specified

- **票 05（主拓扑与信任边界）**：建议以 B「本机 DSH 薄插件 + Team Hub」起步；A 只可用于高度互信的单 Host 演示，C 只适合已有 GitHub/GitLab 流程的异步联动。
- **票 06（v0 场景与验收）**：建议先做「两人、两机、同一仓库」的创建→认领→进展/消息→交付引用→人工验收→Git 合并→结单；非目标包括通用工作流平台、自动合并、多团队/跨组织联邦。
- **票 07（事实源与通信协议）**：建议团队事实归 Hub、代码归 Git、执行归本机 Session；命令幂等 + 事件游标 + 租约/fencing；传输在 HTTP 命令 + SSE/WebSocket 事件流之间选择；插件参与契约首版保持小而稳定。
- **票 08（最小验证实验）**：验证 H1 多实例闭环、H2 幂等/租约接管、H3 注入与本机授权、H4 离线恢复、H5 成本/回路、H6 DSH 扩展贴合度（详见综合报告 §5.2）。
- 仍需决定：单团队 v0 的唤醒默认策略（人工启动 vs 显式订阅自动唤醒）、审批人范围、Hub 部署形态、数据保留期与预算默认值。

## Out of scope

- 本 map 不实现或安装 `dsh-team` bundle，不改 DSH profile，不启动常驻服务。
- 不选定商业供应商，不写部署脚本或生产迁移方案。
- 不重做已有 `dsh-chrome` 或其它插件的功能。
