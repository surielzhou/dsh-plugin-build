# PLUGINS.md — 插件总览与进度索引

> 本文件是仓库所有插件的唯一总览，**每个插件必须有一行**。详细进度看插件目录的 `STATUS.md`，功能/用法看 `README.md`。更新规则见 [AGENTS.md](AGENTS.md)。

## 阶段图例

`Idea`（想法）→ `Research`（调研/评估）→ `Spec`（可开工规格）→ `Building`（开发）→ `Testing`（验证中）→ `Usable`（可用）→ `Maintenance`（维护）；另有 `Paused`、`Dropped`。阶段门禁见 [docs/plugin-playbook.md](docs/plugin-playbook.md)。

## 插件列表

| 插件 | 目录 | 阶段 | 一句话功能 | 当前重点 | 最近更新 |
|---|---|---|---|---|---|
| **dsh-chrome** | [`dsh-chrome/`](dsh-chrome/) | `Usable` | 在 DSH 中操作日常 Chrome 的登录态与标签页 | [PR #42](https://github.com/surielzhou/dsh-plugin-build/pull/42) 待 #95 复测与评审。[#97 专项与 #96 提示](dsh-chrome/evals/FORM-BENCHMARK.md)待真实 Agent 对照，已校验专项实际任务与[正式配对证据](dsh-chrome/evals/README.md#正式配对检查)的判定逻辑，批量默认关闭 | 2026-12-29 |
| **dsh-team** | [`dsh-team/`](dsh-team/) | `Research` | 研究基于 DSH 的多人团队开发插件：用可追溯的任务、消息、租约与产物推进协作 | 调研轮完成（5 张 research 票 resolved，4 张 open）：有条件可行，推荐「本机 DSH 薄插件 + 显式团队协议 + Team Hub」；待用户定主拓扑、v0 场景与通信边界（尚无实现） | 2026-12-26 |

## 插件详情

### dsh-chrome

- **功能**：DSH 浏览器能力插件。目标形态为「自研 Chrome MV3 扩展 + 本机桥 + DSH Host 插件」，优先接管日常 Chrome（既有登录态、已开标签页），保留隔离浏览器模式；能力全开（含上传/下载、history、JS 求值、完整 CDP），审批采用 Codex 式站点 + 动作模型。首版本机自用，不做 `@Chrome` 提及 UI。
- **当前阶段**：`Usable`（M1–M3 完成，S1–S6 最终验收通过；已知限制已记录）。
- **当前分工**　Codex 负责分支修复，dsh 复现和测试，Gemini 评审。
- **当前进度**　[dsh 在 `ce854ea` 的复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8169591107) 通过 [58/58](dsh-chrome/evals/reports/baseline-v21.md)。#95 已通过 [L1 13/13](dsh-chrome/evals/reports/smoke-followup-v21-l1.md)。[PR #98](https://github.com/surielzhou/dsh-plugin-build/pull/98) 通过 [v25 L1 18/18](dsh-chrome/evals/reports/smoke-form-v25-l1.md) 和隔离 Chrome 脚本对照。
- **规格**：[dsh-chrome/docs/specs/dsh-chrome-bridge.md](dsh-chrome/docs/specs/dsh-chrome-bridge.md)（v1.0 已获评审通过）。
- **下一步**　dsh 在 `345eebd` 上按[核对表](dsh-chrome/evals/REVIEW-WAVE-5.md)复测 #95，Gemini 独立评审。新候选独立复测表单 A/B、C/D 与 [v25 清单](dsh-chrome/evals/casesets/v25.json)，再决定混合字段范围。
- **详情**：[README](dsh-chrome/README.md) · [STATUS](dsh-chrome/STATUS.md) · [最终验收](dsh-chrome/docs/FINAL-ACCEPTANCE.md) · [v1 Wayfinder](dsh-chrome/.scratch/dsh-chrome-bridge/map.md) · [评估与优化 Wayfinder](dsh-chrome/.scratch/dsh-chrome-evaluation/map.md) · [research notes](dsh-chrome/docs/research/)

### dsh-team

- **功能（规划中）**：让多名开发者使用 DSH 共同开发、推进任务，并定义插件间可验证的通信机制。当前**没有可安装实现**。
- **当前阶段**：`Research`（2026-12-26 起）。
- **当前重点**：调研轮完成——已核对 DSH 0.3.0-rc.5 原生协作基线，调研 MCP/A2A/ACP/AG-UI、多 Agent 编排与人类/分布式协作先例及安全治理；给出「本机 DSH 薄插件 + 显式团队协议 + Team Hub」推荐架构与 H1–H6 验证假设。
- **下一步**：用户先决定 [票 05 主拓扑与信任边界](dsh-team/.scratch/dsh-team-research/issues/05-topology-and-trust.md)，再定 v0 场景/协议（06/07）并做最小验证（08）；通过后进入 `Spec`，当前不写 bundle、不改 profile。
- **详情**：[README](dsh-team/README.md) · [STATUS](dsh-team/STATUS.md) · [研究地图](dsh-team/.scratch/dsh-team-research/map.md) · [可行性综合](dsh-team/docs/research/05-feasibility-and-architecture.md)

## 维护约定

- 新插件：在仓库根创建 `<plugin-name>/`，补齐该目录的 `README.md` + `STATUS.md`，并在上表加一行。
- 每次实质推进：更新对应 `STATUS.md`、必要时更新 `README.md` 与本表；提交信息带 scope。
- 暂停/放弃的插件保留一行并标 `Paused`/`Dropped` + 原因，不直接删除记录。
