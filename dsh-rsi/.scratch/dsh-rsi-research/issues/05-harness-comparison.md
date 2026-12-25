# 其它 Agent harness 的自我改进原语对照

Type: research
Status: resolved
Blocked by:

## Question

其他主流 Agent harness / 开发生态怎样承载“经验沉淀、技能/记忆、钩子、评测与版本迭代”？至少对照：

- Claude Code（CLAUDE.md、skills、hooks、subagents、plugins/marketplace 等官方机制）；
- OpenAI Codex（AGENTS.md、skills、hooks/plugins 等官方机制）；
- 至少一个开源 Agent 框架或插件生态（如 OpenHands、LangGraph、AutoGen 等）的经验沉淀与评测机制；
- 与 DSH 的 session log / Cordis / presets / storage / tools / goals / schedules / workflow 对照，找出可借鉴与不可照搬之处。

输出：`dsh-rsi/docs/research/05-harness-comparison.md`，只用官方文档/源码/规范，固定检索日期；结论落到“对 dsh-rsi 的启示”。

## Answer

已完成：[05-harness-comparison.md](../../../docs/research/05-harness-comparison.md)（已与 01 笔记的 DSH 0.3.0-rc.5 事实对齐）。关键结论：

- Claude Code / Codex / OpenHands / LangGraph 都把持久指令、技能、hooks、子 Agent、插件分发做成原语；Claude Code 的 `plugin eval` 最接近 with/without 隔离评测门禁，但四者均未提供「自动改记忆/技能 → 自动验证 → 自动发布」的免人工信任闭环。
- 所有产品都把记忆/技能当上下文或可编辑工件，不是强制规则；凭证/权限/产物回滚仍靠人、Git 与平台能力。DSH 没有内建自动记忆或内建插件评测门禁；其 session log、skills、tools、presets、storage 等原语足够做基底，但需要 `dsh-rsi` 自己补控制面。
- 启示：把技能/指令/评测用例/评分器版本化；hooks 只做证据采集或生命周期边界，不静默改写；评测门禁采用同任务集两臂、重复多次、确定性 grader 与 rubric 分开、隔离会话；版本通道/回滚显式；Host 插件代码/hooks 不在工具沙箱内，自动提案可以开但自动合入/发布默认关。
- 外部事实固定访问日期 2026-12-26，均为官方文档/仓库；未实机验证外部产品，滚动 latest 文档可能变化，详见笔记的未核实项。
