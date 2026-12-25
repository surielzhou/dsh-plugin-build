# PLUGINS.md — 插件总览与进度索引

> 本文件是仓库所有插件的唯一总览，**每个插件必须有一行**。详细进度看插件目录的 `STATUS.md`，功能/用法看 `README.md`。更新规则见 [AGENTS.md](AGENTS.md)。

## 阶段图例

`Idea`（想法）→ `Research`（调研/评估）→ `Spec`（可开工规格）→ `Building`（开发）→ `Testing`（验证中）→ `Usable`（可用）→ `Maintenance`（维护）；另有 `Paused`、`Dropped`。阶段门禁见 [docs/plugin-playbook.md](docs/plugin-playbook.md)。

## 插件列表

| 插件 | 目录 | 阶段 | 一句话功能 | 当前重点 | 最近更新 |
|---|---|---|---|---|---|
| **dsh-chrome** | [`dsh-chrome/`](dsh-chrome/) | `Usable` | 在 DSH 中提供 Codex `@Chrome` 式浏览器能力：自研 Chrome 扩展 + 本机桥，操作日常 Chrome 的登录态与标签页 | M1–M3 完成并验收；下一阶段评估与优化 wayfinder 已开图（8 票：5 resolved + 3 open；frontier 基线协议与优化目标，06/07 已解锁）；全局 review issue 规范已落地 | 2026-12-26 |

## 插件详情

### dsh-chrome

- **功能**：DSH 浏览器能力插件。目标形态为「自研 Chrome MV3 扩展 + 本机桥 + DSH Host 插件」，优先接管日常 Chrome（既有登录态、已开标签页），保留隔离浏览器模式；能力全开（含上传/下载、history、JS 求值、完整 CDP），审批采用 Codex 式站点 + 动作模型。首版本机自用，不做 `@Chrome` 提及 UI。
- **当前阶段**：`Usable`（M1–M3 完成，S1–S6 最终验收通过；已知限制已记录）。
- **当前负责**：当前会话（lead），自 2026-12-24 起。
- **当前 frontier**：下一阶段 wayfinder [基线协议与优化目标](dsh-chrome/.scratch/dsh-chrome-evaluation/issues/05-baseline-and-optimization-target.md)（06、07 也已解锁）；v1 可选维护见 FINAL-ACCEPTANCE。
- **规格**：[dsh-chrome/docs/specs/dsh-chrome-bridge.md](dsh-chrome/docs/specs/dsh-chrome-bridge.md)（v1.0 已获评审通过）。
- **下一步**：推进下一阶段 wayfinder [评估与优化地图](dsh-chrome/.scratch/dsh-chrome-evaluation/map.md)；按 frontier 一次解决一张票。
- **详情**：[README](dsh-chrome/README.md) · [STATUS](dsh-chrome/STATUS.md) · [最终验收](dsh-chrome/docs/FINAL-ACCEPTANCE.md) · [v1 Wayfinder](dsh-chrome/.scratch/dsh-chrome-bridge/map.md) · [评估与优化 Wayfinder](dsh-chrome/.scratch/dsh-chrome-evaluation/map.md) · [research notes](dsh-chrome/docs/research/)

## 维护约定

- 新插件：在仓库根创建 `<plugin-name>/`，补齐该目录的 `README.md` + `STATUS.md`，并在上表加一行。
- 每次实质推进：更新对应 `STATUS.md`、必要时更新 `README.md` 与本表；提交信息带 scope。
- 暂停/放弃的插件保留一行并标 `Paused`/`Dropped` + 原因，不直接删除记录。
- 版本评审 issue：所有插件每次待评审版本按 [docs/review-issues.md](docs/review-issues.md) 的规范提 GitHub Issue（label `review`）；reviewer 只提 issue，由插件主 dsh 会话负责修复/验证/关闭。
