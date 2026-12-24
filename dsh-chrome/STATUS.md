# dsh-chrome — Status

- Last updated: 2026-12-24
- Stage: `Research`（目标 `Spec`）
- One-liner: 用自研 Chrome 扩展 + 本机桥，为 DSH 做 Codex `@Chrome` 式浏览器能力；当前在 Wayfinder 评估阶段。
- Iteration owner: 当前会话（lead），2026-12-24 起
- Wayfinder map: [.scratch/dsh-chrome-bridge/map.md](.scratch/dsh-chrome-bridge/map.md)

## Current

- Wayfinder 地图已建：1 张 map + 9 张 decision tickets（2 research、6 grilling、1 task）。
- 2 张 research 票已 claim，正在 `research/dsh-integration-hooks`、`research/chrome-extension-bridge` 一次性分支上调研（未合并 main）：
  - [DSH 接入与审批钩子调研](.scratch/dsh-chrome-bridge/issues/01-dsh-integration-hooks.md)
  - [自研 Chrome 扩展与本地桥方案调研](.scratch/dsh-chrome-bridge/issues/02-chrome-extension-bridge-options.md)

## Done

- [x] 3 份初期调研文档（Codex `@Chrome` 基线、开源生态、DSH browser-use 路线）已迁入本目录 `docs/research/`
- [x] Wayfinder 地图与 9 张票据已建立并提交
- [x] 用户范围决定已记入地图 Notes：自研扩展 + 本机桥；能力全开；Codex 式审批；本机自用；首版不做 `@Chrome` UI
- [x] 本插件目录迁入 `dsh-chrome/`，仓库级规则 [AGENTS.md](../AGENTS.md) / [PLUGINS.md](../PLUGINS.md) 已建立

## Next

1. 收回两份 research 的结论，更新对应 ticket（Answer/Status resolved）与地图 Decisions so far
2. 按 frontier 顺序做 grilling：`DSH 接入形态与工具生命周期`、`本地桥传输、配对与安全`、`扩展控制面与能力开关` → …
3. 全部决策收敛后执行 `汇编并评审可开工规格`，产出 `docs/specs/dsh-chrome-bridge.md`（暂定）

## Blockers / Decisions needed

- 无外部阻塞；等两张 research 票回来以解除后续 grilling 的 blocked。

## Verification

- 目录迁移后需确认相对链接有效（本会话内核对）。
- 尚无任何可安装组件，功能验收尚未开始；未验证项：DSH 审批钩子能力、扩展/桥选型可行性均待 research 结论。
