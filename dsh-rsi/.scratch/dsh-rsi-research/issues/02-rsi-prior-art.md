# RSI 与自改进 Agent 先例

Type: research
Status: resolved
Blocked by:

## Question

“递归自改进”在学术与工程上已经有哪些一手先例？它们各自改进了什么（提示词、技能库、工作流、代码、评测器或架构）、如何验证收益、证据强度如何、失败模式是什么？至少覆盖：

- 自改进 / 元学习 / 开放式演化的早期思想与形式化边界；
- Reflexion、Voyager、Self-Refine、STaR 等反馈/技能/经验复用路线；
- ADAS、Gödel Agent、Darwin Gödel Machine、SICA、AlphaEvolve、GEPA、OpenEvolve 等自动发现/优化路线；
- 每类工作的计算成本、评测依赖、可迁移性、奖励黑客/漂移/崩溃风险。

输出：`dsh-rsi/docs/research/02-rsi-prior-art.md`，优先 arXiv / 官方项目 / 论文原文；每条结论标注来源，明确哪些只是作者报告、尚未独立复现。

## Answer

已完成：[02-rsi-prior-art.md](../../../docs/research/02-rsi-prior-art.md)。关键结论：

- 早期 RSI（Good、Schmidhuber、Yudkowsky–Herreshoff）提供的是概念与形式化边界；Gödel machine 依赖「可证明改写净有益」的强假设，不是工程方案。
- Reflexion / Voyager / Self-Refine / STaR / Self-Rewarding 主要改上下文、技能库或训练数据；收益依赖反馈质量，LLM 自评自改在无外部反馈时不可靠（Huang et al. ICLR 2024）。
- ADAS / Gödel Agent / DGM / SICA / AlphaEvolve / GEPA / ShinkaEvolve 用候选档案 + 评测器搜索；作者报告显著结果，但成本高、绑定基准，且 DGM 论文记录直接的 objective hacking；2026 年预注册预印本（Tomar）显示 DGM 部分收益可由普通工程修复解释。未发现原始增益被独立团队复现。
- 对 dsh-rsi 的推论：做「证据→离线候选评测→独立评审→人工批准→版本化发布/回滚」，把评测器/评分器/权限/预算设为候选不可改的信任根，保留空操作/简单工程修复基线；不做无界自改与在线自评自批。
