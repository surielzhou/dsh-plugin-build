# dsh-rsi

> 阶段：`Research`（广泛调研与可行性评估中） · 进度与证据见 [STATUS.md](STATUS.md)

## 这是什么

`dsh-rsi` 是计划中的 **DSH 插件自改进基底插件**项目：研究并逐步实现一套建立在 DSH 机制之上的证据采集、改进提案、离线评测、独立评审、受控发布与回滚底座，让 DSH 插件能够持续、可验证地自进步，而不是靠一次性的提示词或不受约束的自我改写。

**当前没有可安装的插件或可用功能。** 本目录现阶段只包含调研笔记、Wayfinder 研究地图与决策票、架构建议；不要把它当作已交付的 DSH bundle。

## 调研问题

1. DSH 0.3.0-rc.5 实际提供哪些可组合的机制（session log / 投影、事件与工具流水线、存储、Agent 预设、技能、子 Agent / workflow、目标 / 定时任务、worktree、插件管理与 HMR、遥测与审批），哪些是硬边界？
2. “递归自改进（RSI）”在 Agent、软件工程与评测体系中已有的可靠先例是什么？证据强度、收益来源和常见失败模式分别是什么？
3. 怎样设计评测与生命周期，才能让插件改进可比较、可复现、可回滚，而不是过拟合测试或被指标绑架？
4. 自修改系统的安全与治理边界是什么：权限从哪来、哪些改动必须人工批准、如何保证评审独立性、如何防止自授权与供应链污染？
5. 其它 Agent harness 怎么做记忆/技能/钩子/评测/分发？现有 DSH 生态（官方实验组件和第三方 RSI/评测包）已经做了什么，哪些可复用、哪些是风险源？
6. `dsh-rsi` 应落在哪些 DSH 扩展点上，最小可用增量是什么，哪些产品与架构决定必须由用户拍板？

## 调研结论（提案，尚未由用户接受）

- 做 **Host-only 的改进控制面**，而不是让模型自由改写自身：证据采集 → 候选账本 → 隔离评测 → 独立评审 → 人工发布门禁 → 发布后验证 → 元改进。
- 范围先限定为仓库内的 DSH 插件工件；自治先到「自动提候选 + 自动评测 + 独立评审」，**发布/安装永远先由人批准**；评测器/策略/流程的元改进默认禁止自动。
- 权威账本放 Git，原始证据引用 session log，`storageDomain` 只做本机可重建缓存/租约；模型可见状态都走 DSH 已记录通道，不新增 Session 事件类型。
- DSH 已提供 session、tools、commands、jobs、worktrees、subagents、goals、schedule、skills、storageDomain、plugin_manager 等原语，但没有内建「评测→评审→晋级→回滚」闭环；评测/回放/观测引擎可评估复用（首选候选 `dsh-eval@0.5.41`，未安装验证），`dsh-rsi` 自研契约、账本与门禁。

详细论证、路线与风险见 [综合建议](docs/research/00-synthesis.md)；尚未决定的事项见 [07 定位与自治](.scratch/dsh-rsi-research/issues/07-positioning-and-autonomy.md)、[08 事实源与隐私](.scratch/dsh-rsi-research/issues/08-truth-and-storage.md)、[09 MVP 与验收](.scratch/dsh-rsi-research/issues/09-mvp-and-acceptance.md)、[10 评测引擎复用 vs 自研](.scratch/dsh-rsi-research/issues/10-eval-engine-build-vs-adopt.md)。

## 从哪里开始读

- [自改进效果与争议](docs/research/11-rsi-evidence-guide.md)对读 20 篇论文和 5 个平台的 20 个讨论串。先分清当前任务能否完成、经验能否迁移、改进方法本身能否持续变好。文末用本仓库长表单评测举例。
- [30 个高星仓库的版本快照](docs/research/12-github-snapshot.md)收录新增 14 项和上轮 16 项，区分许可范围、固定源码版本与实际运行证据。

以上为 2027-01-02 的调研。论文中的结果尚未在本项目复现，07–10 号票仍然开放。

## 外部参考清单（2026-12-30 补充，不进入实现）

按用户要求先补充业界参考材料，**当前仍不写实现**：

- **[RSI 参考总索引](docs/research/10-rsi-reference-index.md)**：16 个高星开源工程（全部 ≥1,000 GitHub stars）、15 篇高关注工程文章（13 篇 HN ≥100 分 + 2 篇官方权威补充）、18 篇权威论文 + 1 篇独立重评估；含 8 篇快速入门顺序与对 `dsh-rsi` 的 8 条共同启示。
- 详细核验证据：[07 高星开源工程](docs/research/07-rsi-open-source-projects.md) · [08 高关注工程文章](docs/research/08-rsi-engineering-articles.md) · [09 权威论文](docs/research/09-rsi-authoritative-papers.md)。
- 数据快照：GitHub 元数据 2026-12-29T16:14Z；HN 2026-12-30 00:11–00:15（Asia/Shanghai）；OpenAlex 引用量 2026-12-30。所有第三方效果均为作者/README 声明，未安装、未复现。

## 当前材料

- **综合判断与架构建议（提案，非已接受规格）**：[00-synthesis.md](docs/research/00-synthesis.md)
- DSH 机制基线与硬边界：[01-dsh-mechanisms.md](docs/research/01-dsh-mechanisms.md)
- RSI / 自改进 Agent 先例与证据：[02-rsi-prior-art.md](docs/research/02-rsi-prior-art.md)
- 评测、实验与版本生命周期：[03-eval-lifecycle.md](docs/research/03-eval-lifecycle.md)
- 自修改系统的安全与治理：[04-safety-governance.md](docs/research/04-safety-governance.md)
- 其它 Agent harness 对照：[05-harness-comparison.md](docs/research/05-harness-comparison.md)
- 现有 DSH 自改进 / 评测生态：[06-existing-dsh-ecosystem.md](docs/research/06-existing-dsh-ecosystem.md)
- 外部参考总索引（2026-12-30）：[10-rsi-reference-index.md](docs/research/10-rsi-reference-index.md)（明细见 07–09）
- 研究地图与决策票：[dsh-rsi-research/map.md](.scratch/dsh-rsi-research/map.md)

## 规划中的功能（尚未实现）

- 从 DSH 会话、工具结果、评测与版本评审中提炼可追溯的改进证据；
- 把证据转成带假设、影响面、验证方案与回滚方案的改进候选；
- 驱动隔离实验、同口径 baseline 对比、独立评审与受控发布；
- 记录每次改进的结果并反过来改进“改进流程”本身（评测用例、模板、策略与工具）。

## 文档规则

- 调研结论只写有一手来源或本机可复核证据的内容；推断明确标为推断。
- 未决的产品/架构决定留在 Wayfinder 票中，不埋在聊天里。
- 功能看本文件，进度看 [STATUS.md](STATUS.md)，全局索引看 [PLUGINS.md](../PLUGINS.md)。

## 文档

- [STATUS.md](STATUS.md) · [研究地图](.scratch/dsh-rsi-research/map.md) · [调研笔记](docs/research/)
