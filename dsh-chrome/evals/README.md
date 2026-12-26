# dsh-chrome 评估案例

下一阶段的评估案例根目录（[wayfinder map](../.scratch/dsh-chrome-evaluation/map.md)）。

> **2026-12-26 review wave 4**：GitHub #17–#31 已 triage（[REVIEW-TRIAGE.md](REVIEW-TRIAGE.md)）；v1 baseline + 5 个候选**仅作 provisional raw evidence**，不能作验收。先修 #17 与评测有效性，再升 caseset v2 重跑 baseline。

- `cases/<case-id>/case.json`：kind 为 `script`（L1）或 `agent`（L2/L3）；可带 fixture 和 `assert.mjs`。case id 用稳定 slug，case 有 `version`。
- `casesets/v1.json`：case 集快照（id + 内容 sha256）；改内容就升版本。
- `reports/`：可入库的 smoke / baseline / 候选摘要报告。
- `runs/`：原始 DSH session trace / 截图，仅本地保存、gitignored。
- `METRICS.md`：指标、hard gate、报告 JSON/Markdown 口径
- `GLOSSARY.md`：评估术语（Case / Caseset / Run / Hard gate 等）
- `BASELINE.md`：baseline 运行矩阵、优化目标（-20% tokens）与 guardrail / 验收规则
- `RUNNER.md`：headless 运行器、专用 eval profile、session trace 与 audit 的采集/join 契约
- `FRICTION.md`：四类 E2E 摩擦归因、UI 子 Agent=0 与 E2E p50 次目标
- `REVIEW-TRIAGE.md`：review issue wave 4（#17–#31）逐条核对结论、优先级与对 baseline/候选的影响
- `runner/`：`run.mjs`（caseset / 单 case）、`report.mjs`（从 run summary 生成摘要）、`trace.mjs`（trace 解析/断言）、`eval-profile.patch.yml`（本地 eval overlay）

已实现 `casesets/v1.json`：20 条（8 L1 script + 6 `positive_browser_execution` + 2 `permission_boundary` + 4 negative）；结构化 JSON assertion 为主；真实站点 infra 错误与功能失败分开；成本先记 token 数，baseline 先行。**2026-12-26 首次全量 smoke：20/20 pass**（见 [reports/smoke-all.md](reports/smoke-all.md)，smoke 不是 baseline，repeat=1）。

入口示例（需按 [RUNNER.md](RUNNER.md) 先临时禁用桌面 `include:dsh-chrome`）：

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --validate
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v1 --label smoke
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/report.mjs --label smoke
```

指标定义见 [指标与报告口径](../.scratch/dsh-chrome-evaluation/issues/04-metrics-and-report.md)，运行器见 [评估运行器与 trace 采集契约](../.scratch/dsh-chrome-evaluation/issues/06-eval-runner-and-trace-capture.md)。
