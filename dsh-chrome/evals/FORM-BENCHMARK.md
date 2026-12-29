# 同页表单专项 form-v1

[开发计划](../docs/research/batch-execution-plan.md) · [正式基线](BASELINE.md) · [工具调用对照](FORM-E2E.md)

四步向导与六个局部场景使用本地合成数据。浏览器发出有序事件和末帧，收集端按本次运行唯一地址核对初态、输入顺序、选项、保存值、次数和提交。重开页面、缺帧、重复保存或假成功均失败。遮挡用例还要在同一次点击的工具结果中找到 `OBSCURED`。结果只归档计数和固定原因。原始会话、截图和带有本机路径的元数据留在被忽略的 `runs/`。

## 先核对采集器和脚本对照

在 `dsh-chrome/` 执行以下命令。使用临时无扩展 Chrome，回环页只在测试进程中授权，不接触日常标签。

```bash
node test/form-e2e.mjs --oracle
node test/form-e2e.mjs --batch --pairs=3
node test/form-e2e.mjs --pairs=1
```

2026-12-29 Chrome 159.0.8154.113 隔离结果。收集器覆盖 7 个场景，另检出页面显示成功但记录不一致、重复保存两个反例。以下只比较已有优化脚本和仅合并两个复选框的脚本。交替次序为先单后批、先批后单、先单后批。六次字段均匹配，恰好一次本地保存，零提交。实际 Agent 的采用率、模型轮数、费用和审批尚未实测。

| 方式 | 双勾选调用 | 完整向导动作 + 独立快照 | 全树 + 局部读取 | 含内嵌的观察字符 | 脚本耗时 ms |
|---|---:|---:|---:|---|---|
| 已有 fill、observe | 3 | 11 + 2 | 11 + 2 | 89322 / 90318 / 90318 | 3464 / 3470 / 3375 |
| 加入同组双勾选 | 2 | 10 + 2 | 11 + 1 | 90036 / 90036 / 91110 | 3036 / 2977 / 2893 |

双勾选少一次调用，整条向导的独立快照次数相同，字符总量也很接近。脚本耗时中位数从 3,464 变为 2,977 ms。这个规模的收益不足以证明正式成本与耗时门槛已达标。混合场景先由单步操作确认采集有效，再根据真实任务中连续可合并的字段决定是否扩展。

## 复测步骤

从 `dsh-chrome/` 运行。先遵循[运行器要求](RUNNER.md)核对安装、独立评测 profile、单桥、五个扩展能力关闭、清洁状态和加载路径。由 dsh 管理评测目录。不要切换其他正在使用的工作区。专项允许固定新版 runner 评测旧插件，要求显式指定实际加载的完整提交，执行前后分别核对。正式基线仍要求同一检出。

```bash
node evals/runner/form-benchmark.mjs --plan
node evals/runner/form-benchmark.mjs --plan --groups CD --cases channels
node evals/runner/form-report.mjs --history evals/reports/baseline-v21.json --runs "$ORIGINAL_RUNS"
```

- A、B 的原始对照为 `345eebd66f0e3d70abbde6091606c584bd593ed7`。A 只给任务，B 附已有工具使用提示。C 加入 #96，D 只在 C 上启用候选开关。C、D 使用同一候选提交，检查实际请求的工具定义。只有支持开关后才运行 D。
- 先在目标提交验证一个短任务。正式专项去掉 `--cases`，默认按双勾选、遮挡、回车确认、异步选项、同表单字段、四步向导依次进行。短任务 300 秒，向导 1,200 秒。组内交替 AB、BA、AB 或 CD、DC、CD，默认每场景每组各三次。`mixed` 为单独的扩展评估页。
- 使用实际批准的 DSH 安装及已授权的本地测试 profile。以下变量分别代表安装版可执行文件、当前加载的目标提交、批次目录与相应原始运行目录。

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --groups AB --cases channels --commit "$BASE_COMMIT"
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --groups AB --commit "$BASE_COMMIT"
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --groups CD --commit "$CANDIDATE_COMMIT"
node evals/runner/form-report.mjs --index "$BATCH_DIR/index.json" --runs "$ORIGINAL_RUNS"
```

## 判定与交接

每次新建会话。启动后保留批次编号和 `runs/form-v1-*/index.json`。超时、失败和重取都保留，不自动重试整轮。环境错误、工具版本不符、权限违规或清理失败须停下排查。整批缺记录时回放拒绝比较，检查原始目录。用采集时的 runner 回放，核对驱动指纹、任务、配置、夹具、会话、审计摘要和运行编号，从原始 trace 及审计重算决策与回执。参见[专项指标](METRICS.md#表单专项form-v1)。独立页面判定和运行端权限结果不能从模型回复重建。

回放需要同批次所有运行目录，保留各自的 `metadata.json`、`summary.json`、`prompt.txt`、`form-verdict.json` 和 `raw/`。按实际起止时间核对顺序，每轮页面地址和会话必须唯一。清单应包含该批次全部运行，包括失败对。模型实际收到的用户任务须与分组任务及地址一致，B 组之外不得添加指导。会话结束事件、进程退出码和 `stdout.ndjson` 的最终结果均须成功。回放重新核对 token、耗时、交互和页面计数，拒绝把错误保存、额外提交或缺失的观测记录判为通过。页面原始字段及事件只在采集时判定，离线只能复核保存的计数与错误记录。

- 一条含 Chrome 调用的助手消息计一轮。按消息 ID 去重，缺失取 seq。phase 从第一次快照、截图或动作所属回复开始，包含后续重规划和失败。whole 另计标签准备。首轮输入含缓存读写。模型步骤区间、Chrome 耗时、审批和上游等待可能重叠，禁止相加。上游原因无法从会话确认时标为未知。
- `--purposes` 可指向按 runId 和调用 seq 标注的本地 JSON，截图用途取 `state`、`layout`、`other`，其余计入 `unclassified`。`refetches` 只计拒绝后紧接的 Chrome 调用为独立快照，每次最多归给一个拒绝。另报总快照、续读、内嵌观察、实际读取和字符。#96 还需对照正式正向任务中 controls、hello、站内搜索各三轮。用 `--history` 分别读取两个批次的原始会话，列出同一动作的尝试、拒绝、成功、重取和总 Chrome 调用。[历史对照](decisions-baseline-v21.json)来自 21 个正向会话。
- 双勾选仅在六次及以上完整且条件一致的 C/D 交替运行中判定。D 每次自然采用一批，派发、核实两项，至多两轮，决策中位数比 C 至少少一轮。任何一组存在失败或缺证时不放行。其余场景只报实际收益和风险。正式清单的成本、成功率和权限门槛由[独立双批检查](README.md#正式配对检查)核对。专项 C、D 在同提交切换开关，不能直接用作正式双批证据。
- dsh 回报实际提交、环境、任务指纹、批次、会话和未覆盖项。Gemini 检查事件判定、拒绝恢复、审批和指标分母。更换工具定义或清单后重新建基线。专项不支持推断 p95，不能用脚本替代真实 Agent 验收。
