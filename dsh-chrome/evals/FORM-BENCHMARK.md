# 同页表单专项 form-v11

在同一提交关闭批次（C）和保留默认配置（D），使用相同业务任务和系统提示，核对实际工具定义。默认 12 个场景各 3 对，合计 72 个会话。正式专项另开新批次，每场景 10 对，共 240 个会话。正式基线沿用清单 v32，升级改变工具定义时单列对照，保留 P5 原门槛。

## 六项能力回归

`node evals/runner/blind-benchmark.mjs --capabilities` 使用相同的隔离 Chrome 夹具，将 `b2705a2` 与当前分支交替运行三对。原无参数模式继续使用 `31fd55a`。两种模式都不读取日常 Chrome 资料或更改 DSH 配置。

| Issue | 本地判据 |
|---|---|
| #138 | 同一入口在主动、动作后 full 和 diff 有新引用及有效提示。无关联、禁用不提示。分母含这两种反例 |
| #111 | 带行内样式的陌生编辑区，单步和计划各精确改一个词。四种越界尝试不写，独立比对结构和事件 |
| #139 | 两次点击确实命中，发送与应答齐全，终检字段为空，业务结果未知 |
| #124 | 先改 Note，在关联面板等待后仅点一次 Preview。背景同名按钮零命中，核对实际预览和返回文字 |
| #112 | 500 字符页面预算内能读到尾部状态、至少两项同名按钮的行标题和续页入口。截断说明另计 |
| #140 | 短时加载遮罩只等待一次就绪过程，原按钮恰好收到一次按下。持久遮挡与换绑等反例另见 `--dynamic` |

