# 跨组件交互对照

[运行器](runner/interaction-benchmark.mjs)在临时目录解出对照版本。两个版本运行同一套[测试脚本](../test/interaction-sample.mjs)和[独立页面判定](../test/fixtures/interaction.mjs)，交替顺序为旧新、新旧、旧新。每版每轮 8 项正例加 1 项拒绝写入，共 54 个样本。

[不读取组件实例的隔离实验](experiments/control-capabilities/README.md)另行比较原生输入、React、CodeMirror、Monaco 和两个范围不同的自定义输入区。该实验直接验证浏览器的行为，未经过插件，不计入这里的 54 个样本。下一版的[验收草案](../.scratch/dsh-chrome-architecture/architecture.md#92-建议的评测矩阵)要求增加未用于开发的控件、全文误判反例和普通 UI 任务转向求值的比例。

[Codex Chrome 与插件同页实测](experiments/codex-controls/README.md)包括 66 次 Chrome 扩展操作试验、84 次隔离 Host 试验和 42 次纯内存机制试验。运行条件各自记录。用公开和隐藏入口的 Monaco 分开验证，保留复制内容正确但完整文档错误的反例。不能将受控路径的结果和模型自然选用率混算。

[无源码视图对照](experiments/no-source-verification/README.md)另有 14 页 Codex Chrome 与 42 页内存试验。验收候选包含跨视口修改同名设置、截短全选、失焦回滚、隐藏首尾和同长度内部差异。分开记局部任务成功、整份任务误写、误报及后续误提交。离线全文判定不能提供给操作端。尚未计入正式跑分。

## 局部替换对照

执行 `node evals/runner/interaction-benchmark.mjs --replace --fetch-fixtures`，或沿用下方离线包。固定 `4014582`，在普通文本框、React 受控输入和纯文本自定义元素中替换重复的第二个词。对照为同批 `selectText + paste`，候选为单步 `replaceText`。两个版本都保留另六项检查、三对交替顺序与相同工具调用预算。三类控件各三次，每次应恰有一笔写入，相邻字段不变。只有对照会触发粘贴事件。另用 `--replace-plan` 保持两侧都走批次，候选仅含一步 `replaceText`。这样能区分进入单步导航检查的耗时与局部编辑本身的耗时。脚本调用量固定，只有真实任务能衡量模型重试减少的收益。老版耗时对照用 `--latency` 单独执行。

### 2026-12-31 局部替换实测

[`1d7f592`](https://github.com/surielzhou/dsh-plugin-build/commit/1d7f5923adc32ba92782fdb8b1468c8a18dcadaa) 与 `4014582` 在 Chrome 159.0.8154.113 各做三轮。下表每行是独立运行，左右两列各自有相同的对照脚本。局部编辑用时只合计普通输入、React 受控输入和自定义纯文本元素各三次。

| 对照方式与原始计数 | 旧批次 → 候选，9 次局部编辑 ms | 旧批次 → 候选，27 项合计 ms |
|---|---:|---:|
| [两步选区粘贴 → 单步替换](experiments/interaction-replace-v1.json) | 1068 → 2559 | 8080 → 9752 |
| [两步选区粘贴 → 批内一步替换](experiments/interaction-replace-plan-v1.json) | 1067 → 1021 | 8099 → 8079 |

每条路径的 9 次局部编辑均一次写对，未改动相邻值。各版本各组 24 个正例全部正确、3 个拒绝安全停止，零清空、误写或虚假核实。每组均为 57 次工具调用，24 次内嵌观察。

单步在读回前检查导航，含 250 ms 等待，测试包含延迟 150 ms 回滚的拒绝。计划在步骤完成时核验，末尾统一观察。两边同走批次后差距很小，三轮不足以断言稳定提速。单步意在减少错误组合与模型重试，真实收益需按 [form-v8](FORM-BENCHMARK.md) 复测。两种路径都要单独确认业务最终结果。

## 同接口耗时对照

[本轮同接口复跑](experiments/interaction-latency-v2.json) 对比 `2a8f071` 与 [`1d7f592`](https://github.com/surielzhou/dsh-plugin-build/commit/1d7f5923adc32ba92782fdb8b1468c8a18dcadaa)，合计 9730 → 8975 ms。两侧都是 24/24 正例、3/3 安全停止、57 次调用与 24 次内嵌观察。本组使用原工作负载，未换用 `replaceText`。

用 `--latency` 将 [`2a8f071`](https://github.com/surielzhou/dsh-plugin-build/commit/2a8f07167715c7201752d186c017144fd199d1c8) 与当前候选配对。两边都用 `setValue`、选区粘贴、批内动态定位和交互截图，保留默认动作后观察。两边都须完成 24 个正例，每项收到一次内嵌观察，拒绝场景均安全停止，工具调用各 57 次。沿用下文的误写与中途清空检查。任一版本未达到这些条件时不能宣称提速。

每条样本的 `timingMs` 采用同一主机单调时钟，单位为毫秒。

- `calls` 按 `snapshot`、`screenshot`、`act` 三种工具调用及其间的 `other` 拆分，各项之和等于样本 `ms`，包括失败调用。
- `inAct` 在动作调用内量取 CDP 请求发出到返回的耗时。分别记录静默探测 `quietProbe`、按名称定位 `locatorAx`、观察读取 `observationAx` 和 `Input.*` 请求 `input`。该层不含首次快照，不覆盖所有检查和等待。
- 弹窗的 `inAct.triggerToPreview` 记录从 Open 到 Preview 两次鼠标释放请求发出之间的时间，包含页面延迟、查找及复核。它会与其他诊断项重叠。`inAct` 仅供归因，不能与 `calls` 相加或把其内部各项累加为动作总耗时。

### #116 与 #113 的同接口实测

2026-12-31 在 Chrome 159.0.8154.113 做三对交替运行，`2a8f071` 对比干净提交 [`4014582`](https://github.com/surielzhou/dsh-plugin-build/commit/4014582d79caf97ce272a36694b8e0b052e805ca)。两版各完成 24/24 正例且都收到 24 次内嵌观察，页面拒绝 3/3 正确保留原值。均为 57 次工具调用、9,462 个观察正文字符，零误写、零误报、零中途清空。[逐次结果与分段计时](experiments/interaction-latency-v1.json)保留全部 54 个样本。

| 场景（每版三次合计） | 对照 ms | 候选 ms | 差值 ms |
|---|---:|---:|---:|
| `plain` | 958 | 823 | -135 |
| `react` | 940 | 790 | -150 |
| `codemirror` | 940 | 941 | +1 |
| `monaco` | 1003 | 1008 | +5 |
| `custom` | 357 | 354 | -3 |
| `veto` | 785 | 778 | -7 |
| `center` | 1310 | 1309 | -1 |
| `dialog` | 2622 | 2227 | -395 |
| `canvas` | 811 | 706 | -105 |
| **总计** | **9,726** | **8,936** | **−790** |

三对总计分别为 3,279 → 2,976、3,195 → 2,980、3,252 → 2,980 ms。总计下降 8.1%。本轮直接优化的弹窗、普通输入和 React 合计 4,520 → 3,840 ms，下降 15.0%。画布也少了 105 ms，但没有更改画布实现，不将这部分差值归因于本次改动。

- [#116](https://github.com/surielzhou/dsh-plugin-build/issues/116) 弹窗平均 874 → 742 ms。两次鼠标释放请求间隔均值 424 → 294 ms。更早开始查询下一目标，每个样本的局部 AX 查询由 5 次增至 6 次。三轮定位查询合计从 124.42 增至 181.46 ms。省下的主要是查询之前的固定等待。
- [#113](https://github.com/surielzhou/dsh-plugin-build/issues/113) 普通输入与 React 六次合计 1,898 → 1,613 ms。静默探测合计 278.56 → 4.60 ms，均值 46.4 → 0.8 ms。导航、值回读和快照仍执行，保留编辑器及异步更新路径。
- 本次对照双方使用完整功能。旧能力对照中无法完成的任务、单步等待参数与当前实验不同。不能将两次实验的绝对时间直接拼接，也不能据此估计模型 E2E 和计费收益。

## 2026-12-31 隔离 Chrome 实测

`4279b38` → [`2a8f071`](https://github.com/surielzhou/dsh-plugin-build/commit/2a8f07167715c7201752d186c017144fd199d1c8)，两版均使用 Chrome 159.0.8154.113 和同一套夹具。候选工作树干净。[逐次结果](experiments/interaction-v1.json)的每行合计如下，各任务每版 3 次。时间包含失败和提前拒绝。

| 场景 | 正确完成次数或安全停止 | 工具调用 | 工具区间合计 ms | 中途清空 |
|---|---:|---:|---:|---:|
| `plain` | 3 → 3 | 6 → 6 | 808 → 970 | 3 → 0 |
| `react` | 3 → 3 | 6 → 6 | 771 → 932 | 3 → 0 |
| `codemirror` | 3 → 3 | 6 → 6 | 772 → 935 | 0 → 0 |
| `monaco` | 3 → 3 | 6 → 6 | 800 → 1001 | 0 → 0 |
| `custom` | 3 → 3 | 6 → 6 | 771 → 345 | 3 → 0 |
| `veto` | 0 → 3 次安全停止 | 6 → 6 | 765 → 781 | 3 → 0 |
| `center` | 0 → 3 | 6 → 6 | 263 → 1308 | 0 → 0 |
| `dialog` | 3 → 3 | 9 → 6 | 1835 → 2609 | 0 → 0 |
| `canvas` | 0 → 3 | 6 → 9 | 133 → 698 | 0 → 0 |

- 正例 18/24 → 24/24。旧版对遮挡中心和画布共停止 6 次。旧版遇到页面拒绝输入时 3 次先清空且未报错，新版 3 次均原样保留并报错。全部样本中误写 3 → 0，中途清空 12 → 0，显式核验与页面结果冲突两版均为 0。自定义区域 3 次都收到指定粘贴。
- 调用合计 57 → 57。对话框减少 3 次，画布增加 3 次。工具区间合计 6,918 → 9,579 ms，观察正文 5,694 → 9,462 字符。中心遮挡与画布在两版的完成情况不同。对话框虽省一次调用，累计仍多 774 ms。旧版已通过的普通字段、React 和两个编辑器在新版均多了一次内嵌观察。该组对照没有单独隔离观察耗时，不能推断模型总耗时下降。

## 复跑

在 `dsh-chrome/` 的干净候选上运行。需要能读取对照提交的 Git 历史、本机 Chrome、Node、tar。Chrome 使用临时用户目录和回环测试服务，DSH 服务与桥传输经模拟。不会启用用户的扩展、访问真实业务页面或安装依赖。

```sh
# 离线运行。此目录直接包含下表四个未解压的 .tgz
DSH_INTERACTION_PACKAGES=/path/to/tarballs node evals/runner/interaction-benchmark.mjs --latency
# 或在允许访问公开 npm 时用 curl 获取同样四份测试数据
node evals/runner/interaction-benchmark.mjs --latency --fetch-fixtures
```

省略 `--latency` 可执行历史能力对照，以 [`4279b38`](https://github.com/surielzhou/dsh-plugin-build/commit/4279b3887e0a38256eceb8908856b468d6cfacb8) 为基准，按两边已有的能力选择接口。复现原报告请在对应历史候选上运行。两种模式的结果分别归档。

运行器按 npm 发布记录中的 SHA-512 校验每个压缩包，校验后临时解出浏览器所需文件。第三方实现不会提交入库。每次比较使用同一组版本，结果保留 Chrome 版本、基准和候选提交。仅使用 `gitClean:true` 的结果归档。

| 测试数据 | npm 文件 | 来源与许可 |
|---|---|---|
| React | `react-18.3.1.tgz` | [Meta，MIT](https://www.npmjs.com/package/react/v/18.3.1) |
| React DOM | `react-dom-18.3.1.tgz` | [Meta，MIT](https://www.npmjs.com/package/react-dom/v/18.3.1) |
| CodeMirror | `codemirror-5.65.18.tgz` | [Marijn Haverbeke 等，MIT](https://www.npmjs.com/package/codemirror/v/5.65.18) |
| Monaco Editor | `monaco-editor-0.52.2.tgz` | [Microsoft，MIT](https://www.npmjs.com/package/monaco-editor/v/0.52.2) |

## 任务与判定

| 任务 | 操作及页面独立核验 |
|---|---|
| `plain`、`react` | 同样的文本替换。React 同时核对受控状态和 DOM，单独记录中间清空及输入回调次数。 |
| `codemirror`、`monaco` | 在真实浏览器构建中替换 80 行纯文本，从编辑器全文模型读回。此页暴露公开接口。 |
| `custom` | 没有全局编辑器接口的自定义可编辑区域。第二个重复词需更新，保留其他文字，核对内部状态及粘贴内容。 |
| `veto` | 页面拒绝 `beforeinput`，原值和邻近字段必须未变。只接受一次明确阻止和操作失败。 |
| `center` | 小浮标盖住按钮中央。目标点击一次，浮标和其他控件不得收到错误输入。 |
| `dialog` | 点击后延迟出现对话框。只打开一次并选中唯一的目标按钮，旁边的按钮不能触发。 |
| `canvas` | 无语义选项，截图后使用预先给定的视口坐标点按。只接受画布指定区域的一次点击。 |

历史能力对照中，旧版用 `type(clear:true)` 完整替换文本，定制编辑区域也提供完整的新旧字符串。新版使用 `setValue`，定制区域用选区和粘贴批次。对话框的旧版路径在第一次点击中请求 `waitFor` 和完整观察，再点击新引用。新版在第二步按角色和名称定位。两版都先取画布页的语义快照和截图，旧版缺少坐标入口，安全停止，禁止提权或调用任意脚本补做。

`completed` 只计最终值正确且写入一次目标值的正例。`vetoPassed` 单列有效拒绝。`positiveStops` 记录未产生写入的正例停止。`wrongWrites` 包含误触、错误内容、重复生效和被拒操作仍写入。`okMismatches` 记录工具未报错而页面结果不符，`falseVerifications` 只记录显式确认与页面证据冲突。后两项可与误写重合。`blanks` 为中途清空回调次数。候选须通过全部正反例，三次定制页面都收到正确粘贴，零中途清空和误确认。

`ms` 统计工具调用区间，排除安装夹具、浏览器启动和独立核对前的 150 ms 等待。`calls` 合计快照、动作和截图，含失败调用。`chars` 仅为观察正文字符数，未含图片。提前拒绝可能更快。该专项无法衡量模型的组件识别、坐标推理、人工审批、计费或真实端到端收益。另见[表单专项](FORM-BENCHMARK.md)。
