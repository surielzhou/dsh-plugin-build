# PLUGINS.md — 插件总览与进度索引

> 本文件是仓库所有插件的唯一总览，**每个插件必须有一行**。详细进度看插件目录的 `STATUS.md`，功能/用法看 `README.md`。更新规则见 [AGENTS.md](AGENTS.md)。

## 阶段图例

`Idea`（想法）→ `Research`（调研/评估）→ `Spec`（可开工规格）→ `Building`（开发）→ `Testing`（验证中）→ `Usable`（可用）→ `Maintenance`（维护）；另有 `Paused`、`Dropped`。阶段门禁见 [docs/plugin-playbook.md](docs/plugin-playbook.md)。

## 插件列表

| 插件 | 目录 | 阶段 | 一句话功能 | 当前重点 | 最近更新 |
|---|---|---|---|---|---|
| **dsh-chrome** | [`dsh-chrome/`](dsh-chrome/) | `Building` | 在 DSH 中提供 Codex `@Chrome` 式浏览器能力：自研 Chrome 扩展 + 本机桥，操作日常 Chrome 的登录态与标签页 | M3 首批已落地：chrome_history/chrome_eval/chrome_cdp + capability gate + ctx.approval + CDP allowlist；capability 关闭与 popup 开关同步实测；剩余审批 UI、upload/download 与验收见 STATUS | 2026-12-25 |

## 插件详情

### dsh-chrome

- **功能**：DSH 浏览器能力插件。目标形态为「自研 Chrome MV3 扩展 + 本机桥 + DSH Host 插件」，优先接管日常 Chrome（既有登录态、已开标签页），保留隔离浏览器模式；能力全开（含上传/下载、history、JS 求值、完整 CDP），审批采用 Codex 式站点 + 动作模型。首版本机自用，不做 `@Chrome` 提及 UI。
- **当前阶段**：`Building`（M1/M2 首轮完成，M3 首批实现中）。
- **当前负责**：当前会话（lead），自 2026-12-24 起。
- **当前 frontier**：M3 收尾与人工验收——真实高风险 `ctx.approval` 路径、`chrome_upload`/`chrome_download`；并行保留 M1/M2 的人工授权/命令与 S6 剩余验收。
- **规格**：[dsh-chrome/docs/specs/dsh-chrome-bridge.md](dsh-chrome/docs/specs/dsh-chrome-bridge.md)（v1.0 已获评审通过）。
- **下一步**：完成 M3 审批启用路径验证与 upload/download；补齐人工验收后推进阶段。
- **详情**：[README](dsh-chrome/README.md) · [STATUS](dsh-chrome/STATUS.md) · [Wayfinder map](dsh-chrome/.scratch/dsh-chrome-bridge/map.md) · [research notes](dsh-chrome/docs/research/)

## 维护约定

- 新插件：在仓库根创建 `<plugin-name>/`，补齐该目录的 `README.md` + `STATUS.md`，并在上表加一行。
- 每次实质推进：更新对应 `STATUS.md`、必要时更新 `README.md` 与本表；提交信息带 scope。
- 暂停/放弃的插件保留一行并标 `Paused`/`Dropped` + 原因，不直接删除记录。
