# 批次中哪些变化会被发现

2027-01-01 · [一次观察能支持哪些后续动作](../../../.scratch/dsh-chrome-architecture/issues/03-observation.md)的现状对照。检出 [5f6f037](https://github.com/surielzhou/dsh-plugin-build/commit/5f6f037f684dd0ac91d4913948fe6eff9c475b6c)，运行文件与 `1d7f592` 一致。macOS，Chrome 159.0.8154.113，Node 24.24.0。使用[现有 Host 入口](../../../test/form-e2e.mjs)和一次性本机合成页。DSH 注册、存储、授权状态和桥传输模拟，插件的策略、绑定、页面交互和读回实际执行。没有调用真实 DSH 或测试模型选路。

## 三轮对照

每个场景重新加载，初始只取一次 `interactiveOnly` 快照，随后只发一次 batch。共 13 × 3 = 39 次，第二轮反序。首次探索的 11 次另计。下表各行的三次结果相同。`*` 表示该步已派发。最后一列按次列出批次期间 Host 发送的 `getFullAXTree` 次数、`queryAXTree` 次数和返回给调用方的新观察份数，排除初始快照及独立判定器。三者都不等于模型决策数。

| 用例 | 变化 | 返回 | 进度 | 独立页面结果 | 全树 / 查询 / 返回 |
|---|---|---|---|---|---|
| stable | A、B 独立，分别 check | ok | verified\* → verified\* | 两项都选中 | 1 / 0 / 1 |
| undo | 勾 B 取消 A，仍用 steps | ok | verified\* → verified\* | 仅 B 选中，返回的 diff 也显示 A 未选中 | 1 / 0 / 1 |
| quiet | 同样的联动，改用 observe=none | ok | verified\* → verified\* | 仅 B 选中，没有批末视图 | 0 / 0 / 0 |
| pair | 同样的联动，改用 targets | STALE_REF | failed\* → verified\* | 仅 B 选中，识别了先前结果失效 | 0 / 0 / 0 |
| dependent | 两个 check 后点击 Inspect | ok | verified\* → verified\* → completed\* | Inspect 实际在 A 未选中、B 已选中时执行 | 1 / 0 / 1 |
| expected | Preview 只出现在 Options 面板 | ok | completed\* → completed\* | 点中面板内的 Preview | 1 / 6 / 1 |
| unrelated | Preview 只出现在其它区域 | ok | completed\* → completed\* | 点中了其它区域，Options 面板为空 | 1 / 6 / 1 |
| ambiguous | 两个区域各出现一个 Preview | INVALID_ACTION | completed\* → failed | 只展开，两个 Preview 都没点 | 0 / 3 / 0 |
| redraw | 首步把第二个按钮换成同名副本 | STALE_REF | completed\* → failed | 只点击首步 | 0 / 0 / 0 |
| before | 快照后、批次前把 Details 改名为 Other | ok | completed\* → completed\* | 两个都点击，第二次点击了 Other | 1 / 0 / 1 |
| during | 首步把 Details 改名为 Other | STALE_REF | completed\* → failed | 只点击首步 | 0 / 0 / 0 |
| cut | 首屏截断，已有 Preview 在截断外 | INVALID_ACTION | unattempted → unattempted | 首步前拒绝，未展开 | 0 / 1 / 0 |
| row | 首步把行标题 A 改为 B，复用原 Details 按钮 | ok | completed\* → completed\* | 点击落在记录 B | 1 / 0 / 1 |

## 复核方法与解读

- **步骤状态与终态。** 同一表单中两个原生复选框初值均为 false，期望均为 true。联动场景在 B 的 change 中同步取消 A。Inspect 是纯记录按钮，点击时记录两项实际值。按同一目标对比 `steps` 和 `targets`，除 quiet 外均取 diff。[通用计划](../../../lib/act.js#L819-L869)逐步验证，[双勾选](../../../lib/check-targets.js#L129-L168)另外联合终检。现有 steps 没有参数表达“两个条件同时成立才预览”，`verified` 只描述该步当时的状态。即使批末观察揭示冲突，也已经晚于 Inspect。
- **出现与归属。** Options 用 `aria-controls` 关联自己的 section。点击后 90 ms 在指定区域插入普通按钮。用同一组 `click(ref) → click(locator)`，条件为 `button` 与 `Preview`。记录实际触发的区域。[现有定位](../../../lib/act.js#L726-L749)从文档根查询。[定位参数](../../../lib/action-plan.js#L20-L29)只有角色和名称，表达不了“仅限 Options 面板”。若真实意图包含此限制，当前应先展开再观察。cut 另设 `maxChars=500`，先放 45 个其它按钮和一个 Preview，断言输入快照截断且未展示 Preview。预检仍查到已有目标。
- **从观察到预检的间隙。** 在快照中读取 Options、Details 两个原始 ref。before 只改第二个原节点的文字，独立 AX 读回确认按钮名称已变，再提交原计划。during 将相同改动放在首步点击回调。redraw 则用克隆节点替换。[入口检查](../../../index.js#L490-L498)核对引用表和文档，[节点绑定](../../../lib/plan-targets.js#L4-L33)从预检时开始记住语义。两者之间的改名在本例漏检。
- **记录与节点。** 用 `th scope="row"` 标记行标题，首步改行标题，保留原按钮和标签。点击监听器从所在行记录当前标题。按钮身份检查通过，业务对象已改变。此例仅模拟一行复用。
- **中断回传。** 本组错误路径均无随附新观察。[队列槽](../../../lib/queue.js#L34-L41)在 run 抛错时跳过 refresh。[多步末次观察](../../../index.js#L1657-L1665)即便只返回 diff，也通常先读全树。局部校验仍可通过 DOM、命中测试等完成。查询次数受时序影响，不能当作固定预算或耗时结论。

同一轮另跑 `node test/form-e2e.mjs` 的 `--plan`、`--dynamic`、`--batch`、`--cursor` 四种独立模式，均通过。已有正负例通过不覆盖上表所有条件。新增页面通过临时脚本复用测试入口，记录重建条件和分组结果，未改变正式用例、运行器或插件。
