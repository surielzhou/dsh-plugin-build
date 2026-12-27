# dsh-chrome 评估案例

下一阶段的评估案例根目录（[wayfinder map](../.scratch/dsh-chrome-evaluation/map.md)）。

- `cases/<case-id>/case.json`：kind 为 `script`（L1）或 `agent`（L2/L3）；可带 fixture 和 `assert.mjs`。case id 用稳定 slug，case 有 `version`。
- [casesets/v12.json](casesets/v12.json) 为当前清单。v1–v11 与当时的 case 文件一起在历史提交中使用。
- `reports/` 仅保存脱敏摘要。最近实测为 [`8da2b2f` 的 baseline-v12](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8121706051)，使用 caseset v11，55/55 通过。[归档说明](reports/baseline-v12.md) 记录了工具集差异，不能和前几批配对计算成本降幅。当前清单的 `baseline-v13` 待测。
- `runs/`：原始 DSH session trace / 截图，仅本地保存、gitignored。
- `METRICS.md`：指标、hard gate、报告 JSON/Markdown 口径
- `GLOSSARY.md`：评估术语（Case / Caseset / Run / Hard gate 等）
- `BASELINE.md`：baseline 运行矩阵、优化目标（-20% tokens）与 guardrail / 验收规则
- `RUNNER.md`：headless 运行器、专用 eval profile、session trace 与 audit 的采集/join 契约
- `FRICTION.md`：四类 E2E 摩擦归因、UI 子 Agent=0 与 E2E p50 次目标
- [人工验收](MANUAL-ACCEPTANCE.md) 单独验证站点授权和高风险审批，本分支尚未实测。
- [本轮复测清单](REVIEW-WAVE-5.md) 覆盖重新认领时的导航、快照替换、取消与授权审计（#60、#61），以及实测报告和记录核对（#62）。
- `runner/`：`run.mjs`（caseset / 单 case）、`report.mjs`（从 run summary 生成摘要）、`trace.mjs`（trace 解析/断言）、`eval-profile.patch.yml`（本地 eval overlay）

共 27 条用例，含 13 条 L1、6 条 `positive_browser_execution`、2 条 `permission_boundary` 和 6 条 negative。正式批次中 L1 各跑一次，Agent 各跑三次，共 55 次。

从 `dsh-chrome/` 运行。第一条命令使用本机 DSH 0.4.0-rc.1 的加载器和 peer 包，在临时目录检查清单、补丁和九个工具注册。预期输出 `DSH_BUNDLE_OK` 和 `HOST_ACTIONS_OK`。此检查独立于 13 条 L1，无需启动 Chrome 或改动现有 profile。 加载器接口若有变化，需单独核对这条可选检查的适配情况。

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/host-actions.test.mjs --installed-dsh
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --validate --caseset v12
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v12 --only-bucket l1_script --label smoke-l1
```

以下由 dsh 按 [RUNNER.md](RUNNER.md) 核对真实 bundle、独立评测 profile 的加载路径和扩展开关。按单桥约束临时停用桌面桥，完成后恢复。小红书 smoke 须通过且 `chromeToolCalls > 0`。若插件被跳过或未加载，停止并记录环境问题。全量 smoke 通过后再采集正式基线。

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --case agent-web-xhs-xinzhongshi --caseset v12 --label smoke-xhs-v12 --require-clean
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v12 --label smoke-v12 --require-clean
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/report.mjs --label smoke-v12
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v12 --label baseline-v13 --repeats 3 --require-clean
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/report.mjs --label baseline-v13
```

按 [BASELINE.md](BASELINE.md#记录与复核) 保存同一批次的 JSON、Markdown 和 [Verification 记录](../STATUS.md#verification)，不要提交原始会话。

指标定义见 [指标与报告口径](../.scratch/dsh-chrome-evaluation/issues/04-metrics-and-report.md)，运行器见 [评估运行器与 trace 采集契约](../.scratch/dsh-chrome-evaluation/issues/06-eval-runner-and-trace-capture.md)。
