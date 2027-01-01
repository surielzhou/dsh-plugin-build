# Codex Chrome 的动作、观察与组合边界

2027-01-01 · 本机 macOS · dsh-chrome 对照点 `1d7f592`（`b03bb89` 同运行代码）。接口调查只读安装包资料、诊断源码和既有记录。文末另列 Codex 主会话用 Chrome 扩展在本地合成页面上的实测。

**最值得借鉴的是把确定的操作与末次观察放在同一次模型调用里。** 一轮可以先展开、按已知目标定位、点击，再读取结果。模型遇到新选择时才需要新证据。这个能力来自可组合的客户端操作。现有材料没有证明 Chrome 扩展把这些步骤实现成一个批处理命令，也没有证明它能原子提交或自动回滚。

## 证据和版本

本机路径以 `~/.codex/plugins/cache/openai-bundled/` 为根。以下文件名及行号相对 `chrome/26.1218.102019/`。以 `.codex-plugin/plugin.json` 的版本为准，`chrome/latest` 在检查时指向此版本。切换环境后重新核对文件，不以当前符号链接代替版本号。

| 证据 | 能证明的事 | 约束 |
|---|---|---|
| 安装包接口 | `browser/26.1218.102019` 与 Chrome 包的 `docs/api.json` 相同，SHA-256 为 `61aed19be82c8d075ad9e4ca893b960a3ac4754890c0285bae691caa84882569`。两包 `scripts/browser-client.mjs` 也一致，SHA-256 为 `c497c5fd19b650171b8ef608ed772f07b0480b3e464fb230d5835d1c0c6a8735` | 用 `shasum -a 256` 比对发布文件。相同文件可以服务不同后端，不能推导两边的权限、会话和能力相同。未解包、反编译或复制客户端 |
| 能力声明 | `docs/api.json` 的 `Browser`、`Tab` 分别暴露能力列表。`docs/documents.json` 第 56、91、114、147 行附近按后端或所需成员选择参考资料 | 共享清单将 `Tab.ax` 标为对 `extension` 默认不开放。`docs/accessibility.md` 依赖该成员。须以选中连接的有效接口为准 |
| 当前会话工具 | Computer Use 上层工具声明了 `getAXState`、`selectText`、`setValue`、`paste` 等。另有 `computer-use/1.0.1002638/.codex-plugin/plugin.json` 版本记录 | 上层工具与浏览器客户端是两层接口。包版本不能证明当前运行服务或 Chrome 扩展的构建号，也不证明某个标签可调用所有接口 |
| 已观察行为 | [同一合成页面的操作记录](chrome-interaction-review.md#可借鉴的操作方式)记载了树差异、弹层卸载后编号复用、同一次工具执行中按角色点击两次再读回。遮挡时命令结束也可能没有目标效果 | 历史记录与本次合成页面核验分别保留。更早的[本机桥观察](codex-chrome-local-evidence.md)对应 `26.1218.51550`，只作历史参考 |

[官方扩展说明](https://learn.chatgpt.com/docs/chrome-extension)和[内置浏览器说明](https://learn.chatgpt.com/docs/browser)区分日常浏览器和独立资料环境。评测报告需明确所用后端。页面提供的数据不能自行增加任务权限。

## 从一次调用看职责

下表的 API 名和行号均指上述版本的 `docs/api.json`。同名 Playwright 接口只按客户端实际声明的子集讨论。

| 边界 | 可核对的接口与语义 | 对 dsh-chrome 的约束建议 |
|---|---|---|
| 浏览器、用户标签与已接管标签 | `BrowserUser`、`Tabs`、`Tab`（178–543），`BrowserUserTabInfo`（1916）。先从用户标签中选择，再 claim 成可操作对象。外部提及需核对当前列表中的身份和页面信息。见 `docs/tab-claiming-chrome.md` | 会话持有的标签、当前文档、当前快照是不同对象。切换连接、重新认领、刷新文档时分别校验，不能靠复用数字编号恢复旧写入 |
| 回合结束及失联 | `docs/tab-cleanup.md` 区分新建临时页、用户页、交付页和待接续页。`docs/browser-troubleshooting.md` 区分失效标签与浏览器断连 | 临时页可清理，用户页释放控制。连接丢失后重建绑定，单个标签过期只重新取该标签。保留标签不自动保留审批或引用 |
| 观察 | 可用时，`AXAPI`（544–763）区分读状态、展示状态、截图和关联截图的状态。单取截图不会推进树基线。`AXStateOptions`（1967）允许请求全量。`docs/accessibility.md` 11–19、41–45 说明增量读取和最新元素编号 | 返回差异时说明观察范围与省略项。缺少目标可能源于截断。截图辅助视觉判断，不能让旧 ref 恢复有效。对照[观察与游标](../../lib/observation.js) |
| 目标和作用域 | `DomCUAAPI`（872）、`PlaywrightAPI`（965）、`PlaywrightFrameLocator`（1161）、`PlaywrightLocator`（1238）。可在可见 DOM、角色和名称、标签、文本、局部容器或 frame 范围定位。可按精确名称过滤，再核对数量和可见性 | 区分已绑定节点与下一步才出现的目标。现有 ref 不可因重名自动换目标。后出现的控件只在原授权文档中按预定条件唯一匹配，歧义就停。对照[步骤约束](../../lib/action-plan.js)和[节点身份](../../lib/plan-targets.js) |
| 输入与选区 | `AXAPI`、`AXSelectTextOptions`（1983）、`AXSelectionType`（2184）及 `docs/accessibility.md` 47–52。可整值设置、向光标输入、按前后文选中重复文本、定位光标或向选区粘贴。设置值与失焦是不同事件。定位器也区分 `fill`、`type`、逐键输入与按键 | 输入意图先区分整体设置、局部替换和光标输入。焦点、选区与写入后读回是独立条件。不能把两边同名 `fill` 等同，dsh 的 [fill](../../lib/form-actions.js) 可处理多个字段。未找到 Codex 对特定虚拟编辑器的内部实现证据 |
| 等待、导航和页面结果 | `PlaywrightAPI` 支持等待 URL、加载状态和与动作关联的导航。`PlaywrightLocator.waitFor` 有出现、消失、可见、隐藏等条件（2214）。可读文本和属性。页面 `evaluate` 声明为只读作用域，清单未列出 `isChecked` | 等待业务条件，与确认是否已派发分开。页面导航后允许在确认权限的情况下重新读取，禁止因读取失败重放不确定写入。保留 [JS 求值与 CDP 独立审批](../../README.md#安全模型) |
| 基于画面的交互 | `CUAAPI`（764）用视口坐标点击、拖动、滚动。`ScreenshotOptions`（1951）中裁剪框基于文档左上角、单位为 CSS 像素，也可请求整页 | 全页、裁剪和视口坐标不可混用。目标层、滚动位置、缩放或文档改变后重新观察。保留[当前视图约束](../../lib/visual.js) |
| 文件及模态框 | `docs/file-uploads.md` 和 `PlaywrightAPI.waitForEvent` 声明先监听再触发文件选择或下载。`PlaywrightFileChooser`、`PlaywrightDownload`（1581–1619）可核对多选与下载路径，后者可能为空。`Tab.getJsDialog` 单独处理页面对话框 | 触发按钮、选择文件、服务器接收是三个结果。[现有上传和下载](../../README.md#当前能做什么)使用文件输入引用及显式 URL 等契约。高风险行为保留单独授权，不能因对话框出现自动确认 |

本机有可直接核对的诊断实现。`scripts/chrome-is-running.js` 的 `findRunningChromeProcesses`、`scripts/check-extension-installed.js` 的 `getChromeExtensionInstallStatus` 与 `scripts/check-native-host-manifest.js` 的 `getNativeHostManifestStatus` 分别检查浏览器进程、扩展安装状态、宿主清单及预期来源。三类结果与当前标签是否可用分别处理。这里只读取诊断源码，未运行诊断或访问个人资料。

## 一轮能做到哪里

`docs/accessibility.md` 第 11–19、53、66–71 行描述在同一次 REPL 调用中组合动作与观察，也描述用定位器减少中间读树的机会。共享清单的 23 个接口里没有名为 `batch` 或 `replaceText` 的成员。只能据此确认**组合表达能力**。客户端内部调度、跨进程往返、逐步等待预算、撤销机制与状态判断算法仍未知。

- **展开后预览**。用户已给出按一次 Preview 的意图，且有证据可明确角色和作用域时，先点 Options，等唯一的新目标可用，点击后读取预览内容。若只知标题，角色尚无依据，或同时出现两个同名控件，返回观察。不能为了批次采用率猜角色。
- **同字段先写后改**。首写前可检查操作类型、字段能力和授权。后续替换依赖的旧值应在执行该步时按同一目标重新核实。若前一步写入已发生，第二步拒绝后应显示部分完成。当前[编辑预检](../../lib/editable.js)仍有[前序步骤改变匹配文本的问题](https://github.com/surielzhou/dsh-plugin-build/issues/127)。
- **两个复选框**。按目标状态操作，第二项处理完再同时核实两项。若后一项撤销前一项，返回冲突。已有[双项终检](../../lib/check-targets.js)可作为对照。两次成功派发不能直接计为业务成功。

[Playwright 定位器](https://playwright.dev/docs/locators)会在每次操作前重新定位元素，[可操作性检查](https://playwright.dev/docs/actionability)按动作检查可见性、稳定性、命中等条件。这些是上游语义参考。Codex 客户端暴露相近的入口，不足以证明它沿用全部上游实现。尤其当重绘把同名节点换成另一条记录时，dsh 应维持原来的身份检查。

验收应拆开[模型决策、工具调用与批内动作](../../evals/runner/decisions.mjs)，再分别核对[页面事件](../../evals/runner/form-oracle.mjs)和[评测结果](../../evals/runner/form-report.mjs)。受约束计划在真实任务中的有效性，看模型在可安全组合的场景是否选用、遇到歧义是否正确停止，以及相同业务目标下的成本和耗时。脚本能执行、模型选择执行、业务成功各需独立证据。

## Chrome 合成页面核验

2027-01-01，Codex 主会话通过 Computer Use 选择 Chrome 的 extension 后端。仅在新建的测试标签中操作，结束后关闭测试标签和本机服务。没有运行 DSH、改个人配置或读取用户原有页面。每个场景一次，动作由评审者预先指定。结果支持接口可行性，不能推断自然采用率、速度、扩展内部请求数或无人值守可靠性。

复核方法用 [form-v8 判定器](../../evals/runner/form-oracle.mjs) 的 `createFormOracle` 为每个场景单独生成页面。临时服务只监听回环地址，按对象的 `path` 加载一次，把事件和完成请求交给该实例的 `handler`。离开页面后调用 `settle()` 读取计数。任务文本见[场景定义](../../evals/runner/form-benchmark.mjs)。下表哈希是 `fixtureSha256` 前 12 位。每行独立判定，均为 `ok=true`，无误目标、保存或提交。

| 场景与页面指纹 | 实际操作与观察 | 页面判定 |
|---|---|---|
| 双勾选 `cc107ccde906` | 初始树中两个目标均未选中。在一次工具执行中，按确切角色和名称依次对两个复选框调用 `check`，随后读取 AX 差异。两项都变为选中 | 8 个事件，终态同时满足 |
| 局部替换 `087909a36af7` | 用 `selectText` 加左侧上下文定位末词，只读核对焦点、选区 [10,14) 及原词，向当前选区键入 violet。先读回编辑结果，再展开，首次观察到 Preview 的按钮角色后点击，读回预览 | 11 个事件，其中 6 个输入事件。展开和预览各一次，内容匹配 |
| 延迟预览 `6dccb5652361` | 对照上一页已观察的同构控件，预先声明精确的按钮角色和名称。一次工具执行内检查 Preview 初始匹配数为 0，点击 Options，再用预定定位器点击 Preview，最后读 AX 差异。页面延迟 160 ms 打开弹层，调用方未插固定等待 | 4 个事件，0 个输入事件，展开和预览各一次，内容匹配 |
| 混合控件 `51bd1a8ccb83` | 同次执行依次勾选、填值、按精确标签选择 Region。第三步未找到匹配并超时。重新读取确认前两步已生效。此时 `getByLabel` 精确匹配数 0，`getByRole` 按 combobox 与精确名称匹配数 1，仅执行最后的 `selectOption` 并核对 South | 7 个事件，恢复后通过。首次组合未完整通过 |

**边界。** 延迟目标有先验角色，不能把本次结果等同于只给业务目标的盲测。混合项观察到了两种定位方式结果不同，未确定底层原因。控件的 AX 展示名、DOM 可访问名称与标签查询各有语境。失败时保留已完成前缀，仅在观察后确认尚未写入且新目标唯一时才继续。按键产生多个合法前缀与一次整体输入可以满足同一验收，输入事件数不能代替模型决策轮数。