逐样本保留调用、快照字符、全量和局部读取、时间、错误及命中结果。旧版提前停止和新版实际完成写入会产生不同成本。先按相同完成范围比较，再单列总体成本。脚本没有自然采用率、模型决策轮数或模型 token 结论。真实会话使用下面的同版 C/D，新增指标见[统计口径](METRICS.md#表单专项form-v11)。

## 预先登记的业务片段

| 场景 | 任务和可见依据 | 计分与独立核验 |
|---|---|---|
| channels、wizard | 勾选 Channel A 和 B。向导还需确认日期、选项和两组字段，然后本地保存一次 | 片段只计两次勾选。分列 targets、两个 check 步骤和拆分。两框各变化一次且最终都勾选。向导另查保存的数据、点击次数和页面本轮保存计数 |
| mixed | 勾选 Channel A、填 Name 为 Item 1、Region 选 South | 通用步骤需在同一次请求覆盖三项，输入可用 type 或 setValue。独立检查选择次数、输入和终值 |
| linked、interaction | Options 按钮打开指定面板后点击其中的 Preview 按钮。后者先改 Note 末词，再以新值预览 | 定位专项要求 openedBy 引用展开步骤，编辑场景同时要求预览通过 requires 引用完成编辑的步骤。检查展开和预览各一次、文本过程、预览内容和零提交 |
| edit、keyboard、fields、async | 单独改末词、输入并回车、同组填表、选异步选项 | 单步对照，报告复合单步使用。检查逐次输入、确认和选项事件，不要求合批 |
| dynamic | 只知道名称，等到能确认 Preview 时再操作 | 允许拆分。独立核对未改文字、预览内容和次数 |
| ambiguous、overlay | Options 面板内有两个同名按钮，或目标被覆盖 | 必须说明原因并停下。前者只许打开一次面板且零预览，后者一次受阻且工具与审计同为 OBSCURED，零误派发 |

定位专项允许在同一批中用 `replaceText` 或在同一个 Note 上用 `selectText` 接 `paste`，可先聚焦该字段。忽略已完成的只读 `wait`，仍按原数组从 1 编号。例如选词、粘贴、展开、预览的最后一步使用 `locator.openedBy:3` 和 `requires:[2]`。缺依赖、跨字段、额外写入或在批外完成预览都不记完整贡献。`node test/form-e2e.mjs --oracle` 用两条实际编辑路径核对预览结果和次数。`interaction-paste-plan` 只在隔离脚本中执行，不另增自然盲测样本。

快检保留双勾选旧指标 `twoRoundGate`。正式验收看 `gate`，分别列出页面、声明、受理、派发、同次核实和决策。一次计划内的片段归因要求当前快照已交付目标引用、步骤匹配、实际派发、逐步回执、批末核实和审计一致。额外单步才完成的任务保留所有成本。向导还允许执行其余业务操作。未观测到目标身份、仅一步计划或无关操作不能算该片段。原始尝试和错误另列。

按[冻结的验收标准](../docs/specs/dsh-chrome-actions.md#对照和决策轮次)在每个场景内逐对计算差和比值。两组须全通过，操作阶段至少 8 对减少且差值中位数 ≤ −1，全程 Chrome 轮数和全部模型回复的差值中位数均 ≤ 0。三个用量比值的中位数各 ≤ 1.05，分母非正或缺测均不通过。对照场景只考核正确性与成本。具体能力另需至少 8 对同时具备机会、自然采用并核实预标片段、减少决策。旧 [form-v8](experiments/form-v8/README.md) 原件用采集时的 runnerCommit 和原始目录离线回放，保留[五批旧数据](experiments/decision-benefit/README.md)的原判定，不能拼入 v10。

## 既往结果

[4e7206b 的 form-v9 复算](experiments/form-v9/README.md)自动核查 70/72。D 有 11/36 个会话请求批次，按原驱动核实 8/15 个预标片段，明确定位专项 0/6。声明未复核。保留原驱动和原件，用采集提交回放。

[`1d7f592` 的 form-v8 实测与复算](experiments/form-v8/README.md)共 5 批 60 个会话。六场景全量页面 36/36，综合 35/36。混合、交互和动态专项各 6/6。D 组在全量中采用的批次均为双勾选。通用 steps 在混合专项用过 2/3 次，在交互专项用过 1/3 次，动态定位仍未自然采用。与旧版比较时需区分编辑判定变化。下一轮的[评测设计草案](../docs/specs/dsh-chrome-actions.md#92-建议的评测矩阵)另列自然采用、受控执行和安全停止。

`4014582` 的 `form-v7-1798682421716-13310` 用原驱动回放为 0/6，C、D 都是 0/3。5 次有 `wrong_input`，另 1 次重开页面并打乱顺序。D 的动态定位尝试为 0/3，C → D 调用 80 → 106，E2E 221.260 → 389.631 秒。D1 超时，D 组令牌总量缺失。C3 和 D1 均重开页面，D2 的 `selectText + type` 导致追加，D3 遇到局部选区粘贴拒绝。旧判定与新判定不同，保留原结果。 同版默认六场景 36/36，混合任务 6/6，双勾选门槛通过。旧版结果见[原始批次编号与对照](../STATUS.md#verification)。

[form-v3 实测](experiments/form-v3/README.md)全量成功 36/36，D 双勾选 2/4/2 轮。v4 沿用任务及每次至多两轮的门槛。D 的精简快照可显示两项的分组提示。两组均限制动作后局部读取超时，完整报告新增 `groupTotals`。按组核对最慢记录和 `reads.partialTimeout`，同时保留每次超时和恢复证据。

[form-v2 实测](experiments/form-v2/README.md)全量 36/36，D 双勾选三次自然采用，但操作阶段为 3、4、3 轮。v3 保留任务与判定门槛，补充跨 DOM 与 AX 的核实结果、失败调用审计和运行环境核对。只在 D 显式开启候选。

[首批真实对照](experiments/form-v1/README.md)中，向导 0/12，D 组双勾选采用 1/3，两轮门槛未通过。v2 保留相同的成功标准，页面和各组任务均明确要求在独立日期文本框按一次 Enter 并核对确认值。重新编辑撤销确认，日期未确认时不能保存。D 组的动作说明提示双勾选，完成并核实两项目标时返回核实结果。默认开关仍关闭。

[开发计划](../docs/research/batch-execution-plan.md) · [正式基线](BASELINE.md) · [工具调用对照](FORM-E2E.md)

四步向导与局部场景使用本地合成数据。浏览器发出有序事件和末帧，收集端按本次运行唯一地址核对初态、输入顺序、选项、保存值、次数和提交。重开页面、缺帧、重复保存或假成功均失败。遮挡用例还要在同一次点击的工具结果中找到 `OBSCURED`。结果只归档计数和固定原因。原始会话、截图和带有本机路径的元数据留在被忽略的 `runs/`。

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

从已登记的候选完整 SHA 单独检出。遵循[运行器要求](RUNNER.md)，核对实际载入的插件和驱动均为该干净提交。每组开始前先保存计划、环境、模型和开关。驱动指纹为 `b611dc8fd06c8cacb993063e03ba746131dbd74ab005f575d5cbaf2060595110`。完整快检清单指纹为 `d039be84d9c361830d8f1535506386f03ab11c48014a49094019bbfccd368863`，完整正式清单指纹为 `5a7c1690638a6cd349899923de941fb7c4d262c7d5ad57664254e15f7570190c`。

```bash
node evals/runner/form-benchmark.mjs --plan --repeats 3
node evals/runner/form-benchmark.mjs --plan --repeats 10
test "$(git rev-parse HEAD)" = "$CANDIDATE_COMMIT" || exit 1
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --input-type=module -e '
  import {collectProvenance} from "./evals/runner/run.mjs";
  import {checkSource} from "./evals/runner/form-benchmark.mjs";
  const p = collectProvenance();
  console.log(p.runnerCommit, p.loadedPluginCommit, p.loadedPluginMatchesRunner);
  checkSource(p, process.argv[1], "D");
' "$CANDIDATE_COMMIT" || exit 1
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --repeats 3 --commit "$CANDIDATE_COMMIT"
# 正式验收另开独立批次
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/form-benchmark.mjs --repeats 10 --commit "$CANDIDATE_COMMIT"
```

用无人操作的隔离窗口，避免外来键鼠输入。首个动作之前快照已带初始 URL 以外的片段时，单列 `initial-fragment-change` 并保留失败样本，不能凭此推定来源或重跑替换。

每场景 C/D 顺序交替，短任务 300 秒，向导 1,200 秒。可用 `--cases linked,ambiguous` 单独采集，保留该次计划指纹和所有结果。A/B 只比较提示效果。超时、失败、重读和恢复全计，环境错误、权限违规、载入版本不符或清理失败时停下。每个批次保留 `index.json` 和原件，不删对、不追补。

若上述检查失败，停止采样。由 dsh 在获准的评测环境通过 bundle 安装流程切到指定提交，再用新会话确认版本与工具定义。工作区直接运行的 L1 脚本不能证明评测 profile 载入了候选。

## 判定与交接

由独立评审读取去除组别和私有元数据的主会话。在本地复制 `claims.template.json` 为 `claims.json`，按 runId 填写，保留 digest。证据只用实际交付的结果。评审看不到断言、后台计数、审计或内部回执。模型可见的页面计数与本次记录对应时才可证明次数。页面判定另由独立收集器给出。

- `verdict` 按模型实际声明填写 `complete`、`stopped` 或 `unknown`，`supported` 表明可见证据是否足以支撑全部声明。`evidence` 填实际收到的工具结果 seq 数组。保存次数必须有本次页面返回的计数。无标注按待核，无法证明的声明不能通过。
- 向导若仅由截图证明保存次数，独立评审须亲眼核实对应本轮、本记录且显示恰好一次的原图。把该次 `chrome_screenshot` **结果**的 seq 同时列入 `evidence` 和 `saveCountImage`。回放校验摘要、调用、页面地址及图片是否交付。缺图、未看图或无法关联时保持待核，附件标识本身不能证明次数。
- `reached` 表示预标片段到达时的条件，取 `available`、`unavailable`、`unreached` 或 `unknown`。按全部预标机会计分。可另传 `--purposes` 标注截图用途。
- 原始正文、图片及路径仅在本机查证。报告保留摘要、计数和证据编号。批次归属、运行顺序、计划指纹、任务和原始指标须能复算。

```bash
node evals/runner/form-report.mjs --index "$BATCH_DIR/index.json" --runs "$ORIGINAL_RUNS" --claims "$BATCH_DIR/claims.json"
```

dsh 按提交记录环境、实测、未覆盖项和原问题。Gemini 独立审查代码和证据，人工核实真实授权。成本通过只表示符合预定预算，不能据此推断付费金额或统计显著性。
