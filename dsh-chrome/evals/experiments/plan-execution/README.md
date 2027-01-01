# 计划预检和中断恢复的现状对照

2027-01-01 · [计划执行评审](../../../.scratch/dsh-chrome-architecture/issues/04-execution.md#answer) · 检出 [06ce5ff](https://github.com/surielzhou/dsh-plugin-build/commit/06ce5ff8de9bea4c9c65fd9e67bd92201bc4654e)，运行代码与 `1d7f592` 一致。macOS，Chrome 159.0.8154.113，Node 24.24.0。使用现有 [form-e2e](../../../test/form-e2e.mjs) 的隔离 Chrome 和 Host 入口。插件的策略、步骤检查、页面操作及读回实际执行。DSH 注册、存储、站点许可状态和桥传输由测试环境提供。未运行真实 DSH、模型盲测或线上任务。

## 初次请求

每次加载一次性本机表单，取一份 `interactiveOnly` 快照。除 singlefill 外均发一次 `batch.steps`。每组跑三次，第二轮逆序。共 57 次初始请求，各组三次返回码、进度、页面值和记录的事件一致。首次探索的 17 次另计。表中含预期拒绝、误拒和已发生部分写入的场景，不能按通过率解读。

- 两个文本框 First、Second 简写为 A、B。默认初值 `alpha`、`seed`，设值用 `setValue` 写 `first`、`second`。填两项用同表单 `fill`。检查按钮 Inspect 只记录点击时两字段的值。Send 是提交按钮，测试页拦截并记录提交。
- 替换用 `replaceText` 将紧接 `test ` 的 `blue` 改成 `violet`。选词用相同前缀和目标词的 `selectText`。粘贴用 `paste`，要求选区为 `blue`。
- `*` 来自批次回执 `dispatched`。末列由测试页独立记录字段 input 和 Inspect 点击，不统计聚焦、悬停等其他事件。未发生 submit。三组返回 ok 的请求随附新观察，其余未随附。单步字段进度不含批次派发标记。

| 用例 | 初始请求与页面行为 | 返回 | 进度 | 结束时 A / B | 输入及点击 |
|---|---|---|---|---|---|
| created | A 设为 `blue test blue` 再替换 | INVALID_ACTION | unattempted → unattempted | `alpha` / `seed` | 无 |
| selected | 同上，改为选中后粘贴 | ok | verified\* → verified\* → verified\* | `blue test violet` / `seed` | A → A |
| shorter | 上限 13，A 从 `abc test blue` 设为 `test blue` 再替换 | INVALID_ACTION | unattempted → unattempted | `abc test blue` / `seed` | 无 |
| longer | 上限 13，A 从 `test blue` 设为 `abc test blue` 再替换 | INVALID_ACTION | verified\* → failed | `abc test blue` / `seed` | A |
| ambiguous | A 从 `test blue` 设为 `test blue test blue` 再替换 | INVALID_ACTION | verified\* → failed | `test blue test blue` / `seed` | A |
| plain | A 从 `old test blue` 设为 `test blue` 再替换 | ok | verified\* → verified\* | `test violet` / `seed` | A → A |
| fixed | 设 A，再在 B 替换不存在的词 | INVALID_ACTION | unattempted → unattempted | `alpha` / `seed` | 无 |
| independent | 设 A，再在 B 选中不存在的词 | INVALID_ACTION | verified\* → failed | `first` / `seed` | A |
| disallowed | 设 A，再点原生提交按钮 | INVALID_ACTION | unattempted → unattempted | `alpha` / `seed` | 无 |
| selection | A 初值 `test blue`，选词、聚焦 B、向 A 粘贴 | INVALID_ACTION | verified\* → verified\* → failed | `test blue` / `seed` | 无 |
| rewritten | 设 A 再检查，应用在输入时改写 A | ACTION_FAILED | unknown\* → unattempted | `app adjusted` / `seed` | A |
| blocked | 设 A 再检查，页面阻止 beforeinput | ACTION_FAILED | unknown\* → unattempted | `alpha` / `seed` | 无 |
| singlefill | 单步填 A、B，A 改变时替换 B 节点 | STALE_REF | 字段 completed → failed | `first` / `seed` | A |
| batchfill | 批内同上，后接检查 | STALE_REF | unknown\* → unattempted | `first` / `seed` | A |
| fillok | 批内填 A、B，后接检查，无替换 | ok | verified\* → completed\* | `first` / `second` | A → B → 检查 |
| redrawn | 分步设 A、B 再检查，写 B 时替换检查按钮 | STALE_REF | verified\* → verified\* → failed | `first` / `second` | A → B |
| drift | 与 redrawn 相同，另在恢复时改写 A | STALE_REF | verified\* → verified\* → failed | `first` / `second` | A → B |
| late | 设 A、点检查并等待不存在的文案、设 B | TIMEOUT | verified\* → unknown\* → unattempted | `first` / `seed` | A → 检查 |
| lost | 设 A 再检查，模拟写 A 的回执丢失 | TIMEOUT | unknown\* → unattempted | `first` / `seed` | A |

## 复现与判断

**同字段依赖。** [整批准备](../../../lib/act.js#L754-L812)会对每一步调用当前控件的[文本预检](../../../lib/editable.js#L61-L87)。`replaceText` 在初始内容里匹配和计算长度，`selectText` 则把匹配推迟到执行。于是 created 与 selected 目标相同，只有后者成功。shorter 预检算成 15，计划结果应为 11。longer 恰好相反，明确超长却留下首写。ambiguous 也可以提前识别。fixed 和 independent 表明没有前序依赖时，全面推迟匹配也会造成部分写入。见 [#127](https://github.com/surielzhou/dsh-plugin-build/issues/127)。

**派发和终值。** rewritten 在 input 同步改值，blocked 取消 beforeinput，lost 在真实 `Input.insertText` 返回后由适配器丢弃响应并抛出 `TIMEOUT`。三者步骤均为 `unknown* → unattempted`，页面分别为被修改、保持原值、写入目标值。late 的检查点击已触发一次，`waitFor.text` 等待 Absent 250 ms 超时。第三步没有执行。仅凭未知或超时不能判断是否应该补做。

**子项进度。** 在 A 的 change 中将 B 换成同名克隆。单步 [fill](../../../lib/form-actions.js#L484-L541) 给出字段状态 completed、failed，批次在检查下一个原节点时就停。批次的字段明细仅在 Host 的 `error.cause.fields` 中看到 completed、unattempted。[外层错误](../../../index.js#L781-L792)仅有整步进度。两条路径都只触发一次 A 输入。内层异常不能当作模型已收到的证据。

## 仅重编剩余目标

每轮对下列四个场景在同一测试记录上继续。驱动按预设方案检查回执和**新快照**中的字段与新引用，再发独立调用。测试页事件只做对照。这里模拟模型的重新规划，未实现自动恢复。

| 用例 | 停下后的操作 | 一次初始请求及恢复合计 | 检查按钮实际读到 |
|---|---|---|---|
| batchfill | 重新核实 A 已写、B 仍为原值。只写 B，再取快照核实两项并点检查 | A、B 各一次输入，检查一次 | first / second |
| redrawn | B 输入时按钮被同名克隆替换。新快照核实两项，只点新按钮 | A、B 各一次输入，检查一次 | first / second |
| drift | 同上。在新快照之后、重新点击之前，测试页直接将 A 改为 changed | A、B 各一次输入，检查仍触发一次 | **changed / second** |
| lost | 新快照确认 A 已正确。任务只要求该字段终值和一次检查，直接点检查 | A 一次输入，检查一次 | first / seed |

这四组的三次结果分别一致。drift 说明仅靠模型在新请求之前读一次，无法保护临近派发的业务前提。设计要求见[只读前提与区域约束](../../../.scratch/dsh-chrome-architecture/architecture.md#步骤依赖怎样表达)。直接对当前 `validatePlan` 校验，原有无范围计划可通过，新增步骤号依赖、新引用只读条件或 `openedBy` 分别返回 `INVALID_ARGS`。本轮通过临时脚本复用测试入口，未改变正式基准或工具参数。
