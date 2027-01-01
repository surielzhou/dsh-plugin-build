# 不读组件实例，能完成和核实哪些输入

2027-01-01 · [操作架构评审草案](../../../.scratch/dsh-chrome-architecture/architecture.md#54-陌生控件的操作能力)的受控实验。代码基线 [1d7f592](https://github.com/surielzhou/dsh-plugin-build/commit/1d7f5923adc32ba92782fdb8b1468c8a18dcadaa)，工作树 `508900f`。本实验在可丢弃的合成页上故意尝试会失败的路径，用来设计拒绝条件。**不是已交付的插件能力或真实 Agent 跑分。**

## 问题

[外部盲评 B](../../../docs/research/chrome-interaction-review.md#盲测里哪些问题能复现)记录了 170 次调用、85 次求值。缺少逐步原始会话，无法把这些求值全部归因于编辑器。[编辑器原单](https://github.com/surielzhou/dsh-plugin-build/issues/111)要求完整替换、无残留、无需模型调用求值。[dsh 复测](https://github.com/surielzhou/dsh-plugin-build/issues/111#issuecomment-8255896615)覆盖能访问公开接口的版本。这里单独验证通用输入能否到达控件，以及哪些信号能证明整个请求完成。

## 隔离与口径

- macOS，Chrome `159.0.8154.113`，Node `24.24.0`。用[现有清单](../../runner/interaction-benchmark.mjs)的校验和与[版本和许可](../../INTERACTION-BENCHMARK.md)准备 React 18.3.1、React DOM 18.3.1、CodeMirror 5.65.18、Monaco Editor 0.52.2。未安装依赖。
- 借用[测试浏览器](../../../test/form-e2e.mjs)的临时目录、私有管道和仅回环页面，[资源服务](../../../test/interaction-sample.mjs)和[页面判定](../../../test/fixtures/interaction.mjs)保持原样。一次性实验使用底层 CDP 驱动，未经过 DSH、插件授权或真实扩展。浏览器未连接日常资料。
- 夹具在主环境创建控件并用自身状态判定。操作端在同一主帧的 `Page.createIsolatedWorld` 环境解析节点，先断言看不到 `monaco`、`CodeMirror`、包装节点实例属性或判定器。操作端只触达目标节点、焦点、选区、内存事件及浏览器输入。独立环境仍共享 DOM，事件仍会到达页面。参见 [Chrome 的隔离环境说明](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts#work_in_isolated_worlds)。
- 10 种组合，每种独立加载三次，第二轮颠倒输入路径顺序。每次只试一条写路径。组合与文本由实验预先指定，操作端没有自主选路。另有探索性预跑，未纳入此表。未向系统剪贴板发送复制粘贴快捷键，也未调用系统剪贴板接口。

## 结果

每行三次结果一致。全选后，比较 DOM 选区和事件带出的纯文本与夹具预设的目标内容。后者仅在控件处理内存 copy 事件时可用。表中的选区证据只指写前。计数来自各夹具不同的内容变更回调，**不能当成模型调用、CDP 请求数或耗时**。

| 控件 | 写前选区与预设内容一致的渠道 | 单次 `Input.insertText` 后页面匹配 | 单次内存 paste 后页面匹配 | 每次变化回调（输入 / 粘贴） |
|---|---|---:|---:|---:|
| 原生 input | DOM 选区 | 3/3 | 0/3 | 1 / 0 |
| React 受控 input | DOM 选区 | 3/3 | 0/3 | 1 / 0 |
| CodeMirror 5 | DOM 选区 | 3/3 | 3/3 | 1 / 1 |
| Monaco | copy 事件 | 3/3 | 3/3 | 712 / 1 |
| 自定义，输入框代表整份文档 | 两者 | 未测 | 3/3 | 未测 / 1 |
| 自定义，输入框代表文档中间部分 | 两者 | 未测 | **0/3** | 未测 / 1 |

普通输入框和受控输入框的合成 paste 均返回未取消，却没有发生插入。两个真实编辑器的合成 paste 均被控件取消默认行为并自行处理，全文最终匹配。三轮均未见邻居改动或中间清空。Monaco 直接输入触发大量中间态，实验只核对终态与计数，没有验证每个中间态都符合业务约束。

**反例。** 最后两行使用相同的节点、事件处理和文本。写前和写后，字段值、选区、copy 结果、焦点与粘贴回执在两者间完全一致。局部控件三次都写到了指定片段，但判定器保留了未展示的首尾。仅靠这些信息无法区分两种文档。若系统声称全文成功，三次都是误报。上线前这个反例必须在内容写入前停止。

## 复核步骤

1. 在新页面挂载 `mount(task, initial, target)`，原生和 React 的输入为 `alpha blue` → `hello text`。其余初值为 `'first 😀\n' + 'old row\n'.repeat(78) + 'end'`，目标为 `'new 🙂\n' + 'next row\n'.repeat(78) + 'last'`。两者各 80 行，UTF-16 长度分别为 636、713。
2. 通过 `Accessibility.getFullAXTree` 精确查找唯一 `textbox / Entry`，取 `backendDOMNodeId` 在隔离环境中 `DOM.resolveNode`。`DOM.focus` 后等 100 ms，派发 macOS 的 Meta+A 按下及释放，按下传 `commands: ["selectAll"]`，等 180 ms。这里的固定时间仅供复现实验。
3. 对活动目标比较 `value.slice(selectionStart,selectionEnd)` 或 DOM 选区，另用独立的 `DataTransfer` 和合成 copy 读取处理器填入的 `text/plain`。检查焦点仍指向原对象，夹具保持原值且写入计数为零。测试已知正确答案只用于比对，真实页面不可假设能取到全文。
4. 输入组派发一次 `Input.insertText`。粘贴组构造新的 `DataTransfer` 并设置 `text/plain`，在原焦点派发一次 `ClipboardEvent('paste')`。两种合成事件均允许冒泡、取消和跨开放边界传播。等 220 ms 由主环境读取 `interactionEvidence()`。再全选和读回一次，80 ms 后复查判定器未变。没有补写。合成事件本身没有原生粘贴的默认插入效果，见 [W3C Clipboard API](https://www.w3.org/TR/clipboard-apis/#clipboard-event-clipboarddata)。
5. 反例页使用可见 `textarea` 和相邻未改字段。copy 回填选区并取消默认行为。paste 仅在焦点正确且范围覆盖 textarea 时将数据写入局部值并计数。整份文档组按该值判定，片段组按 `'unseen heading\n' + value + '\nunseen tail'` 判定。仅判定器知道分组。两组都以完整目标字符串验收。

该实验验证通道可行性和误报风险。仍需另测无公开接口的真实业务站点、共享模型、焦点漂移、多选区、异步回滚、长文本、输入法与跨框架。未测自然采用率、审批次数和延迟收益。实验中用于观察的聚焦、全选与 copy 也可能触发页面逻辑，不能隐含在只读快照或批次静态预检中。
