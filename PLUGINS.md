# PLUGINS.md — 插件总览与进度索引

> 本文件是仓库所有插件的唯一总览，**每个插件必须有一行**。详细进度看插件目录的 `STATUS.md`，功能/用法看 `README.md`。更新规则见 [AGENTS.md](AGENTS.md)。

## 阶段图例

`Idea`（想法）→ `Research`（调研/评估）→ `Spec`（可开工规格）→ `Building`（开发）→ `Testing`（验证中）→ `Usable`（可用）→ `Maintenance`（维护）；另有 `Paused`、`Dropped`。阶段门禁见 [docs/plugin-playbook.md](docs/plugin-playbook.md)。

## 插件列表

| 插件 | 目录 | 阶段 | 一句话功能 | 当前重点 | 最近更新 |
|---|---|---|---|---|---|
| **dsh-ojingjing** | [`dsh-ojingjing/`](dsh-ojingjing/) | `Testing` | 深海脉冲三栏皮肤与鲸鱼女仆回合反馈 | 0.3.1 已启用，原图与运行素材随包分发。GitHub 干净检出 18/18，已核对双立绘，待验真实运行状态和性能 | 2027-01-02 |
| **dsh-chrome** | [`dsh-chrome/`](dsh-chrome/) | `Usable` | 在 DSH 中操作日常 Chrome 的登录态与标签页 | [PR #42](https://github.com/surielzhou/dsh-plugin-build/pull/42) 上轮 [58/58](dsh-chrome/evals/reports/baseline-v21.md)，#92–#94 已关闭。#95 通过 [L1 13/13](dsh-chrome/evals/reports/smoke-followup-v21-l1.md)，待 dsh 复测与 Gemini 评审 | 2026-12-29 |
| **dsh-team** | [`dsh-team/`](dsh-team/) | `Research` | 研究基于 DSH 的多人团队开发插件：用可追溯的任务、消息、租约与产物推进协作 | 调研轮完成（5 张 research 票 resolved，4 张 open）：有条件可行，推荐「本机 DSH 薄插件 + 显式团队协议 + Team Hub」；待用户定主拓扑、v0 场景与通信边界（尚无实现） | 2026-12-26 |
| **dsh-rsi** | [`dsh-rsi/`](dsh-rsi/) | `Research` | 研究 DSH 插件自改进基底：基于 DSH 机制的证据→候选→评测→独立评审→受控发布闭环 | 六条一手调研与架构建议（提案）完成；新增 [RSI 参考总索引](dsh-rsi/docs/research/10-rsi-reference-index.md)（16 高星工程 / 15 高关注文章 / 18+1 论文）；待用户决定 07–10 票（尚无实现） | 2026-12-30 |

## 插件详情

### dsh-chrome

- **功能**：DSH 浏览器能力插件。目标形态为「自研 Chrome MV3 扩展 + 本机桥 + DSH Host 插件」，优先接管日常 Chrome（既有登录态、已开标签页），保留隔离浏览器模式；能力全开（含上传/下载、history、JS 求值、完整 CDP），审批采用 Codex 式站点 + 动作模型。首版本机自用，不做 `@Chrome` 提及 UI。
- **当前阶段**：`Usable`（M1–M3 完成，S1–S6 最终验收通过；已知限制已记录）。
- **当前分工**　Codex 负责分支修复，dsh 复现和测试，Gemini 评审。
- **当前进度**　[dsh 在 `ce854ea` 的复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8169591107) 确认三次分页均成功且无工具输出格式错误。本轮只改评测，清理认领后失效的游标，预检断言并限制分页任务只取一次首段。见[验证记录](dsh-chrome/STATUS.md#verification)。
- **规格**：[dsh-chrome/docs/specs/dsh-chrome-bridge.md](dsh-chrome/docs/specs/dsh-chrome-bridge.md)（v1.0 已获评审通过）。
- **下一步**　dsh 按[核对表](dsh-chrome/evals/REVIEW-WAVE-5.md)复测 #95，用 [v21 清单](dsh-chrome/evals/casesets/v21.json)跑单例、全量 smoke 和 baseline-v22 共 58 次正式运行。Gemini 独立评审后再判断合入。
- **详情**：[README](dsh-chrome/README.md) · [STATUS](dsh-chrome/STATUS.md) · [最终验收](dsh-chrome/docs/FINAL-ACCEPTANCE.md) · [v1 Wayfinder](dsh-chrome/.scratch/dsh-chrome-bridge/map.md) · [评估与优化 Wayfinder](dsh-chrome/.scratch/dsh-chrome-evaluation/map.md) · [research notes](dsh-chrome/docs/research/)

### dsh-team

- **功能（规划中）**：让多名开发者使用 DSH 共同开发、推进任务，并定义插件间可验证的通信机制。当前**没有可安装实现**。
- **当前阶段**：`Research`（2026-12-26 起）。
- **当前重点**：调研轮完成——已核对 DSH 0.3.0-rc.5 原生协作基线，调研 MCP/A2A/ACP/AG-UI、多 Agent 编排与人类/分布式协作先例及安全治理；给出「本机 DSH 薄插件 + 显式团队协议 + Team Hub」推荐架构与 H1–H6 验证假设。
- **下一步**：用户先决定 [票 05 主拓扑与信任边界](dsh-team/.scratch/dsh-team-research/issues/05-topology-and-trust.md)，再定 v0 场景/协议（06/07）并做最小验证（08）；通过后进入 `Spec`，当前不写 bundle、不改 profile。
- **详情**：[README](dsh-team/README.md) · [STATUS](dsh-team/STATUS.md) · [研究地图](dsh-team/.scratch/dsh-team-research/map.md) · [可行性综合](dsh-team/docs/research/05-feasibility-and-architecture.md)

### dsh-rsi

- **功能（规划中）**：基于 DSH 机制的插件自改进控制面——证据采集、候选账本、隔离评测、独立评审、人工发布门禁、回滚与元改进。当前**没有可安装实现**。
- **当前阶段**：`Research`（2026-12-26 起）。
- **当前重点**：完成 DSH 0.3.0-rc.5 机制、RSI 先例、评测/生命周期、安全治理、其它 harness 与现有 DSH 生态六条调研；2026-12-30 补充外部参考：[总索引](dsh-rsi/docs/research/10-rsi-reference-index.md) 汇总 16 个 ≥1k stars 工程、15 篇高关注文章（13 篇 HN 强证据 + 2 篇官方补充）与 18+1 篇论文（只读核验，未安装/复现）。建议做 Host-only 改进控制面（Git 账本 + session 证据 + 隔离评测 + 独立评审 + 人工发布，元改进默认禁止自动）；评测可评估适配 `dsh-eval@0.5.41`（未安装验证）。
- **下一步**：用户决定 [07 定位与自治](dsh-rsi/.scratch/dsh-rsi-research/issues/07-positioning-and-autonomy.md)、[08 事实源与隐私](dsh-rsi/.scratch/dsh-rsi-research/issues/08-truth-and-storage.md)、[09 MVP 与验收](dsh-rsi/.scratch/dsh-rsi-research/issues/09-mvp-and-acceptance.md)、[10 评测引擎复用 vs 自研](dsh-rsi/.scratch/dsh-rsi-research/issues/10-eval-engine-build-vs-adopt.md) 后进入 `Spec`；当前不写 bundle、不安装、不改 profile。
- **详情**：[README](dsh-rsi/README.md) · [STATUS](dsh-rsi/STATUS.md) · [研究地图](dsh-rsi/.scratch/dsh-rsi-research/map.md) · [综合建议（提案）](dsh-rsi/docs/research/00-synthesis.md) · [参考总索引](dsh-rsi/docs/research/10-rsi-reference-index.md) · [调研笔记](dsh-rsi/docs/research/)

## 维护约定

- 新插件：在仓库根创建 `<plugin-name>/`，补齐该目录的 `README.md` + `STATUS.md`，并在上表加一行。
- 每次实质推进：更新对应 `STATUS.md`、必要时更新 `README.md` 与本表；提交信息带 scope。
- 暂停/放弃的插件保留一行并标 `Paused`/`Dropped` + 原因，不直接删除记录。
