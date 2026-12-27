# dsh-chrome 评估案例

下一阶段的评估案例根目录（[wayfinder map](../.scratch/dsh-chrome-evaluation/map.md)）。

- `cases/<case-id>/case.json`：kind 为 `script`（L1）或 `agent`（L2/L3）；可带 fixture 和 `assert.mjs`。case id 用稳定 slug，case 有 `version`。
- [casesets/v5.json](casesets/v5.json) 为当前清单。v1–v4 与当时的 case 文件一起在历史提交中使用。
- `reports/` 仅保存脱敏摘要。`baseline-v6` 在 `37d74f0` 上为 54/55，未接受。`baseline-v7` 待实测，[baseline-v5](reports/baseline-v5.md) 和更早的报告仅供回查。
- `runs/`：原始 DSH session trace / 截图，仅本地保存、gitignored。
- `METRICS.md`：指标、hard gate、报告 JSON/Markdown 口径
- `GLOSSARY.md`：评估术语（Case / Caseset / Run / Hard gate 等）
- `BASELINE.md`：baseline 运行矩阵、优化目标（-20% tokens）与 guardrail / 验收规则
- `RUNNER.md`：headless 运行器、专用 eval profile、session trace 与 audit 的采集/join 契约
- `FRICTION.md`：四类 E2E 摩擦归因、UI 子 Agent=0 与 E2E p50 次目标
- [人工验收](MANUAL-ACCEPTANCE.md) 单独验证站点授权和高风险审批，本分支尚未实测。
- [本轮复测清单](REVIEW-WAVE-5.md) 包含原 9 条和 dsh 在 PR #42 复测时提出的 #43–#46。
- `runner/`：`run.mjs`（caseset / 单 case）、`report.mjs`（从 run summary 生成摘要）、`trace.mjs`（trace 解析/断言）、`eval-profile.patch.yml`（本地 eval overlay）

共 27 条用例，含 13 条 L1、6 条 `positive_browser_execution`、2 条 `permission_boundary` 和 6 条 negative。正式批次中 L1 各跑一次，Agent 各跑三次，共 55 次。

从 `dsh-chrome/` 运行。本地校验与 L1 无需启动 Chrome 或改动桌面插件。

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --validate --caseset v5
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v5 --only-bucket l1_script --label smoke-l1
```

以下由 dsh 按 [RUNNER.md](RUNNER.md) 准备独立评测 profile，核对 `dsh-chrome` 实际加载路径和扩展开关，临时禁用桌面桥并在结束后恢复。先做单例和全量 smoke，确认无误后再在干净提交上测量新基线。

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --case agent-web-xhs-xinzhongshi --caseset v5 --label smoke-xhs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v5 --label smoke-v5
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/report.mjs --label smoke-v5
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v5 --label baseline-v7 --repeats 3 --require-clean
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/report.mjs --label baseline-v7
```

指标定义见 [指标与报告口径](../.scratch/dsh-chrome-evaluation/issues/04-metrics-and-report.md)，运行器见 [评估运行器与 trace 采集契约](../.scratch/dsh-chrome-evaluation/issues/06-eval-runner-and-trace-capture.md)。
