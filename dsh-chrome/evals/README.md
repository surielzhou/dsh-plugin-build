# dsh-chrome 评估案例

下一阶段的评估案例根目录（[wayfinder map](../.scratch/dsh-chrome-evaluation/map.md)）。

- `cases/<case-id>/case.json`：kind 为 `script`（L1）或 `agent`（L2/L3）；可带 fixture 和 `assert.mjs`。case id 用稳定 slug，case 有 `version`。
- `casesets/v2.json`：当前 case 集（25 条，11 L1；改内容就升版本；v1 保留历史）。
- `reports/`：可入库的 smoke / baseline-v4 / 候选摘要报告（baseline-v4 是当前基线；baseline-v1–v3 历史）。
- `runs/`：原始 DSH session trace / 截图，仅本地保存、gitignored。
- `METRICS.md`：指标、hard gate、报告 JSON/Markdown 口径
- `GLOSSARY.md`：评估术语（Case / Caseset / Run / Hard gate 等）
- `BASELINE.md`：baseline 运行矩阵、优化目标（-20% tokens）与 guardrail / 验收规则
- `RUNNER.md`：headless 运行器、专用 eval profile、session trace 与 audit 的采集/join 契约
- `FRICTION.md`：四类 E2E 摩擦归因、UI 子 Agent=0 与 E2E p50 次目标
- `MANUAL-ACCEPTANCE.md`：人工站点授权/高风险审批验收记录（baseline-v4 尚未执行，标 unverified）
- `REVIEW-WAVE-5.md`：review wave 5（#32–#40 + reopened #10/#18/#20/#23/#28）triage、优先级与验收边界
- `runner/`：`run.mjs`（caseset / 单 case）、`report.mjs`（从 run summary 生成摘要）、`trace.mjs`（trace 解析/断言）、`eval-profile.patch.yml`（本地 eval overlay）

已实现 `casesets/v2.json`：25 条（11 L1 script + 6 `positive_browser_execution` + 2 `permission_boundary` + 6 negative）；结构化 JSON assertion 为主；真实站点 infra 错误与功能失败分开；baseline-v4 53/53 pass，报告见 [reports/baseline-v4.md](reports/baseline-v4.md)（v1/v2/v3 历史）。

入口示例（需按 [RUNNER.md](RUNNER.md) 先临时禁用桌面 `include:dsh-chrome`）：

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --validate
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v2 --label smoke
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/report.mjs --label smoke
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --case agent-web-xhs-xinzhongshi --caseset v2 --label smoke
```

指标定义见 [指标与报告口径](../.scratch/dsh-chrome-evaluation/issues/04-metrics-and-report.md)，运行器见 [评估运行器与 trace 采集契约](../.scratch/dsh-chrome-evaluation/issues/06-eval-runner-and-trace-capture.md)。
