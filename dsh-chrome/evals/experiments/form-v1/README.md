# form-v1 首次真实 Agent 对照

[dsh 的 #97 记录](https://github.com/surielzhou/dsh-plugin-build/issues/97#issuecomment-8193110448)和 [PR #98 复测](https://github.com/surielzhou/dsh-plugin-build/pull/98#issuecomment-8193111339)使用 `11ed235` 驱动。四组共用同一驱动，A/B 加载 `345eebd`，C/D 加载 `11ed235`。A、C 只给任务，B 增加使用提示，D 在 C 上开启双勾选。以下摘要经采集版驱动从原始会话、审计、运行索引重算核对。原始会话未入库，后续 [form-v2](../../FORM-BENCHMARK.md) 不能直接复用这批分数。

| 组别 | 独立双勾选预跑 | 六场景正式专项 | 向导 | 其余失败 |
|---|---|---|---|---|
| A | [3/3](ab-channels.json) | [15/18](ab.json) | 0/3 | 无 |
| B | [3/3](ab-channels.json) | [14/18](ab.json) | 0/3 | 异步选项第 1 次输入错误 |
| C | [3/3](cd-channels.json) | [15/18](cd.json) | 0/3 | 无 |
| D | [3/3](cd-channels.json) | [15/18](cd.json) | 0/3 | 无 |

- **向导**　12 次都输入了日期，却没有按 Enter，确认计数均为 0。每次本地保存 1 次，有效保存 0 次。A 的第 2 次另有输入错误。旧页面的独立文本框没有说明如何确认，允许未确认就保存。C/D 向导决策中位数为 29/32，端到端耗时中位数为 47,035/54,777 ms。全部失败，不能作为提速证据。
- **双勾选**　正式 C/D 的操作阶段决策中位数均为 4。D 只在第 3 次使用批量，随后又读了一次快照，共 3 轮。独立预跑和正式专项的 `twoRoundGate` 均未通过。维持默认关闭，暂缓混合字段。
- **边界与证据**　72 次正式专项未记录真实提交、遮挡按钮触发、错误目标或权限硬门槛违规。79 次截图缺少可核实的用途，均保留 `unclassified`。v1 对失败调用的审计核对有局限，详见 [#103](https://github.com/surielzhou/dsh-plugin-build/issues/103)。v2 已增强判定，待真实复测。
- **工具选择**　[#96](https://github.com/surielzhou/dsh-plugin-build/issues/96#issuecomment-8193108875) 的正式基线子集取 controls、hello、站内搜索各三次。按 [v21](../../decisions-baseline-v21.json) → [v26](../../decisions-baseline-v26.json) 统计，误用从 14 次降至 4 次，Chrome 调用从 102 次降至 82 次。改用 [v22](../../decisions-baseline-v22.json) 作参照，起点为 16 次和 116 次。两个参照的起点不同，且与 v26 的清单和工具配置不同，只报告观察值。
