# 地图：dsh-rsi 自改进基底插件调研

> 状态　2027-01-02 完成 [12 外部证据复查](issues/12-evidence-review.md)。`07`–`10` 号票待用户决定，尚未进入实现。

## Destination

回答「如何基于 DSH 插件与 DSH 机制，做一个能持续帮助 DSH 插件自进步的 RSI 基底插件」：以本机运行版 DSH 0.3.0-rc.5 的能力与硬边界为事实基础，对照 RSI / 自改进 Agent / 评测与安全治理先例，产出 DSH 原语基线、架构建议、最小验证实验、风险清单与需要用户拍板的决定票。本 map 不产出可安装插件。

## Notes

- 目标目录：`dsh-rsi/`（仓库根，独立插件项目）；调研笔记在 `dsh-rsi/docs/research/`。
- DSH `0.3.0-rc.5` 是 2026-12-26 的历史基线。本轮本机 Desktop 安装清单为 `0.4.0-rc.2`，尚未复验运行时契约。
- 调研日期：2026-12-26；外部资料以可访问的一手页面为准，固定版本/访问日期，区分论文主张、工程实践与推断。
- 六条调研线并行：DSH 机制基线、RSI 先例与证据、评测与生命周期、安全治理、其它 Agent harness 对照、现有 DSH 自改进/评测生态；由 lead 汇总架构建议。
- 2026-12-30 追加外部参考清单（用户要求先不实现）：高星开源工程 16 个、高关注工程文章 15 篇（13 篇 HN 强证据 + 2 篇官方补充）、权威论文 18+1 篇；见 [10 参考总索引](../../docs/research/10-rsi-reference-index.md)。
- 硬约束：遵守工作区 [AGENTS.md](../../../AGENTS.md)（session log 是唯一事实来源、不新增 Session 事件类型、敏感信息不入库、写操作需确认、版本评测与 review issue 闭环）。这些约束用于评估候选架构，尚未进入实现。

## Decisions so far

- [自改进效果与争议](issues/12-evidence-review.md)　[20 篇论文与 20 个讨论串](../../docs/research/11-rsi-evidence-guide.md)区分了重试、经验迁移和流程改进的证据。[30 个高星仓库](../../docs/research/12-github-snapshot.md)按版本与许可分类。未决定自治级别或引入依赖。

- [DSH 机制基线与硬边界](issues/01-dsh-mechanisms.md)：session log 是会话事实源，外部插件不新增事件/不调 `appendPluginRecord`；`sessionQuery` 无 per-plugin ACL 且 FTS 默认关闭；`storageDomain` 只做可重建索引，权威账本落 Git；子代理不能审批；goals/jobs/schedule 非评测权威；安装/HMR 无自动回滚；Host 代码在沙箱外运行。
- [RSI 先例与证据](issues/02-rsi-prior-art.md)：无界自改与在线自评自批不可取；可迁移的是版本化候选档案 + 离线评测 + 独立评审 + 人工批准；DGM objective hacking、作者自报与独立重评估说明评测器与基线必须受保护。
- [评测与生命周期](issues/03-eval-lifecycle.md)：用插件自有小 case set（E1 确定性→E2 轨迹→E3 发布后），预注册指标/护栏、冻结 caseset/test、多次重复与配对统计；权限零违规/成本/延迟为硬门或护栏；schema 草案见 03 §5，仓库现有闭环缺共享契约与回滚/provenance。
- [安全与治理](issues/04-safety-governance.md)：11 条威胁模型 + DSH 承载控制；MVP 只到 L2，L3 仅预授权低风险白名单且默认关闭，L4 永不自动/生产默认禁止；评测器/策略/审计在 worker 写域外；需四类红队与 16 项安全验收。
- [其它 Agent harness 对照](issues/05-harness-comparison.md)：Claude Code/Codex/OpenHands/LangGraph 均有记忆/技能/hooks/子 Agent/分发原语，Claude Code 的 `plugin eval` 最接近隔离 A/B 门禁；四者都没有自动改→自动验证→自动发布的免人工闭环；DSH 有原语但缺评测/晋级/回滚控制面，Host 代码/钩子不受工具沙箱保护。
- [现有 DSH 生态](issues/06-dsh-ecosystem.md)：rc.5 的 `dsh-tool-cordis` 只读（npm latest 0.0.1-rc.1 带 mount 已漂移）；无统一 RSI 基座；`dsh-eval@0.5.41` 是首选评测 adapter 候选，`dsh-eval`/`@dsh-agent-rsi` 等需钉版本审计后 PoC；运行时拉取数据和自动注入是红旗。
- [RSI 参考清单](issues/11-rsi-reading-list.md)：16 个 ≥1k stars 工程（无完整治理底座）、15 篇高关注文章（13 篇 HN ≥100 + 2 篇官方补充）、18+1 篇论文（含 Tomar 独立重评估）；共同指向受治理离线闭环、冻结评测器/留出、重复测量/强基线、人工发布与元改进默认关闭。详见 [10 参考总索引](../../docs/research/10-rsi-reference-index.md)。

## Not yet specified

- 产品定位与自治边界（[07](issues/07-positioning-and-autonomy.md)）：只改进插件工件，还是允许改进评测器、技能、提示词、工作流乃至 DSH 本体；自动候选与人工批准的界线在哪。
- 权威事实源与数据契约（[08](issues/08-truth-and-storage.md)）：Git 仓库内的改进记录/评测/决策，与 profile 级持久化存储、session log 的分工；隐私/保留期。
- MVP 场景、指标与验收（[09](issues/09-mvp-and-acceptance.md)）：先服务哪个插件或哪类 DSH 插件，baseline、成功指标与停止条件是什么。
- 扩展形态：`dsh-rsi` 提供哪些 Cordis 服务、工具、命令、技能、定时任务或 UI，以及插件之间通过什么契约接入（建议见 [00-synthesis](../../docs/research/00-synthesis.md) §5，随 07/09 决定）。
- 独立评审与改进入口的信任模型：谁可以提出、执行、批准和关闭改进；如何避免自授权、评测器污染与过拟合（建议见 04 与 00-synthesis）。
- 评测/观测引擎是复用现有第三方 DSH 包（`dsh-eval` 等）还是自研最小 runner，以及固定版本/审计义务（[10](issues/10-eval-engine-build-vs-adopt.md)）。

## Out of scope

- 本 map 不实现或安装 `dsh-rsi` bundle，不改 DSH profile，不启动常驻服务。
- 不自动修改其他插件代码、不自动提价/改权限、不自动发布。
- 不重做已有 `dsh-chrome`、`dsh-team` 或其它插件的功能。
