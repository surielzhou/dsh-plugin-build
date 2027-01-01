# 同页表单专项 form-v8

同一干净候选内比较单步和批次。C 显式设置 `experimentalBatch: false`，D 使用默认配置。两组接受相同的任务和系统提示，模型自主选择动作。默认六场景 36 次，另跑 `mixed`、`interaction`、`dynamic` 各 6 次。正式评测使用清单 v32 的 `baseline-v33`。保留 v31 / form-v7 旧批次，用原驱动回放。

[PR #98](https://github.com/surielzhou/dsh-plugin-build/pull/98) 新增盲测反馈 #108–115 的定向检查及[指标](METRICS.md#表单专项form-v8)。v6 的驱动指纹纳入报告程序。C 组若出现批量调用，仅接受有明确预检拒绝证据的记录。遮挡任务须恰好一次点击尝试，工具错误与终态审计都要是 `OBSCURED`。若通过批次点击，最终回执只能有一项 `failed` 且 `dispatched:false`。

[原始五批的逐对复算](experiments/decision-benefit/README.md)补充同一重复序号的决策差和耗时、token 比值。下一版的[分层统计](../.scratch/dsh-chrome-architecture/architecture.md#怎样分别判断可用采用和省轮)及[按场景验收](../.scratch/dsh-chrome-architecture/architecture.md#对照和决策轮次)仍是设计，当前 v8 驱动和历史门槛不变。

## 通用交互专项

`--cases interaction` 单独运行 C/D 各三次，限时 300 秒。仅把 Note 最后一个 blue 改为 violet，展开选项，点击延迟出现的 Preview。核对编辑次数、预览、相邻字段和错误写入。先清空再恢复也失败。两组使用同一任务，不限定调用路径。局部编辑允许逐步删短末词再输入。此批与 `mixed`、`dynamic`、默认 36 项分开报告。另有不调用模型的[跨组件隔离对照](INTERACTION-BENCHMARK.md)。

`--cases dynamic` 沿用相同页面，保持输入不变，只展开与预览。输入、误点、重复操作或错误预览均失败。核对 `dynamicRuns`、`dynamicPassedRuns`、`wrongTargets` 与操作轮次。对照 `interaction` 的 `replaceRuns`、`replacePassedRuns`、`wrongInputRuns`，区分局部编辑和依赖控件的失败。两项业务提示均不含工具解法。

默认六场景按任务列出 C/D 的错误和恢复、重取、额外观察、调用、决策、令牌和耗时。`keyboard` 单独检查含 Enter 的被拒计划，`fields` 检查多次 `fill`，`async` 检查列表是否重复展开。双勾选仍要求全量 D 三次都在两轮内完成且通过页面与审计核验。

## 既往结果

[`1d7f592` 的 form-v8 实测与复算](experiments/form-v8/README.md)共 5 批 60 个会话。六场景全量页面 36/36，综合 35/36。混合、交互和动态专项各 6/6。D 组在全量中采用的批次均为双勾选。通用 steps 在混合专项用过 2/3 次，在交互专项用过 1/3 次，动态定位仍未自然采用。与旧版比较时需区分编辑判定变化。下一轮的[评测设计草案](../.scratch/dsh-chrome-architecture/architecture.md#92-建议的评测矩阵)另列自然采用、受控执行和安全停止。

`4014582` 的 `form-v7-1798682421716-13310` 用原驱动回放为 0/6，C、D 都是 0/3。5 次有 `wrong_input`，另 1 次重开页面并打乱顺序。D 的动态定位尝试为 0/3，C → D 调用 80 → 106，E2E 221.260 → 389.631 秒。D1 超时，D 组令牌总量缺失。C3 和 D1 均重开页面，D2 的 `selectText + type` 导致追加，D3 遇到局部选区粘贴拒绝。旧判定与新判定不同，保留原结果。 同版默认六场景 36/36，混合任务 6/6，双勾选门槛通过。旧版结果见[原始批次编号与对照](../STATUS.md#verification)。

[form-v3 实测](experiments/form-v3/README.md)全量成功 36/36，D 双勾选 2/4/2 轮。v4 沿用任务及每次至多两轮的门槛。D 的精简快照可显示两项的分组提示。两组均限制动作后局部读取超时，完整报告新增 `groupTotals`。按组核对最慢记录和 `reads.partialTimeout`，同时保留每次超时和恢复证据。

[form-v2 实测](experiments/form-v2/README.md)全量 36/36，D 双勾选三次自然采用，但操作阶段为 3、4、3 轮。v3 保留任务与判定门槛，补充跨 DOM 与 AX 的核实结果、失败调用审计和运行环境核对。只在 D 显式开启候选。

[首批真实对照](experiments/form-v1/README.md)中，向导 0/12，D 组双勾选采用 1/3，两轮门槛未通过。v2 保留相同的成功标准，页面和各组任务均明确要求在独立日期文本框按一次 Enter 并核对确认值。重新编辑撤销确认，日期未确认时不能保存。D 组的动作说明提示双勾选，完成并核实两项目标时返回核实结果。默认开关仍关闭。

[开发计划](../docs/research/batch-execution-plan.md) · [正式基线](BASELINE.md) · [工具调用对照](FORM-E2E.md)

四步向导与六个局部场景使用本地合成数据。浏览器发出有序事件和末帧，收集端按本次运行唯一地址核对初态、输入顺序、选项、保存值、次数和提交。重开页面、缺帧、重复保存或假成功均失败。遮挡用例还要在同一次点击的工具结果中找到 `OBSCURED`。结果只归档计数和固定原因。原始会话、截图和带有本机路径的元数据留在被忽略的 `runs/`。

## 先核对采集器和脚本对照

在 `dsh-chrome/` 执行以下命令。使用临时无扩展 Chrome，回环页只在测试进程中授权，不接触日常标签。

```bash
node test/host-actions.test.mjs --blind-only
node test/form-e2e.mjs --blind
node test/form-e2e.mjs --oracle
node test/form-e2e.mjs --plan
node test/form-e2e.mjs --batch --pairs=3
node test/form-e2e.mjs --pairs=1
```

`--blind-only` 只检查 Host，审批响应和浏览器传输均由测试提供。浏览器检查 `--blind` 可追加 `--case=choices`、`--case=navigation`、`--case=editor` 或 `--case=spa` 单独定位问题。编辑器测试使用合成的模型接口。SPA 页模拟 480 个历史字段、分两次出现的抽屉和延迟回显，核对操作后观察、作用域读取及同文档变化后的冻结续读。这些结果只证明相应合成场景，未验证真实站点和实际审批交互。

### form-v4 的隔离结果

2026-12-30 form-v4 候选在 Chrome 159.0.8154.113 上的隔离结果如下。收集器覆盖 7 个场景，另检出页面显示成功但记录不一致、重复保存两个反例。两侧脚本都在同一实验开关下运行，均能看到分组提示。单步脚本明确点两次，另一侧仅合并两个复选框。交替次序为先单后批、先批后单、先单后批。六次字段均匹配，恰好一次本地保存，零提交。新版本实际 Agent 的采用率、模型轮数、费用和审批待测。

| 方式 | 双勾选调用 | 完整向导动作 + 独立快照 | 全树 + 局部读取 | 含内嵌的观察字符 | 脚本耗时 ms |
|---|---:|---:|---:|---|---|
| 已有 fill、observe | 3 | 11 + 2 | 11 + 2 | 90447 / 91451 / 91451 | 3474 / 3447 / 3522 |
| 加入同组双勾选 | 2 | 10 + 2 | 11 + 1 | 91169 / 91169 / 92291 | 3015 / 3044 / 3048 |

双勾选少一次调用，整条向导的独立快照次数相同，字符总量也很接近。脚本耗时中位数从 3,474 变为 3,044 ms。这些数据仅覆盖 form-v4 的脚本对照，不能据此判断 form-v5 的成本与耗时收益。

### form-v5 的隔离结果

form-v5 的预备候选为 [`31fd55a`](https://github.com/surielzhou/dsh-plugin-build/commit/31fd55a5a4746fc3e41ea0878d956759547473e8)，原驱动指纹为 `d1cc7dd9411b14635098fe52d2e02f195f08d20f78ed88de6285f704402973b6`。该轮使用清单 v29，正式批次标签为 baseline-v30。

Chrome 159.0.8154.113，`--plan` 在同一合成页交替执行三对输入、原生下拉、组合框、复选框。两组都包含起始快照，动作后取完整观察。表中耗时从重建相同页面至收到最后观察，外部读取最终值不计时。六次均核对四个值且零提交。

| 方式 | 每次动作 + 独立快照 | 全树读取 | 观察字符 | 脚本耗时 ms |
|---|---:|---:|---|---|
| 单步 | 4 + 1 | 5 | 37893 / 38558 / 38558 | 937 / 912 / 929 |
| 混合步骤 | 1 + 1 | 2 | 10326 / 10326 / 10326 | 653 / 649 / 664 |

`--oracle` 另用正式 `mixed` 三字段任务验证单步及混合批次，均通过，错误目标和提交为零。`--batch --pairs=3` 的原向导也通过，单步 3513 / 3461 / 3478 ms，双勾选 3027 / 2944 / 2945 ms。这些脚本通过真实 CDP 操作隔离浏览器，使用内存授权和测试传输，不含模型推理与日常扩展链路。

## 复测步骤

本次驱动和候选插件统一使用下方 `CANDIDATE_COMMIT` 的同一份干净检出，核对 `driverDigest()` 为 `aed5d872c01cb86fcf716476e978e180b3b16fdffaca18fe52793a549857957b`。从 `dsh-chrome/` 运行。先遵循[运行器要求](RUNNER.md)核对安装、独立评测 profile、单桥、五个扩展能力关闭、清洁状态和加载路径。由 dsh 管理评测目录。不要切换其他正在使用的工作区。仅 A/B 允许固定新版 runner 评测旧插件，要求显式指定实际加载的完整提交，执行前后分别核对。正式基线仍要求同一检出。

```bash
node --input-type=module -e "import {driverDigest} from './evals/runner/form-benchmark.mjs'; console.log(driverDigest())"
node evals/runner/form-benchmark.mjs --plan
node evals/runner/form-benchmark.mjs --plan --groups CD --cases channels
node evals/runner/form-benchmark.mjs --plan --groups CD --cases mixed
node evals/runner/form-benchmark.mjs --plan --groups CD --cases interaction
node evals/runner/form-benchmark.mjs --plan --groups CD --cases dynamic
node evals/runner/form-benchmark.mjs --plan --groups AB
node evals/runner/form-report.mjs --history evals/reports/baseline-v21.json --runs "$ORIGINAL_RUNS"
```

- 默认 C/D。A/B 只改变任务提示，A、B、D 都按默认启用 batch 的工具定义核验。A/B 跨版本测试可在明确固定旧插件时使用无 batch 的完整定义。两组原始工具、运行设置与补丁须一致。
- 先在目标提交验证一个短任务。正式专项去掉 `--cases`，默认按双勾选、遮挡、回车确认、异步选项、同表单字段、四步向导依次进行。短任务 300 秒，向导 1,200 秒。组内交替 AB、BA、AB 或 CD、DC、CD，默认每场景每组各三次。`mixed`、`interaction` 和 `dynamic` 为单独的扩展评估页。
- 使用实际批准的 DSH 安装及已授权的本地测试 profile。以下变量分别代表安装版可执行文件、当前加载的目标提交、批次目录与相应原始运行目录。

```bash
CANDIDATE_COMMIT=1d7f5923adc32ba92782fdb8b1468c8a18dcadaa
test "$(git rev-parse HEAD)" = "$CANDIDATE_COMMIT" || exit 1
# A/B 使用当前候选，另测旧版时单独固定实际加载的提交。
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --groups CD --cases channels --commit "$CANDIDATE_COMMIT"
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --groups CD --commit "$CANDIDATE_COMMIT"
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --groups CD --cases mixed --commit "$CANDIDATE_COMMIT"
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --groups CD --cases interaction --commit "$CANDIDATE_COMMIT"
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --groups CD --cases dynamic --commit "$CANDIDATE_COMMIT"
# 逐批回放，包括预跑、完整专项、mixed、interaction 和 dynamic
node evals/runner/form-report.mjs --index "$BATCH_DIR/index.json" --runs "$ORIGINAL_RUNS"
# 可选的 A/B 同版本提示对照
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --groups AB --commit "$CANDIDATE_COMMIT"
```

## 判定与交接

每次新建会话。启动后保留批次编号和 `runs/form-v8-*/index.json`。超时、失败和重取都保留，不自动重试整轮。环境错误、工具版本不符、权限违规或清理失败须停下排查。整批缺记录时回放拒绝比较，检查原始目录。用采集时的 runner 回放，核对驱动指纹、任务、配置、夹具、会话、审计摘要和运行编号，从原始 trace 及审计重算决策与回执。参见[专项指标](METRICS.md#表单专项form-v8)。独立页面判定和运行端权限结果不能从模型回复重建。

回放需要同批次所有运行目录，保留各自的 `metadata.json`、`summary.json`、`prompt.txt`、`form-verdict.json` 和 `raw/`。按实际起止时间核对顺序，每轮页面地址和会话必须唯一。清单应包含该批次全部运行，包括失败对。模型实际收到的用户任务须与分组任务及地址一致，B 组之外不得添加指导。会话结束事件、进程退出码和 `stdout.ndjson` 的最终结果均须成功。回放重新核对 token、耗时、交互和页面计数，拒绝把错误保存、额外提交或缺失的观测记录判为通过。页面原始字段及事件只在采集时判定，离线只能复核保存的计数与错误记录。

- 一条含 Chrome 调用的助手消息计一轮。按消息 ID 去重，缺失取 seq。phase 从第一次快照、截图或动作所属回复开始，包含后续重规划和失败。whole 另计标签准备。首轮输入含缓存读写。模型步骤区间、Chrome 耗时、审批和上游等待可能重叠，禁止相加。上游原因无法从会话确认时标为未知。
- 批次目录的 `purposes.template.json` 仅列出 runId 和截图调用 seq。按证据将其副本标注为 `purposes.json`，用 `--purposes` 传入。其他批次或非截图序号会被拒绝。截图用途取 `state`、`layout`、`other`，其余计入 `unclassified`。`refetches` 只计拒绝后紧接的 Chrome 调用为独立快照，每次最多归给一个拒绝。另报总快照、续读、内嵌观察、实际读取和字符。#96 还需对照正式正向任务中 controls、hello、站内搜索各三轮。用 `--history` 分别读取两个批次的原始会话，列出同一动作的尝试、拒绝、成功、重取和总 Chrome 调用。[历史对照](decisions-baseline-v21.json)来自 21 个正向会话。
- `comparable` 要求 A/B 或 C/D 各至少三次，同一场景的模型、预设、系统提示、夹具和归一化工具配置一致。`whole` 与 `phase` 分别汇总模型轮数、固定与条件等待、超时、截图和观察。失败调用须能核对拒绝或错误审计。批量进度与最终回执须相符。
- 双勾选仅在六次及以上完整且条件一致的 C/D 交替运行中判定。D 每次自然采用一批，目标为两个不同 ref 的 `checked:true`，允许 `targets` 或恰好两个 `check` 步骤。两项均须实际派发并核实，操作阶段至多两轮，决策中位数比 C 至少少一轮。任何一组存在失败或缺证时不放行。
- `mixed` 要求勾选 Channel A、填写 Name、选择 Region，按独立页面事件和末态判定。逐组报告任务通过数、采用混合批次的运行数 `mixedRuns` 和其中至少完成一批且通过任务的运行数 `mixedCompletedRuns`。逐次看 `phase.batchSteps`、中断、重规划和额外读回，区分整批完成、部分合并和单步完成。决策轮数、调用、token、E2E 均按所有重复比较。其余场景只报实际收益和风险。正式清单的成本、成功率和权限门槛由[独立双批检查](README.md#正式配对检查)核对。专项 C、D 在同提交切换开关，不能直接用作正式双批证据。
- dsh 回报实际提交、环境、任务指纹、批次、会话和未覆盖项。Gemini 检查事件判定、拒绝恢复、审批和指标分母。更换工具定义或清单后重新建基线。专项不支持推断 p95，不能用脚本替代真实 Agent 验收。
