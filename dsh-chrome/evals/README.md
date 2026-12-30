# dsh-chrome 评估案例

下一阶段的评估案例根目录（[wayfinder map](../.scratch/dsh-chrome-evaluation/map.md)）。

- `cases/<case-id>/case.json`：kind 为 `script`（L1）或 `agent`（L2/L3）；可带 fixture 和 `assert.mjs`。case id 用稳定 slug，case 有 `version`。
- [casesets/v31.json](casesets/v31.json) 为当前清单。用例文件与清单一起校验。复现 v11 至 v30 时使用[历史提交与 L1 批次](../STATUS.md#verification)中的对应版本。
- `reports/` 仅保存脱敏摘要。#42 在 `345eebd` 通过 [baseline-v22](reports/baseline-v22.md)（58/58）。#98 在 `11ed235` 和 `38d6af5` 分别通过 [baseline-v26](reports/baseline-v26.md) 和 [baseline-v27](reports/baseline-v27.md)（均 63/63）。[实际可用工具变动](experiments/form-v2/README.md)影响成本对照。`73fe786` 通过 [baseline-v28](reports/baseline-v28.md) 63/63。v31 以 `2a8f071` 的 `baseline-v32` 为对照，性能修复单列 `candidate-v32`，使用相同清单和驱动。
- `runs/`：原始 DSH session trace / 截图，仅本地保存、gitignored。
- `METRICS.md`：指标、hard gate、报告 JSON/Markdown 口径
- `GLOSSARY.md`：评估术语（Case / Caseset / Run / Hard gate 等）
- `BASELINE.md`：baseline 运行矩阵、优化目标（-20% tokens）与 guardrail / 验收规则
- `RUNNER.md`：headless 运行器、专用 eval profile、session trace 与 audit 的采集/join 契约
- `FRICTION.md`：四类 E2E 摩擦归因、UI 子 Agent=0 与 E2E p50 次目标
- [人工验收](MANUAL-ACCEPTANCE.md) 单独验证站点授权和高风险审批，本分支尚未实测。
- [表单专项](FORM-BENCHMARK.md)独立验证真实 Agent 表单操作，按决策轮数和任务结果判定。[首批实测](experiments/form-v1/README.md)未通过。[form-v2 实测](experiments/form-v2/README.md)向导通过，双勾选仍有额外复核。[form-v3 实测](experiments/form-v3/README.md)两次采用均无额外复核，另一次回到单步。新候选使用 form-v7，默认 C/D 36 次，混合控件与交互任务各另测 6 次。
- [跨组件对照](INTERACTION-BENCHMARK.md)独立跑普通字段、真实框架、未适配编辑区、延迟目标和绘图区，分开报告正确写入、安全停止、误写和耗时。
- [本轮复测清单](REVIEW-WAVE-5.md) 覆盖 #95 及历史回归。另见[表单对照](FORM-E2E.md)和[跨模块评审](REVIEW-LIFECYCLE.md)。
- `runner/`：`run.mjs`（caseset / 单 case）、`report.mjs`（从 run summary 生成摘要）、`trace.mjs`（trace 解析/断言）、`replay.mjs`（离线重放已归档的 Agent 会话）、`eval-profile.patch.yml`（本地 eval overlay）

共 33 条用例，含 18 条 L1、7 条 `positive_browser_execution`、2 条 `permission_boundary` 和 6 条 negative。正式批次中 L1 各跑一次，Agent 各跑三次，共 63 次。

[PR #98](https://github.com/surielzhou/dsh-plugin-build/pull/98) 的 #116、#113 使用[指定候选](../STATUS.md#verification)。保留 `2a8f071` 的 smoke-v31、baseline-v32 和 [form-v7](FORM-BENCHMARK.md) 原批次，已启动的批次按原版本跑完。以下命令用于优化后的候选，单独留存其 smoke-v31-perf、candidate-v32 及 form-v7 的 C/D、`mixed` 和 `interaction`。每批的插件、runner、加载路径和工作树都要匹配。

[分页任务](cases/agent-fixture-cursor/case.json)要求认领自己新建的标签，以 500 字符为限续读[两段文本](../test/fixtures/cursor.html)，报告首尾代码。清单 v31 只允许一次快照起始请求，重复取首段会失败。正式批次共 168 条 Agent 断言。任何一次 Chrome 工具的 `INVALID_TOOL_OUTPUT` 都会使该运行失败。

从 `dsh-chrome/` 运行。第一条命令使用本机 DSH 0.4.0-rc.1 的加载器和 peer 包，在临时目录检查清单、补丁和九个工具注册。预期输出 `DSH_BUNDLE_OK` 和 `HOST_ACTIONS_OK`。此检查独立于 18 条 L1，无需启动 Chrome 或改动现有 profile。 加载器接口若有变化，需单独核对这条可选检查的适配情况。

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/host-actions.test.mjs --installed-dsh
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --validate --caseset v31
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v31 --only-bucket l1_script --label smoke-l1
```

盲测反馈 #108–115 的定向检查可单独运行。第一条只执行 Host 回归，用模拟传输检查权限和导航。第二条使用临时 Chrome 与本地页面，覆盖组合框、遮挡、同源跳转、编辑器、抽屉和自动等待。更完整的命令见[表单专项](FORM-BENCHMARK.md)。其余三项分别检查文本、截图交互和动态目标。均不另计入 63 次正式运行。

```bash
node test/host-actions.test.mjs --blind-only
node test/form-e2e.mjs --blind
node test/form-e2e.mjs --text-ops
node test/form-e2e.mjs --visual-ops
node test/form-e2e.mjs --dynamic
```

另用 `node evals/runner/blind-benchmark.mjs` 对比 #108–113 的六个本地样例。[对照脚本](runner/blind-benchmark.mjs)为 `31fd55a` 和本轮候选加载相同夹具，三对交替运行，每组 18 个结果。该历史版本对照独立于同提交的 form-v7 C/D，不能用来推断模型调用或审批成本。

以下由 dsh 按 [RUNNER.md](RUNNER.md) 核对真实 bundle、独立评测 profile 的加载路径和扩展开关。按单桥约束临时停用桌面桥，完成后恢复。小红书 smoke 须通过且 `chromeToolCalls > 0`。若插件被跳过或未加载，停止并记录环境问题。全量 smoke 通过后再采集正式批次。

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --case agent-web-xhs-xinzhongshi --caseset v31 --label smoke-xhs-v31-perf --require-clean
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --case agent-fixture-cursor --caseset v31 --label smoke-cursor-v31-perf --require-clean
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v31 --label smoke-v31-perf --require-clean
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/report.mjs --label smoke-v31-perf
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs --caseset v31 --label candidate-v32 --repeats 3 --require-clean
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/report.mjs --label candidate-v32
```

按 [BASELINE.md](BASELINE.md#记录与复核) 保存同一批次的 JSON、Markdown 和 [Verification 记录](../STATUS.md#verification)，不要提交原始会话。L1 也应记录提交、清单和批次，按 `report.mjs --label <label> --batch <batchId>` 生成可回查的摘要。`runs/` 只存在于运行该命令的检出目录。

[外部盲评的隔离对照](BLIND-BENCHMARK.md)独立运行，覆盖 #108–#113 六项操作，另测 Host 边界。

## 正式配对检查

若缺基线，在 `2a8f071` 干净检出按该版说明采集。候选在相同清单、模型、预设、审批和工具定义下按上方步骤运行。每边先用 `report.mjs --label <标签> --batch <批次号>` 保存独立单批报告，保留各自检出下的 `runs/`。以下命令只读，目录参数缺省为本检出的 `evals/runs/`。

```bash
node evals/runner/release-check.mjs \
  --baseline evals/reports/baseline-v32.json --baseline-runs "$BASELINE_RUNS" \
  --candidate evals/reports/candidate-v32.json --candidate-runs "$CANDIDATE_RUNS"
```

[检查器](runner/release-check.mjs)先回放两边原件。按清单顺序核对每个脚本和每个 Agent 的三次运行，核实实际任务、系统消息、工具完整定义、运行时模型、提交、会话与审计。仅允许可追溯到首次基础设施错误的一次重试。v31 每边应有 63 次有效运行和 168 条 Agent 断言。脚本只核对归档中的路径、超时和退出结果。不同提交才能评估版本改善，同提交重复运行可用于稳定性分析和[专项对照](FORM-BENCHMARK.md)。

| 退出码 | 结果 | 处理 |
|---|---|---|
| 2 | `blocked` | 清单、输入、采集或可比性不足。核对两份未配对的报告与原始目录，禁止用旧批次、单次 smoke 或部分成功案例补齐。 |
| 1 | `failed` | 已取得可比较结果，至少一项[正式门槛](BASELINE.md#优化目标与-guardrail)未过。按 `gates` 定位，保留失败证据。 |
| 0 | `automatic_pass` | 两边全通过，七项正向任务均有证据，token 与等权 E2E p50 比值均 ≤0.80，权限与其余护栏通过。继续核对专项、现场授权与独立评审。 |

输出只含汇总、指纹和固定原因。`grantStateCompared: false` 表示离线只能核对运行端记录的状态比较标志和可回放的权限证据。实际授权前后状态、浏览器开关、人工审批与专项采用率仍由 dsh 单列，Gemini 复核。仅有基线、两份不同定义的专项、或同一提交的开关对照均不能据此开放批量。

## 单批回放

用 [replay.mjs](runner/replay.mjs) 只读核对未配对的单批报告。默认读取 `evals/reports/` 和 `evals/runs/`，跨检出时用 `--reports <报告目录>`、`--runs <原始运行目录>` 指定位置。清单和 Agent 用例从运行回放器的检出读取。

- `mdReport` 和回放均限 schemaVersion 1。更早的 `baseline.json`、`smoke-all.json` 只保留原始记录。回放还需要有效清单、含 Agent 会话的完整单批报告、每条运行的 `metadata.json` 与 `summary.json`、Agent 原始会话和审计。核对各层的提交、清洁状态、加载来源、批次、用例和分桶。L1 依据摘要中的退出码和超时标志核对结果，预检模型不当作 Agent 实测。
- Agent 逐条核对会话、终态、审计会话编号、缺失及多余审计的调用编号、数据缺口和运行配置，重算断言、可回查的权限指标、结果、工具次数、耗时和 token，再由运行摘要重建逐条记录及总表。
- #90 修复改变了两条历史判分。对 `baseline-v19` 执行严格回放会在 GitHub r1 报 `assertionFailures mismatch` 并非零退出。对照原判分时使用 `c2b07a6` 的回放器。保留原始报告和失败记录，`baseline-v20` 的 42 个 Agent 会话均未续读。
- 当前检出已回放 baseline-v7 至 v16 及 v18、v20、v21、v22、v26、v27、v28。回放 baseline-v21 时使用[旧版分页用例](cases/agent-fixture-cursor/case.v1.json)，仍按原清单校验哈希。v2 至 v5 缺少 `preset` 或 `toolSettings`，不支持核对。v6 的 Wikipedia 用例哈希已变，须用与当时清单匹配的用例。仅指定其他报告和原始目录不能解决用例差异。

归档若含 `infra_error`，现场基础设施状态无法由会话还原。用量不全时也无法完整核对 token。两类批次明确报不支持，非零退出。清单缺失、子会话不可读、没有 Agent 会话、字段不一致或批次未全通过也非零退出。`archiveMatched: true` 仅表示可核验字段一致。授权前后快照未保存，`grantStateCompared: false` 表示无法独立验证授权变更。完整权限结论须查看原批次报告。

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/replay.mjs --label baseline-v21
```

指标定义见 [指标与报告口径](../.scratch/dsh-chrome-evaluation/issues/04-metrics-and-report.md)，运行器见 [评估运行器与 trace 采集契约](../.scratch/dsh-chrome-evaluation/issues/06-eval-runner-and-trace-capture.md)。
