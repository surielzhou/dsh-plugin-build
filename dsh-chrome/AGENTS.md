# dsh-chrome — 局部规则

继承仓库根 [AGENTS.md](../AGENTS.md)；冲突时以根规则为准。本目录的插件相关内容（调研、规格、Wayfinder、代码）都只放在 `dsh-chrome/` 下。

进入本插件时的阅读顺序：[README.md](README.md) → [STATUS.md](STATUS.md) → [Wayfinder map](.scratch/dsh-chrome-bridge/map.md)。

## 评审修复分工（2026-12-27 起）

- Codex 先查 GitHub 所有开放 Issue 及最新复现证据，包括 Gemini 新提的问题。从最新 `main` 建修复分支，补回归测试、记录本地验证，推送分支并在 PR 关联原单。同一根因可共用修复，分别列出验收条件。
- dsh 在待测提交复现、测试，按 Issue 回报提交号、环境、步骤、预期与实测、脱敏证据和未覆盖项。需要重建基线时由 dsh 执行并报告批次。
- Gemini 继续独立评审代码和证据。在原单补充问题，独立问题按根规范开新单。Codex 根据结果在同一分支跟进。待复测和评审期间保留原单，不直接合入 `main`。

## 当前已定范围（用户 2026-12-24 确认）

- 本机自用（macOS，Chrome 159）。初验使用 DSH 0.3.0-rc.5，[2026-12-27 复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8119375031) 使用 0.4.0-rc.1。
- 日常 Chrome 优先（登录态/已开标签），隔离浏览器作后备
- 自研 Chrome MV3 扩展 + 本机桥 + DSH Host 插件，不把现成 provider 当产品主线
- 能力全开：读/交互、上传/下载、history、JS 求值、完整 CDP
- 审批：Codex 式站点 origin + 动作模型
- 首版不做 `@Chrome` 提及、Connected 状态面板、站点权限管理页面

## Wayfinder 约定

- 本地 tracker：`.scratch/dsh-chrome-bridge/`（`map.md`、`issues/NN-slug.md`）。
- 一次会话最多解决一张非 research 票；claim 前先看 `Status` 与 `Blocked by`。
- 收回 research 结果时：在对应 ticket 写 `## Answer`，把 `Status` 改 `resolved`，在地图 `## Decisions so far` 加一行（标题链接 + 一句结论），并清掉 `## Not yet specified` 中已可具体化的部分（变成新票）。
- research 结论放在 `docs/research/`；已接受规格放 `docs/specs/`。

## 每次推进后

必须同步更新 `README.md`（功能）、`STATUS.md`（进度）、根 `PLUGINS.md`（索引行）；提交信息带 scope `dsh-chrome` 并 push。
