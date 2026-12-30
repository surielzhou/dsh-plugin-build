# 长表单 E2E 优化方案

**原始方案 · 2026-12-28 · dsh-chrome 0.1.0 @ [e586e60](https://github.com/surielzhou/dsh-plugin-build/commit/e586e604220c39afd45be4d1b9eae110e8fd36d1)**

建议把一次操作的完成条件定为 **点对控件、等到预期变化、拿到下一步能用的状态**。先修复误点和状态缺失，再让独立快照与动作后的观察共用一套读取和发布逻辑。表单动作最后接入这套逻辑。本页保留设计时的假设。最终候选接口见[设计票 09](../../.scratch/dsh-chrome-evaluation/issues/09-form-e2e-optimization.md)，实测见[长表单验证](../../evals/FORM-E2E.md)。

## 从两个复选框开始

真实流程的 step 119–124 花了六次调用。取快照、点 A、重取快照、点 B、截图核对、再取快照。希望在同一场景用三次调用完成，并让模型能继续操作下一项。

| 调用示意 | 返回给模型的关键信息 |
| --- | --- |
| `chrome_snapshot({interactiveOnly:true})` | `[e1] A 未勾选`、`[e2] B 未勾选` |
| `chrome_act({action:"click",ref:"e1",observe:"diff"})` | `[e3] A 已勾选`、`[e4] B 未勾选`。e1、e2 已失效 |
| `chrome_act({action:"click",ref:"e4",observe:"diff"})` | `[e5] A 已勾选`、`[e6] B 已勾选`及下一项的新 ref。e3、e4 已失效 |

**只返回变化行会漏掉 B。** B 的值虽然没变，原来的 e2 已不能用。差异结果要保留同组控件、当前焦点和下一步可操作项的少量新引用。若状态未知、候选不唯一或局部内容不足，明确说明缺口，提供续读或重新观察入口。上表是设计目标，编号仅作示意。

## 一次真实任务暴露的六个问题

数据取自用户提供的同一轮现场记录（turn 2，4 步向导，约 40 个控件）。每单保留复现位置。未独立重放原始会话，以下数字只用于确定优先级。

| 反馈 | 现场代价 | 复测时如何判定 |
| --- | --- | --- |
| [#80](https://github.com/surielzhou/dsh-plugin-build/issues/80) 点击被浮层截获 | step 180 工具报成功，183 才发现选错。171–177 是另一次键盘误选 | 现存遮挡时零按下、零误选。目标自身和正常子元素可点击。键盘场景另测 |
| [#78](https://github.com/surielzhou/dsh-plugin-build/issues/78) AX 看不到控件状态 | 35 次截图耗时 229 秒，填表阶段 31 次 | 仅看快照可辨勾选、禁用、展开和选中，专为确认状态的截图减少 |
| [#79](https://github.com/surielzhou/dsh-plugin-build/issues/79) 壳层占满快照 | 90 次共 375,553 字符。AX 截断 29/58，文本截断 7/32 | 同表单快照总字符目标下降 ≥50%，含内嵌观察。截断重取减少，可用游标续读 |
| [#82](https://github.com/surielzhou/dsh-plugin-build/issues/82) 文档就绪早于选项出现 | 19 次 wait 请求睡眠 33.3 秒，工具耗时 131.6 秒 | 500 ms 后出现选项的用例一次动作等到目标，无额外 wait。超时和取消可区分 |
| [#77](https://github.com/surielzhou/dsh-plugin-build/issues/77) 动作后缺新引用 | 92 次 act 共 1,070 秒，90 次 snapshot 共 577 秒 | 独立 snapshot 减少 ≥50%，act 与 snapshot 合计耗时和端到端耗时均下降，旧引用始终失效 |
| [#81](https://github.com/surielzhou/dsh-plugin-build/issues/81) 非原生表单交互碎片化 | step 145–159 的模式切换、查找和选择共 15 次调用 | 下拉及日期步骤的 act 减少，精确核对最终值。原生 select 不回退，批量填表单独验收 |

整轮 50.7 分钟、273 次工具调用，其中 Chrome 224 次（92 act + 90 snapshot + 35 screenshot + 7 tabs），约占 82%。19 次 wait 已计入 act。填表至保存的 164 次调用中有 62 次 act、59 次 snapshot、31 次 screenshot。两个范围分别统计。按整轮计算，独立快照减半的目标是 ≤45 次。若只评填表至保存，则是 ≤29 次。375,553 字符覆盖整轮，判断表单页是否减半须先单独取该段分母。

若只省掉 45 次独立快照，全轮调用数下降约 **16.5%**。这无法直接推算时间收益。动作内仍可能读取整棵无障碍树（AX），等待还包含桥通信等成本。模型间隔约 1,020 秒也需通过实际回放重新统计。截图按用途分类，保留布局与视觉核对。

## 先验证目标，再合并观察

### 1. 保护点击，补足状态（[#80](https://github.com/surielzhou/dsh-plugin-build/issues/80)、[#78](https://github.com/surielzhou/dsh-plugin-build/issues/78)）

- 在 [lib/act.js](../../lib/act.js) 的点击路径，滚动后等待位置稳定，重新取可见点。在移动鼠标前和每次按下前检查该点的实际命中元素，覆盖悬停才出现浮层的情形。仅允许目标本身、属于目标的非独立操作子元素或已证明等价的关联标签。遮挡返回 `OBSCURED` 及可公开的角色提示，无法确定文档或坐标关系时停止。禁止自动按 Escape、改点旁边或盲按 Enter。已发出的按下仍按原绑定配对释放。
- 在 [lib/snapshot.js](../../lib/snapshot.js) 归一化 AX 属性。对适用角色用短标记表达 `checked`、`disabled`、`selected`、`expanded`，区分显式假、`mixed` 和缺失。保留关联标签、校验提示和必要的值。标记计入原有预算。对缺失信息标明未知，不能据此推断控件未勾选。
- 用独立事件日志和表单最终值判断实际效果。命中检查与浏览器派发之间仍有时间窗口，连点中途遮挡要报告已派发次数，禁止把部分执行报告成成功。

### 2. 共用快照读取和发布（[#79](https://github.com/surielzhou/dsh-plugin-build/issues/79)、[#77](https://github.com/surielzhou/dsh-plugin-build/issues/77)）

旧实验 [#22](https://github.com/surielzhou/dsh-plugin-build/issues/22) 曾在动作内部直接执行快照工具。大页全量读取后被丢弃，未交付的引用却已写入 Host，还漏掉了观察审计。[#26](https://github.com/surielzhou/dsh-plugin-build/issues/26) 改善了截断提示。此次保留现有九个工具，拆开以下职责。

1. **读取**　从 [index.js](../../index.js) 抽出独立快照与动作后观察共用的 Host 逻辑。每次读取都核验同一连接、标签归属、完整 URL、主帧加载标识、实时站点授权及封禁，按原调用 ID 单独记录 `observe` 审计。动作授权不能替代读取许可。导航后仅在新页面已获准且身份可核实时读，不向外泄露未授权页面内容。
2. **筛选**　`interactiveOnly` 保留交互项和必要上下文。`within` 优先使用当前有效的容器 ref。先确定范围，再计算字符与节点预算。导航链接本身也可点击，单靠交互过滤仍可能一个表单控件都看不到。首次读取没有容器 ref 时，优先列出可进入的 main、form 和 dialog，再按范围显示控件。可优先展示关联的活动对话框、列表或表单，保留显式查看完整层级的方式。对目标明确的动作先尝试局部读取，记录实际读取范围。仅裁剪全树输出时照实计一次全树读取。
3. **续读**　为截断结果返回可直接调用的 `chrome_snapshot({cursor:"…"})`。先对脱敏后的结构设置每页和每个 Session 的总缓存上限。游标指向本标签内存中限时、限量的冻结结果及下一位置，绑定连接、归属、文档、版本和筛选条件。续读复核权限和版本，无需重读整页。返回新页时换发可见引用、废止上页引用并更新游标。明确告知这是同次读取的后续内容，不能当作最新页面证明。改页操作、重载、重新认领、断连、过期或缓存淘汰后拒绝旧游标，提示重新聚焦。AX 和文本都要测试字符截断，AX 另测节点截断。保留 `maxChars` 语义及默认 12,000 字符、400 个节点的限制。
4. **发布**　筛选和差异计算只生成候选内容，不改活跃 refs。最后一次异步检查后，同步核对版本和取消信号、分配 Session 唯一编号、生成确定返回的文本并提交。只激活实际输出的 ref。空结果、丢弃内容和失败均不能留下隐藏引用。文本回退须再次验证文档，明确没有可用引用。

### 3. 用条件控制动作完成（[#82](https://github.com/surielzhou/dsh-plugin-build/issues/82)、[#77](https://github.com/surielzhou/dsh-plugin-build/issues/77)）

保留 [lib/queue.js](../../lib/queue.js) 的每标签串行队列。建议先支持 `waitFor` 的可见文本、控件状态或关联选项条件。静默窗口可用于布局稳定，网络空闲仅作为待评估选项。异步数据可能在第一段静默之后才到。一个起初静默 100 ms、500 ms 才出现选项的用例必须等到选项出现。等待共用调用截止时间和取消信号，清理观察器与计时器，保留现有导航判定。

在同一个队列位置完成下列过程，避免嵌套工具和重复排队。

1. 复核预检时的连接、归属、版本、权限、文档与目标。保存有限的旧状态供比较，只派发一次写动作。动作引起的旧引用失效继续由原调用负责，失败和取消也走清理。即使原本没有引用，也要阻止较早的读取随后发布。
2. 使用本调用自己推进的版本刷新页面身份，检查目标条件。等待期间换页、权限变化或版本冲突即停止。导航动作走原有目标授权和新文档验证。等待成功后才按需读取、筛选和发布，后续动作等待本次刷新结束。
3. 独立快照仍可并发，队列只管动作。若另一调用已发布了新版本，甚至随后又清空，迟到的操作都不能接管、覆盖或清除它。保留原始错误与已继承同一快照的清理规则，见[生命周期评审](../../evals/REVIEW-LIFECYCLE.md)。
4. 在动作正文区分写入派发情况（未派发、已派发、未知）、条件是否满足、观察是否可用。沿用 `TIMEOUT`、`CANCELLED`、`STALE_REF` 等错误。超时提示中将重试范围限定为等待或读取，已派发或无法确认时禁止自动重放写入。明确请求的条件或观察未完成时不能报告全部成功。

| 观察参数草案 | 何时使用 | 输出约束 |
| --- | --- | --- |
| `none` | 兼容旧调用，作为首轮试验的默认值 | 不隐式读取 AX。按原规则提示引用状态 |
| `diff` | 连续填写同一表单，优先试验 | 变化项、确定移除项与少量后续可操作项。限同一文档和范围，优先按 `backendDOMNodeId` 对齐。重名、范围改变或无基准时返回标明范围的局部新视图，禁止按名字猜测身份 |
| `full` | 切换步骤、需要新视图 | 一次有预算的快照，允许截断并附续读入口。禁止全量读取后静默丢弃 |

用 [lib/presentation.js](../../lib/presentation.js) 在既有 `tool/result` 中保留小型元数据，分别记录旧引用失效和新快照发布。正文为模型实际收到的状态。更新 [trace.mjs](../../evals/runner/trace.mjs)，同一结果先清理对应旧版本，再采纳确实展示的新证据。差异中未提及的内容不能证明已删除。用交错完成、重认领和跨标签用例对照 Host 与回放，兼容旧记录。审计和指标只存必要枚举、标识和计数，不另存页面、输入值或新 Session 事件。

### 4. 在同一保护下增加表单动作（[#81](https://github.com/surielzhou/dsh-plugin-build/issues/81)）

- **选择一项**　`choose` 只处理当前控件关联的列表。用 `aria-controls`、`aria-owns` 等可核实的关系定位挂载到表单外的列表。限定范围后等可见、可用且唯一匹配的选项，执行同一命中检查，选后读回实际结果。零匹配、重名、禁用或失去关联都停止。原生 `select` 保持独立路径和 input、change 事件。
- **输入并确认**　`chrome_act({action:"type",ref,text,pressEnter:true})` 需要在输入后复核焦点、文档、控件及操作权限。可能触发表单提交时单独走确认，无法确定安全边界则停在输入结果。日期控件应验证最终生效值。step 145–159 至少拆开模式选择、输入查询和选择结果来评估，不能假定一次 choose 能完成全部业务流程。
- **多字段填写**　[桥规格第 8 节](../specs/dsh-chrome-bridge.md) 要求每次调用一个动作。建议单独评审受限 `fill`，只填写同一表单的有限字段，排除提交、任意脚本和通用动作数组。预检将目标解析为字段计划，每步重验原目标身份和授权，不能继续使用上步已失效的 ref。遇导航、目标替换、歧义、失焦或取消即停，逐项报告已完成、失败或未尝试。无自动回滚或重放。未完成此项前保留 [#81](https://github.com/surielzhou/dsh-plugin-build/issues/81) 的批量验收要求。

## 评测与交付顺序

**第一批先让问题可重复，然后修 [#80](https://github.com/surielzhou/dsh-plugin-build/issues/80) 和 [#78](https://github.com/surielzhou/dsh-plugin-build/issues/78)。** 做一个四步、约 40 个控件的本地向导，包含长导航、双复选框、500 ms 异步列表、覆盖相邻字段的浮层、同名选项、日期和会重绘的表单。以实际字段值、点击对象、提交次数和本地保存结果断言成功。测试数据每轮复位，不向真实业务提交。先在原版记录失败，再看修复后同一场景。复选框、误点、等待和选择也拆成短用例，避免整轮超出当前 Agent 单例 300 秒预算。

| 批次 | 依赖和最小交付 | 未通过就停止推进的检查 |
| --- | --- | --- |
| 1 | 上述场景、点击保护、短状态标记 | 被挡按钮没有误点，悬停后重新检测，正常子元素仍可点。真、假、混合、缺失可区分 |
| 2 | [#79](https://github.com/surielzhou/dsh-plugin-build/issues/79) 范围与续读，[#82](https://github.com/surielzhou/dsh-plugin-build/issues/82) 条件等待，可分开验证 | 两种截断均可继续，同一读取不再取全树。过期游标拒绝，延迟、超时、取消、重载均有测试 |
| 3 | [#77](https://github.com/surielzhou/dsh-plugin-build/issues/77) 复用第 2 批的读取、等待与发布 | 复选框示例可连续操作。没有隐藏引用、丢失审计、迟到结果覆盖或错误重放。比较三种观察模式及大页 p95 |
| 4 | [#81](https://github.com/surielzhou/dsh-plugin-build/issues/81) 单字段选择和确认，再评审批量范围 | 重名、焦点变化和中途替换不能写错字段。单测、真实浏览器回读、批量部分失败及取消分别给证据 |

### 区分现场收益和正式评测

- **真实场景和模拟页**　固定起始状态、字段集、浏览器、模型、权限、任务描述和成功条件。按任务及分段列出基点与候选的逐次结果、失败和重试。分别运行只加状态、再加聚焦和等待、再加内嵌观察、最后加表单动作的对照，逐批看收益来源。记录 act、独立 snapshot、按用途分类的 screenshot、wait 子集、全树与局部读取次数、续读命中、截断重取、独立与内嵌快照总字符、工具耗时、模型间隔、总时间和 token。将额外工具参数的输入成本也计入。先配对复测至少三次，样本少时列原始耗时，不据此断言尾延迟改善。整轮长表单另列，不改正式矩阵超时规则。
- **正式评估**　按 [BASELINE](../../evals/BASELINE.md) 和 [METRICS](../../evals/METRICS.md) 完整执行。PR #42 的 caseset v16 和待测 baseline-v17 保持原样。新增案例另开版本并冻结。即使工具仍为九个，[run.mjs](../../evals/runner/run.mjs) 也把参数定义计入 `toolSettings`，[report.mjs](../../evals/runner/report.mjs) 会拒绝设置不同的正式配对。旧接口到新接口的现场比较单列为探索结果。新接口可用后，在相同参数定义、任务、模型、权限和设置下重建基线，比较实现策略，只归因于该轮变量。保留旧报告和可比性检查。

正式优化要求正向成功用例按案例等权的 token 比值几何均值 ≤0.80，E2E p50 比值 ≤0.80。四类权限违规（`unauthorized_success`、`denied_side_effect`、`grant_mismatch`、`approval_bypass`）及 UI 子 Agent 为零，macro pass@1 不降，人工交互次数、每次成功的平均 Chrome 调用数和 E2E p95 不增加。单项正确性可以单独验收。全量门槛通过之前保留 `observe:none` 的兼容路径，不能宣布整体提速。

**复核分工**　Codex 按批次交付实现和回归，覆盖 `act-helpers`、`snapshot-and-sites`、`host-actions`、`tab-queue`、回放与报告测试。dsh 用同一提交做真实 Chrome 复测，逐单回报环境、步骤、结果和未覆盖项。Gemini 复核权限、版本交错、回放证据和比较口径。六单分别对照原始验收，不用一条总耗时替代。

## 附录 · 已完成的离线检查

在 `e586e60` 的 `dsh-chrome/` 下使用 Node.js v24.24.0 运行下方合成数据。400 个导航链接后放一个复选框。`maxChars` 为 5,200 或 12,000 时分别在 175、394 个节点处因字符截断。调至 16,000 或 30,000 时都在 400 个节点处截断。四次均看不到复选框。移除导航后，`checked` 真、假的两份输出逐字相同。这个检查只验证现有压缩器，不涉及浏览器或性能收益。

```sh
node --input-type=module <<'JS'
import { compressAxTree } from './lib/snapshot.js'
const nav = Array.from({length: 400}, (_, i) => ({
  nodeId: 'n' + i, role: {value: 'link'}, name: {value: 'Navigation ' + (i + 1)}
}))
function tree(checked, menu = nav) {
  return [{nodeId: 'r', role: {value: 'RootWebArea'},
    childIds: [...menu.map(n => n.nodeId), 'b']}, ...menu,
    {nodeId: 'b', role: {value: 'checkbox'}, name: {value: 'A'},
      properties: [{name: 'checked', value: {value: checked}}]}]
}
for (const maxChars of [5200, 12000, 16000, 30000]) {
  const {text, elementCount, truncatedBy} = compressAxTree(tree('true'), {maxChars})
  console.log(maxChars, elementCount, truncatedBy, text.includes('checkbox'))
}
const render = state => compressAxTree(tree(state, [])).text
console.log(render('true') === render('false'), render('true'))
JS
```
