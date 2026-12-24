# dsh-chrome — Status

- Last updated: 2026-12-24
- Stage: `Research`（目标 `Spec`）
- One-liner: 用自研 Chrome 扩展 + 本机桥，为 DSH 做 Codex `@Chrome` 式浏览器能力；当前在 Wayfinder 评估阶段。
- Iteration owner: 当前会话（lead），2026-12-24 起
- Wayfinder map: [.scratch/dsh-chrome-bridge/map.md](.scratch/dsh-chrome-bridge/map.md)

## Current

- Wayfinder 地图已建：1 张 map + 9 张 decision tickets（2 research、6 grilling、1 task）。
- [自研 Chrome 扩展与本地桥方案调研](.scratch/dsh-chrome-bridge/issues/02-chrome-extension-bridge-options.md) **已 resolved**：结论收回 main（[chrome-extension-bridge-options.md](docs/research/chrome-extension-bridge-options.md)），并更新地图 Decisions so far。
- [DSH 接入与审批钩子调研](.scratch/dsh-chrome-bridge/issues/01-dsh-integration-hooks.md) 仍在 `research/dsh-integration-hooks` 一次性分支调研中。
- [本地桥传输、配对与安全](.scratch/dsh-chrome-bridge/issues/04-transport-pairing-security.md) **已 resolved**：按用户要求参考 Codex 本机架构（[codex-chrome-local-evidence.md](docs/research/codex-chrome-local-evidence.md)）定为 native messaging host + UDS（无 TCP、无 6 位配对码）。
- 下一张 frontier 票 [扩展控制面与能力开关](.scratch/dsh-chrome-bridge/issues/05-control-surface-capabilities.md) 已解锁、未 claim；按 Wayfinder 规则本会话已解决一张非 research 票（04），留待下一次推进。

## Done

- [x] 3 份初期调研文档（Codex `@Chrome` 基线、开源生态、DSH browser-use 路线）已迁入本目录 `docs/research/`
- [x] Wayfinder 地图与 9 张票据已建立并提交
- [x] 用户范围决定已记入地图 Notes：自研扩展 + 本机桥；能力全开；Codex 式审批；本机自用；首版不做 `@Chrome` UI
- [x] 本插件目录迁入 `dsh-chrome/`，仓库级规则 [AGENTS.md](../AGENTS.md) / [PLUGINS.md](../PLUGINS.md) 已建立
- [x] [自研 Chrome 扩展与本地桥方案调研](.scratch/dsh-chrome-bridge/issues/02-chrome-extension-bridge-options.md) resolved（research 分支 commit `2f69fcf`；661 行调研报告已收回 main）
- [x] [本地桥传输、配对与安全](.scratch/dsh-chrome-bridge/issues/04-transport-pairing-security.md) resolved：用户确认按 Codex 本机方案 — native messaging host + UDS、`allowed_origins` + 固定扩展 ID、无端口、popup 最小状态、2s 重试一次 + 诊断 + 新绑定

## Next

1. 等 [DSH 接入与审批钩子调研](.scratch/dsh-chrome-bridge/issues/01-dsh-integration-hooks.md) 回来：在 ticket 写 Answer、改 resolved、更新地图并解锁后续票
2. 下一次会话先 claim 并 grilling [扩展控制面与能力开关](.scratch/dsh-chrome-bridge/issues/05-control-surface-capabilities.md)：基于 research 02 的权限/能力矩阵，确认 CDP 控制面与能力开关（含 history/downloads/cookie/完整 CDP/attach 生命周期）
3. 继续 frontier：待 01 回来解锁 03/06，再做 07/08 → `汇编并评审可开工规格`，产出 `docs/specs/dsh-chrome-bridge.md`（暂定）

## Blockers / Decisions needed

- 无外部阻塞；等 [DSH 接入与审批钩子调研](.scratch/dsh-chrome-bridge/issues/01-dsh-integration-hooks.md) 回来以解锁 03/06 等后续票。

## Verification

- 目录迁移后相对链接已核对（本会话内 link check 通过）。
- research 02 已产出 661 行报告（回收自 `research/chrome-extension-bridge` commit `2f69fcf`），但全部为文档调研，**尚未运行验证**。
- Codex 本机架构证据为只读检查（Codex 插件 26.1218.51550 的 manifest、进程/socket、插件文档；[codex-chrome-local-evidence.md](docs/research/codex-chrome-local-evidence.md)），未对 Codex 做运行行为测试。
- 尚无任何可安装组件，功能验收尚未开始；未验证项：DSH 审批钩子能力（等 01 research）、扩展/桥方案实际行为（未实测）。
