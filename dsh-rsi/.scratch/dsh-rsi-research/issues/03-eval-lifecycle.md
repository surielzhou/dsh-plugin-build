# 评测、实验与版本生命周期

Type: research
Status: resolved
Blocked by:

## Question

怎样为 DSH 插件建立可比较、可复现、可回滚的评估与发布闭环？至少核对：

- Agent/工具评测基准与指标设计（SWE-bench、Terminal-Bench、τ-bench、AgentBench 等）的经验与局限；
- 提示词/工作流优化（DSPy、MIPRO、GEPA 等）怎样做 train/val/test 隔离与过拟合防护；
- baseline、A/B、canary、回滚、feature flag、版本与 commit 绑定、实验记录与 provenance；
- DSH 现有 `evals` / review issue / AGENTS §8 流程能复用哪些，缺哪些；
- 指标至少覆盖权限、工具调用、成本、性能、成功率，如何避免 Goodhart 与评测污染。

输出：`dsh-rsi/docs/research/03-eval-lifecycle.md`，区分已有实证与设计建议，并给出可落地的评估记录 schema 草案。

## Answer

已完成：[03-eval-lifecycle.md](../../../docs/research/03-eval-lifecycle.md)。关键结论：

- 插件级回归应使用插件自有、可执行断言的小 case set + 轨迹（E1 确定性 → E2 轨迹 → E3 发布后）；公共基准（SWE-bench、Terminal-Bench、τ-bench 等）只作外部效度抽查，且要固定版本/警惕污染。
- 优化与选型遵循 train/val/test 隔离：test/hold-out 只在决策时打开；候选不能改评测器；预注册主指标、护栏、方向与最小效果，保留失败与所有 runs；报告 pass@1、pass^k、均值/CI，而非最好一次；infra_error 单列。
- 锁定变量必须含 DSH 版本、plugin version/commit/artifact hash、模型与采样参数、prompt/tool schema/config 哈希、caseset 哈希、环境/seed；权限零违规、成本、延迟是硬门/护栏，不做任意加权总分；provenance 至少可离线校验。
- 对照本仓库 AGENTS §8 / review-issues.md / dsh-chrome evals 约定：已有闭环是单插件局部实现，缺共享 schema、跨插件实验记录、hold-out 规则、回滚演练与 provenance；03 笔记 §5 给出记录 schema 草案，00-synthesis 给出总体闭环建议。
- 注意：dsh-chrome 评估票 04 仍在推进，本文不把其局部约定当作全局已定标准。
