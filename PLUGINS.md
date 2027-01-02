# PLUGINS.md — 插件总览与进度索引

> 本文件是仓库所有插件的唯一总览，**每个插件必须有一行**。详细进度看插件目录的 `STATUS.md`，功能/用法看 `README.md`。更新规则见 [AGENTS.md](AGENTS.md)。

## 阶段图例

`Idea`（想法）→ `Research`（调研/评估）→ `Spec`（可开工规格）→ `Building`（开发）→ `Testing`（验证中）→ `Usable`（可用）→ `Maintenance`（维护）；另有 `Paused`、`Dropped`。阶段门禁见 [docs/plugin-playbook.md](docs/plugin-playbook.md)。

## 插件列表

| 插件 | 目录 | 阶段 | 一句话功能 | 当前重点 | 最近更新 |
|---|---|---|---|---|---|
| **dsh-ojingjing** | [`dsh-ojingjing/`](dsh-ojingjing/) | `Testing` | 深海脉冲三栏皮肤与鲸鱼女仆回合反馈 | 0.4.0 三种外观与快捷栏通过 Mac 实机复测，24/24，独立复核通过。待 Windows 缩放与性能验证 | 2027-01-02 |
| **dsh-chrome** | [`dsh-chrome/`](dsh-chrome/) | `Usable` | 在 DSH 中操作日常 Chrome 的登录态与标签页 | [#98](https://github.com/surielzhou/dsh-plugin-build/pull/98) 草稿，六项操作能力隔离对照 18/18，待 form-v11 同版盲测和独立评审 | 2027-01-02 |
| **dsh-team** | [`dsh-team/`](dsh-team/) | `Research` | 多人各带 DSH 共同开发，跟踪任务、交接与验收 | 已[对照三款 DSH 竞品源码](dsh-team/docs/research/14-architecture-comparison.md)。建议先验证接收人能否独立复测、识别过期报告，架构未定 | 2027-01-02 |
| **dsh-rsi** | [`dsh-rsi/`](dsh-rsi/) | `Research` | 研究 DSH 插件如何从使用记录中提出、验证和评审改进 | [20 篇论文与 20 个讨论串](dsh-rsi/docs/research/11-rsi-evidence-guide.md) · [30 个高星仓库](dsh-rsi/docs/research/12-github-snapshot.md) · 07–10 待定，尚无实现 | 2027-01-02 |

## 插件详情

### dsh-chrome

- **功能**：DSH 浏览器能力插件。目标形态为「自研 Chrome MV3 扩展 + 本机桥 + DSH Host 插件」，优先接管日常 Chrome（既有登录态、已开标签页），保留隔离浏览器模式；能力全开（含上传/下载、history、JS 求值、完整 CDP），审批采用 Codex 式站点 + 动作模型。首版本机自用，不做 `@Chrome` 提及 UI。
- **当前阶段**：`Usable`（M1–M3 完成，S1–S6 最终验收通过；已知限制已记录）。
- **当前分工**　Codex 负责分支修复，dsh 复现和测试，Gemini 评审。
- **当前进度**　[PR #98](https://github.com/surielzhou/dsh-plugin-build/pull/98) 的 `4e7206b` 用 v32 单构建通过 63/63。[form-v9 快检](dsh-chrome/evals/experiments/form-v9/README.md)自动核查 70/72，D 有 11/36 次使用批次，明确面板定位 0/6。本轮在原分支修复 #130、#132–#137，补强 #124、#125 的观察与提示。
- **规格**：[dsh-chrome/docs/specs/dsh-chrome-bridge.md](dsh-chrome/docs/specs/dsh-chrome-bridge.md)（v1.0 已获评审通过）。
- **下一步**　dsh 按[同版检查](dsh-chrome/evals/FORM-BENCHMARK.md#复测步骤)复测 PR #98 的完整提交，核对新工具定义与原单。Gemini 独立复核，另验真实任务授权和审批卡。
- **详情**：[README](dsh-chrome/README.md) · [STATUS](dsh-chrome/STATUS.md) · [最终验收](dsh-chrome/docs/FINAL-ACCEPTANCE.md) · [v1 Wayfinder](dsh-chrome/.scratch/dsh-chrome-bridge/map.md) · [评估与优化 Wayfinder](dsh-chrome/.scratch/dsh-chrome-evaluation/map.md) · [research notes](dsh-chrome/docs/research/)

### dsh-team

- **功能（规划中）**：让多名开发者使用 DSH 共同开发、推进任务，并定义插件间可验证的通信机制。当前**没有可安装实现**。
- **当前阶段**：`Research`（2026-12-26 起）。
- **当前重点**　结合[论文、社区与开源项目](dsh-team/docs/research/10-team-reference-index.md)及[竞品源码](dsh-team/docs/research/14-architecture-comparison.md)，建议先比较普通 PR 评论、人工模板与 DSH 辅助复测。若需自动处理争抢或断线接管，再验证独立 Hub。尚未进行多机实验。
- **下一步**：用户先决定 [票 05 主拓扑与信任边界](dsh-team/.scratch/dsh-team-research/issues/05-topology-and-trust.md)，再定 v0 场景/协议（06/07）并做最小验证（08）；通过后进入 `Spec`，当前不写 bundle、不改 profile。
- **详情**：[README](dsh-team/README.md) · [STATUS](dsh-team/STATUS.md) · [研究地图](dsh-team/.scratch/dsh-team-research/map.md) · [可行性综合](dsh-team/docs/research/05-feasibility-and-architecture.md)

### dsh-rsi

- **功能（规划中）**：基于 DSH 机制的插件自改进控制面——证据采集、候选账本、隔离评测、独立评审、人工发布门禁、回滚与元改进。当前**没有可安装实现**。
- **当前阶段**：`Research`（2026-12-26 起）。
- **当前重点**　[本轮导读](dsh-rsi/docs/research/11-rsi-evidence-guide.md)对读论文、社区争论与源码，分别考察等预算重试、经验迁移和改进流程本身的收益。[仓库快照](dsh-rsi/docs/research/12-github-snapshot.md)新增 14 项，复核 16 项。未运行第三方项目。
- **下一步**：用户决定 [07 定位与自治](dsh-rsi/.scratch/dsh-rsi-research/issues/07-positioning-and-autonomy.md)、[08 事实源与隐私](dsh-rsi/.scratch/dsh-rsi-research/issues/08-truth-and-storage.md)、[09 MVP 与验收](dsh-rsi/.scratch/dsh-rsi-research/issues/09-mvp-and-acceptance.md)、[10 评测引擎复用 vs 自研](dsh-rsi/.scratch/dsh-rsi-research/issues/10-eval-engine-build-vs-adopt.md) 后进入 `Spec`；当前不写 bundle、不安装、不改 profile。
- **详情**：[README](dsh-rsi/README.md) · [STATUS](dsh-rsi/STATUS.md) · [研究地图](dsh-rsi/.scratch/dsh-rsi-research/map.md) · [综合建议（提案）](dsh-rsi/docs/research/00-synthesis.md) · [参考总索引](dsh-rsi/docs/research/10-rsi-reference-index.md) · [调研笔记](dsh-rsi/docs/research/)

## 维护约定

- 新插件：在仓库根创建 `<plugin-name>/`，补齐该目录的 `README.md` + `STATUS.md`，并在上表加一行。
- 每次实质推进：更新对应 `STATUS.md`、必要时更新 `README.md` 与本表；提交信息带 scope。
- 暂停/放弃的插件保留一行并标 `Paused`/`Dropped` + 原因，不直接删除记录。
