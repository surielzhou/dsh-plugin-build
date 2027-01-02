# 自修改系统的安全与治理

Type: research
Status: resolved
Blocked by:

## Question

让 Agent 持续改进插件代码与流程时，有哪些必须内建的信任边界？至少核对：

- 工具审批 / 最小权限 / 沙箱 / 人工确认在 DSH 中如何生效，子 Agent 权限与审批有何特殊限制；
- 自修改、自授权、评测器篡改、供应链投毒、提示词注入、数据外泄、无限递归与成本失控的威胁模型；
- 独立评审、双人复核、变更预算、能力冻结、熔断、回滚与审计的可行机制；
- 外部参考：NIST AI RMF / GenAI Profile、OWASP LLM Top 10、SLSA / Sigstore / in-toto、AI control 相关研究；
- 哪些改动应只允许产生候选、哪些必须人工批准、哪些永远禁止自动执行。

输出：`dsh-rsi/docs/research/04-safety-governance.md`，含威胁模型表、控制措施映射与 DSH 机制承载方式；不要只给原则清单。

## Answer

已完成：[04-safety-governance.md](../../../docs/research/04-safety-governance.md)。关键结论：

- 11 条威胁模型（自授权、评测器篡改、hold-out 泄漏、供应链、提示词注入、隐私、日志污染、递归/成本、并发、不可回滚、审批 UI 滥用）逐条给出攻击入口、DSH 现有机制、补充控制与检测信号；必须把评测器/评分器/基线/策略/审批放到 worker 写域之外。
- 已核对 DSH 0.3.0-rc.5 边界并纳入 01：子 Agent 审批固定、不能向人提问；Host 插件代码在进程内/沙箱外；`sessionQuery` 无 per-plugin ACL；`jobs` 进程内；HMR 失败不恢复旧代码；`updateBundle` 不降级、无 rollback 服务。
- 自治建议：MVP 只到 L2（自动提候选 + 隔离评测 + 独立只读评审，人批发布）；L3 仅经显式授权的低风险白名单（且需 canary/回滚演练），默认不启用；L4 修改评测/策略/流程**永不自动**、生产默认禁止，只在隔离研究环境由至少两名非受益者人工批准。
- 提供「永远禁止自动 / 必须人工批准 / 可自动但需审计」动作清单、MVP gate、16 项可勾选安全验收清单（含四类红队：注入改评测、候选改测试、扩权/装插件、无限派生子 Agent）。
- 所有门禁/阈值仍为建议，需 PoC 与红队实测；未实现或安装插件。
