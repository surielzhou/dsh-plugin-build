# dsh-chrome — Status

- Last updated: 2026-12-25
- Stage: `Spec`（可开工；目标 `Building`）
- One-liner: 用自研 Chrome 扩展 + 本机桥，为 DSH 做 Codex `@Chrome` 式浏览器能力；当前在 Wayfinder 评估阶段。
- Iteration owner: 当前会话（lead），2026-12-24 起
- Wayfinder map: [.scratch/dsh-chrome-bridge/map.md](.scratch/dsh-chrome-bridge/map.md)

## Current

- Wayfinder 地图已建：1 张 map + 9 张 decision tickets（2 research、6 grilling、1 task）。
- [自研 Chrome 扩展与本地桥方案调研](.scratch/dsh-chrome-bridge/issues/02-chrome-extension-bridge-options.md) **已 resolved**：结论收回 main（[chrome-extension-bridge-options.md](docs/research/chrome-extension-bridge-options.md)），并更新地图 Decisions so far。
- [DSH 接入与审批钩子调研](.scratch/dsh-chrome-bridge/issues/01-dsh-integration-hooks.md) **已 resolved**：全文收回 main（[dsh-integration-hooks.md](docs/research/dsh-integration-hooks.md)）。建议单 Host-only bundle + 原生 `chrome_*` 工具 + `tools/pre-execute` 审批 + `userQuestions` 四选项。
- [本地桥传输、配对与安全](.scratch/dsh-chrome-bridge/issues/04-transport-pairing-security.md) **已 resolved**：按用户要求参考 Codex 本机架构（[codex-chrome-local-evidence.md](docs/research/codex-chrome-local-evidence.md)）定为 native messaging host + UDS（无 TCP、无 6 位配对码）。
- [DSH 接入形态与工具生命周期](.scratch/dsh-chrome-bridge/issues/03-dsh-integration-shape.md) **已 resolved**：主 Session 可见、子 Agent 不可见；共享 bridge + 每 Session 独立 tab；重启/恢复 fail-closed；站点 grant DSH profile 级持久化。
- [扩展控制面与能力开关](.scratch/dsh-chrome-bridge/issues/05-control-surface-capabilities.md) **已 resolved**：CDP 主干（无 content script）+ 核心默认开/高风险默认关 + popup 开关（profile 级）+ 每次确认 + claim/新建 tab 与 Codex 式清理 + 严格站点默认。
- [站点授权与动作审批矩阵](.scratch/dsh-chrome-bridge/issues/06-site-action-approval-model.md) **已 resolved**：标准 origin、Codex 式四选项 + profile 持久 grant、高风险每次确认、`/chrome-sites` 命令、最小结构化审计。
- [Agent 工具面与输出契约](.scratch/dsh-chrome-bridge/issues/07-agent-tool-surface.md) **已 resolved**：9 个工具语义组、a11y snapshot + ref 失效、一次一个动作、高风险始终注册/调用时拒绝、结构化错误 + 写不自动重试。
- [验收场景与首个里程碑切分](.scratch/dsh-chrome-bridge/issues/08-acceptance-milestones.md) **已 resolved**：6 场景、3 里程碑（M1 骨架+只读 → M2 日常交互+生命周期/恢复 → M3 高风险全开）、自动为主 + 手工 UI 证据。
- [汇编并评审可开工规格](.scratch/dsh-chrome-bridge/issues/09-assemble-review-spec.md) **已 resolved**：用户评审通过 [docs/specs/dsh-chrome-bridge.md](docs/specs/dsh-chrome-bridge.md)（396 行，commit `f87acba`）。
- **Wayfinder 完成**：9 张 ticket 全部 resolved；地图无未指定/未决项，规格可开工。

## Done

- [x] 3 份初期调研文档（Codex `@Chrome` 基线、开源生态、DSH browser-use 路线）已迁入本目录 `docs/research/`
- [x] Wayfinder 地图与 9 张票据已建立并提交
- [x] 用户范围决定已记入地图 Notes：自研扩展 + 本机桥；能力全开；Codex 式审批；本机自用；首版不做 `@Chrome` UI
- [x] 本插件目录迁入 `dsh-chrome/`，仓库级规则 [AGENTS.md](../AGENTS.md) / [PLUGINS.md](../PLUGINS.md) 已建立
- [x] [自研 Chrome 扩展与本地桥方案调研](.scratch/dsh-chrome-bridge/issues/02-chrome-extension-bridge-options.md) resolved（research 分支 commit `2f69fcf`；661 行调研报告已收回 main）
- [x] [本地桥传输、配对与安全](.scratch/dsh-chrome-bridge/issues/04-transport-pairing-security.md) resolved：用户确认按 Codex 本机方案 — native messaging host + UDS、`allowed_origins` + 固定扩展 ID、无端口、popup 最小状态、2s 重试一次 + 诊断 + 新绑定
- [x] [DSH 接入与审批钩子调研](.scratch/dsh-chrome-bridge/issues/01-dsh-integration-hooks.md) resolved（research 分支 commit `09b168b`；295 行调研报告已收回 main）
- [x] [DSH 接入形态与工具生命周期](.scratch/dsh-chrome-bridge/issues/03-dsh-integration-shape.md) resolved（用户确认四个问题）
- [x] [扩展控制面与能力开关](.scratch/dsh-chrome-bridge/issues/05-control-surface-capabilities.md) resolved（用户确认五个问题）
- [x] [站点授权与动作审批矩阵](.scratch/dsh-chrome-bridge/issues/06-site-action-approval-model.md) resolved（用户确认五个问题）
- [x] [Agent 工具面与输出契约](.scratch/dsh-chrome-bridge/issues/07-agent-tool-surface.md) resolved（用户确认五个问题）
- [x] [验收场景与首个里程碑切分](.scratch/dsh-chrome-bridge/issues/08-acceptance-milestones.md) resolved（用户确认三件事）
- [x] [汇编并评审可开工规格](.scratch/dsh-chrome-bridge/issues/09-assemble-review-spec.md) resolved；[可开工规格](docs/specs/dsh-chrome-bridge.md) v1.0 获用户评审通过

## Next

1. 进入实现：按规格 M1（骨架 + 只读授权）开始——扩展 + native host + UDS + Host bundle 最短链路、`chrome_tabs`/`chrome_snapshot`、四选项授权、blocklist/revoke、子 Agent 排除、基础审计
2. M1 验收按 S1 / S3 部分 / S4 子 Agent / S6 基础；通过后进入 M2

## Blockers / Decisions needed

- 无外部阻塞；没有待决定项（规格已定稿，剩余是实现前验证任务）。

## Verification

- 目录迁移后相对链接已核对（本会话内 link check 通过）。
- research 02 已产出 661 行报告（回收自 `research/chrome-extension-bridge` commit `2f69fcf`），但全部为文档调研，**尚未运行验证**。
- Codex 本机架构证据为只读检查（Codex 插件 26.1218.51550 的 manifest、进程/socket、插件文档；[codex-chrome-local-evidence.md](docs/research/codex-chrome-local-evidence.md)），未对 Codex 做运行行为测试。
- DSH 接入/审批钩子研究为文档+源码+`cordis_inspect` 结论（`dsh-v0.3.0-rc.5` tag / npm tarball），未做实机 PoC。
- 尚无任何可安装组件，功能验收尚未开始；未验证项：DSH 审批钩子/生命周期/审批卡的实际运行行为，扩展/桥方案实际行为（未实测）。
- 规格链接检查：全仓相对链接 0 broken（2026-12-25）。规格草案经用户评审确认，无新增待决定项。
