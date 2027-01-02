# dsh-chrome

> 阶段：`Usable`（M1–M3 实现完成，S1–S6 最终验收通过；已知限制见下） · 详细进度见 [STATUS.md](STATUS.md) · 最终验收见 [FINAL-ACCEPTANCE.md](docs/FINAL-ACCEPTANCE.md) · 可开工规格见 [dsh-chrome-bridge.md](docs/specs/dsh-chrome-bridge.md)

## 这是什么

`dsh-chrome` 是 DSH 的浏览器能力插件：让 DSH 的 Agent **在用户明确授权后，操作日常 Chrome 的登录态和已打开标签页**。

实现是自研 **Chrome MV3 扩展 + native messaging host + DSH Host-only bundle**：

1. **Chrome 扩展**（`extension/`）：连接本机 native host，提供 tabs、`chrome.debugger`/CDP 和最小 popup。
2. **Native messaging host**（`native-host/dsh-chrome-host.py`）：由 Chrome 启动，把 4 字节长度前缀的 native messaging 帧转发到 UDS。无 TCP 端口、无配对码。
3. **DSH Host 插件**（`index.js` + `lib/`）：UDS server（`$DSH_HOME/chrome-bridge/run/`）、`chrome_*` 工具、站点授权、blocklist、审计和 `/chrome-sites`。

## 当前能做什么

**已实现：**

- 本地桥：extension ↔ native host ↔ UDS ↔ Host；handshake（protocol v1）、连接丢失、超时/取消、socket 0700/0600、`current.json`。
- `chrome_tabs`：`list` / `create` / `claim` / `release` / `activate` / `close` / `group` / `mark`。当前 Session 只能操作自己 claim/create 的 tab。`create` 带非空 http(s) URL 与 `chrome_act navigate` 一样需先过 blocklist + 站点授权；`about:blank` / `list` 等纯标签管理不要求站点 grant。重新认领可保留同一文档的快照，但旧游标失效。`claim` 只在实际清除具体快照时返回 `invalidatedSnapshotId`。
- `chrome_snapshot` 默认读取无障碍树（AX），给出短 ref 和可用的控件状态。`mode:"text"` 读取可见文本。默认上限为 12,000 字符、400 节点。支持 `interactiveOnly`、`within` 及游标续读。
- `chrome_act` 可执行单步或用 `batch` 顺序执行一组动作。单步支持 `navigate`、`back`、`forward`、`reload`、`click`、`focus`、`selectText`、`paste`、`setValue`、`replaceText`、`type`、`select`、`choose`、`fill`、`point`、`drag`、`scroll`、`key` 和 `wait`。写入、导航、重载或新快照使旧 ref 失效（`STALE_REF`）。可用 `observe` 在同一次调用中获得新引用。
- 使用引用时，Host 在解析节点和调用页面函数前核对主文档。点击在移动鼠标和每次按下（`mousePressed`）前复查。为保持按下和释放成对，`mouseReleased` 和 `keyUp` 沿用原连接与标签归属，期间另取快照不打断释放。输入会在聚焦和 `Input.insertText` 前分别检查。上传在设置文件前再次检查，并使用已解析节点的 `objectId`。检查和写入是独立的 CDP 请求。
- 同 URL 重载后请重新获取快照。引用编号输错不会使当前快照失效。文本等待超时后，只有确认原文档未变才能继续用旧引用。`chrome_eval` 或 `chrome_upload` 进入执行后，即使连接调试器失败或上传文件复查失败，也会清除目标标签页的原快照。参数预检拒绝且页面未变时，原引用仍有效。
- 动态跳转到已授权站点会在同一调用中补记目标站点审计。未获授权时隐藏目标页标题和 URL。断连后旧动作停止向新连接发请求，重新认领时先核对页面，避免重复写入。
- `chrome_screenshot`：viewport 或 `fullPage: true` 的 PNG 截图，通过 DSH attachment 服务返回图像附件 + tab 元数据，不入默认快照；已真实验证视图与整页截图。
- 显式 `navigate`、`back`、`forward` 以及 `click` 的 anchor `href` 在动作前按目标 origin 过站点授权（新 origin 需要重新授权）；只支持 `http(s)` 与 `about:blank`，其它 scheme 直接 `TAB_RESTRICTED`。
- turn 结束时清理未标记的 Session 自建 tab（用户 claim 的 tab 只释放控制不关闭；`mark deliverable/handoff` 的创建 tab 保留）；同一 tab 的 `chrome_act` 写入按到达顺序排队串行。
- 桥断连后，所有 Session 的标签页归属和旧引用失效。快照、截图、页面动作、JS 求值、CDP 和上传都绑定授权时的连接和标签页。即使重连后标签页编号相同，也不能沿用未执行的旧审批。扩展在断连后 2 秒快速重试一次，之后回落到 30 秒 alarm。重连后请重新 `chrome_tabs list/claim` 并获取快照，先核实上次写入结果再决定是否重试。
- 同一连接内重新认领已持有的标签页，旧调用不能继续派发命令。`claim` 在授权范围内比对当前快照的完整 URL 和主文档加载标识，不能复用 `Allow once`。重载、无法确认文档或缺少授权时会提示旧引用失效，请重新运行 `chrome_snapshot`。
- 核对期间若另取了快照且仍有权读取，Host 会复核新快照，并返回最后读取的标签页地址和标题。若站点许可被撤销，仍可认领标签页，无法确认的旧引用会失效。若另一工具已使快照失效且没有有效的新快照，认领结果也会提示重新取快照。
- 最多核对三轮。若最后一轮同时出现新快照和撤权，认领成功，旧引用失效。仍有权核对但页面持续变化时返回可重试的 `ACTION_FAILED`，取消时返回 `CANCELLED`。两种情况下都不替换归属。
- 文档未变时重新认领可沿用快照。若旧调用已发出可能修改页面的请求，调用结束时仍会清除继承的同一份快照。期间另取的新快照有不同的编号，旧调用失败时不会清除它。新归属已导航，或重新认领后仅有动作返回的 URL 和标题时，旧调用迟到的错误也不会覆盖这些记录。
- 同一标签页上，写请求发出、快照发布和清空都会更新版本。旧操作发现版本已被替换时停止，通常报 `STALE_STATE`，旧引用报 `STALE_REF`。丢失连接、访问被拒或调试器忙等错误保留各自的错误码。新快照仍可用。当前操作确认标签消失时返回 `TAB_NOT_FOUND` 并释放该页，其他标签页保留。
- `wait.for` 每轮核对标签与主帧，在页面内再次比对地址并匹配标题或正文，只回传是否命中。导航轮询中发现站点失去授权时，停止读取页面内容并隐藏地址和标题。
- 站点授权：标准 origin 四选项 `Allow once` / `Allow for this site` / `Allow for all sites` / `Decline`；`this site` / `all sites` 写入 profile 级 `storageDomain`。
- `/chrome-sites`：`list` / `revoke <origin>` / `revoke-all`（关闭 Allow for all sites）/ `block <origin>` / `unblock <origin>` / `clear-audit`。
- 基础审计在 profile 中最多保留 1000 条、30 天，不含页面正文或文件路径。条目字段为 `{ at, sessionId, callId?, tabId?: number, connectionEpoch?: number, connectionLost?: boolean, claimChanged?: boolean, tool, origin?, actionClass, decision, reasonCode?, autoDenied?: boolean, snapshotInvalidated?: boolean }`。
- `connectionEpoch` 标识连接。回放遇到 `connectionLost` 时清除该连接的所有页面证据。同一连接内标签页归属变化时，`claimChanged` 仅涉及该页。Host 确认原快照失效时记录 `snapshotInvalidated`。`tabs.claim.verify` 记录主帧核对的授权决定。排队写入时若授权已被撤销，不再记录许可或读取主帧。HTTP(S) 只记 origin，`about:blank` 没有 origin。
- 子 Agent 不暴露 `chrome_*` 工具（`agent/created` 时 restrict + `tools/pre-execute` 再检查）。
- Host `Config`（带默认）：`snapshot.maxChars` / `maxNodes`、`timeouts.*`、`approvalTimeoutMs`、`audit.*`、`connection.*`。
- 扩展 popup：连接状态、重新连接、debugger 被取消后的 Resume，以及 5 个能力开关（默认全关；`history`/`upload`/`download`/`eval`/`cdp` 均已接入 Host 决策）。
- **M3 高风险五件套**（始终注册，能力开关关闭时 `CAPABILITY_DISABLED`）：
  - `chrome_history`：搜索浏览历史（query / from / to / maxResults）；需要 History 开关，每次经 `ctx.approval` 单独确认。
  - `chrome_eval` 在已认领标签执行 JavaScript。请用 `summary` 简述动作、目标和副作用（单行，最多 120 个字符，不含敏感信息）。插件把说明、整段表达式的潜在写入及网络风险放在审批请求开头，仍需每次审批。旧调用缺少摘要时明确标注，未命中规则也不能证明只读。执行后旧 ref 失效。
  - `chrome_cdp`：单条 CDP method；需要 Complete CDP 开关 + 每次确认 + 当前站点授权；allowlist 只含安全域（Accessibility/Audits/Console/CSS/DOM/DOMDebugger/DOMSnapshot/Emulation/Fetch/IO/Input/Inspector/Log/Network/Overlay/Page/Performance/Runtime/Tracing/WebAudio）；cookie/storage/target 等危险域或方法总是 `CDP_METHOD_NOT_ALLOWED`，结果 bounded。
  - `chrome_upload`：`tabId?` + snapshot 的 `ref` + `files: string[]`（必须是已存在的绝对文件路径）；审批卡显示全部绝对路径；实际调用 CDP `DOM.setFileInputFiles`，可用后旧 ref 失效。需 Upload 开关 + 当前站点授权 + 每次审批。
  - `chrome_download`：`action: "download"` 时接受绝对 http(s) `url` 与可选纯文件名 `name`；目标 URL 的 origin 必须先过 blocklist + 站点授权（与读取/导航同一站点边界），并需 Download 开关 + 每次审批。Chrome `downloads.download` 完成后由 Host 移入 `$DSH_HOME/chrome-bridge/downloads/` 并返回最终路径；`action: "list"` 仅列管理目录内文件，不接受目录/任意目标路径。

## 长表单操作

单个输入框优先用 `type`。确认多个普通输入框属于同一表单后可用 `fill`，只传 `fields[].ref`，不传顶层 `ref`。原生下拉使用 `select`，带明确关联的 ARIA 组合框或列表使用 `choose`。无法确认控件类型或归属时先核对。仅在明确要求确认、且是无表单和候选项的独立文本或搜索输入框时使用 `pressEnter`。若操作部分完成或状态不明，先读取结果，避免重放。

先在本 Session 已认领的页中调用 `chrome_snapshot({"interactiveOnly":true})`。`[checked=false]`、`[checked]`、`[checked=mixed]` 和 `[checked=?]` 分别表示未选、已选、部分勾选和未知。缺少属性不能当成否定。页面有主区时，聚焦模式会折叠导航等区域，传 `within` 和容器 ref 可展开指定范围。

| 目的 | `chrome_act` 参数示例 |
| --- | --- |
| 勾选后继续操作同组控件 | `{"action":"click","ref":"e3","observe":"diff"}` |
| 等异步选项出现再读取 | `{"action":"click","ref":"e9","waitFor":{"text":"已加载","timeoutMs":5000},"observe":"full"}` |
| 精确选择关联列表中的选项 | `{"action":"choose","ref":"e12","option":"加急","observe":"diff"}` |
| 在独立文本或搜索输入框确认 | `{"action":"type","ref":"e17","text":"2027-01-18","clear":true,"pressEnter":true}` |
| 填同一表单的普通字段 | `{"action":"fill","fields":[{"ref":"e21","text":"甲"},{"ref":"e22","text":"乙"}],"observe":"full"}` |

编号仅为示例，每次使用最新结果中实际展示的编号。已有快照、持续站点授权且操作后仍为同源时，单步点击、文本操作、选择、填表和按键默认附带 `diff`。坐标操作无需旧快照也会尝试观察。`batch.steps` 默认在末尾观察，旧版 `targets`、导航、滚动和等待需主动指定。用 `observe:"none"` 关闭。`diff` 会附带附近控件的新引用，局部读取不足时可能扩大范围。省略行不代表删除。`full` 按现有预算取新快照。截断时按提示传 `chrome_snapshot({"cursor":"返回的游标"})`，可同时传 `tabId`、`maxChars`。这是冻结内容，续读会替换上页引用。游标最多有效 60 秒，操作改页、重载、重新认领或缓存淘汰后需重新读取。

- `click` 先等滚动后的布局稳定，再在悬停前和按下前核对目标，包括开放 Shadow DOM 内的普通后代。`OBSCURED` 表示遮挡或位移。交互完成后才开始 `waitFor`，支持 `text`、`selector`、`quiet` 三选一，默认超时 5 秒，最长 60 秒。静默不保证异步结果已到。
- 原生下拉用 `select`。`choose` 要求可核实的 ARIA 列表关联或直接指定 listbox。查找与选中核对限 5 秒，独立于 `waitFor`。单步 `type` 不接受原生日期时间控件。这些控件用下方 `steps` 的 `type`。`pressEnter` 只允许独立的 `text` 或 `search` 输入框。
- `fill` 限同一表单 1–10 个普通文本字段，默认替换，`clear:false` 追加。中断时区分已完成、已派发但失败、未尝试的字段，不自动回滚。`pressEnter`、`choose` 和 `fill` 可能触发页面脚本保存、提交或跳转。写后等待或观察失败时先读回实际结果，避免重复写入。
- `text` 续读仅覆盖已缓存的前缀，达到上限无法继续读取剩余文本。查找控件可改用 `chrome_snapshot({"mode":"ax","interactiveOnly":true})`。

在同一文档中，`observe:diff` 保留前次控件过滤条件，指定过 `within` 时直接按原容器过滤全树。其余局部 AX 读取最多等 1.5 秒。超时后重新校验当前文档和站点授权，仍有效时按原范围改读一次全树。差异观察的全树或文本读取每次最多 5 秒，均受已有更短超时限制。写入不会重发。若最终观察失败，先用 `chrome_snapshot` 确认页面和已写入项。

[本地四步向导验证和复测清单](evals/FORM-E2E.md)区分隔离浏览器对照与正式 Agent 评测。

### 通用交互

普通文本框和纯文本编辑区支持局部替换。把「red blue red」末尾的 red 换成 violet，单步或 `batch.steps` 都可用如下动作。`oldText` 和 `newText` 各 1–2048 个字符，原文及紧邻的 `prefix`、`suffix` 合起来须唯一匹配。工具选中原范围，写入一次并核对全文。未找到、仍有歧义或无法核对全文时停止。

```json
{"action":"replaceText","ref":"e3","oldText":"red","prefix":"blue ","newText":"violet"}
```

整段替换用 `setValue`，追加用 `type`。需要页面接收粘贴事件时，先 `selectText` 再 `paste`。同一批次对选区使用 `type` 会在首步前拒绝。`selectionType` 默认选中匹配文本，也可用 `before` 或 `after` 将光标放在两端。

```json
{"action":"batch","steps":[
  {"action":"selectText","ref":"e3","text":"red","prefix":"blue "},
  {"action":"paste","ref":"e3","text":"violet","expectedSelection":"red"}
]}
```

- 选区操作适用于可核对的普通文本框和纯文本编辑区。`focus` 聚焦字段。`paste` 要求目标仍持有焦点，传递一次纯文本粘贴事件，不读写系统剪贴板。同批次允许重复词，但必须仍是刚才选中的节点、范围与原文。单步可传 `expectedSelection` 核对唯一选区，空串要求光标已折叠。`verified` 仅表示操作时读回符合预期，保存结果还需另查。遇到不确定回执先读页面，避免重复输入。
- 展开后才出现、名称事先明确的控件可用 `{"action":"batch","steps":[{"action":"click","ref":"e7"},{"action":"click","locator":{"role":"button","name":"Preview"}}]}`。前面必须有显式引用。若下一步使用 `locator`，当前点击或按键完成后直接检查文档并等待该目标。已指定的 `waitFor` 仍优先。后续 `click` 或 `check` 按角色与无障碍名称精确匹配，最多等待 2.5 秒。预检已存在、重名、替换、提交或跳转控件均停止。涉及业务决策需单独确认。
- 普通控件优先用引用。中心被非交互层局部遮住时会复核同一控件的其他命中点。绘图区缺少可用引用时，先调用 `chrome_screenshot({"interactive":true})`，按返回的 `cssWidth`、`cssHeight` 换算视口 CSS 整数坐标，再单步调用 `chrome_act({"action":"drag","viewId":"截图返回的值","x":30,"y":40,"toX":80,"toY":60})`。`point` 只传起点。需要持续站点授权，凭据限当前视口和文档，30 秒内单次使用。画面或目标变化需重新截图。仅同一 Canvas 或 SVG 可拖动，点按也支持无交互语义的 div、span。拒绝跨框架、控件和弹层。派发后检查实际图形，不能据此判定绘制成功。

授权后执行失败会记录终态错误。仅有授权记录无法证明页面写入或动作完成。`fill` 所有字段均未派发时，若预检因控件或表单不合要求而停止，且原文档、认领、连接和授权都仍有效，可用当前引用改做单字段输入。

### 批次里的明确前提

以下示例先设定两个状态，再展开 Options。只有两个状态仍同时成立，而且 Preview 属于第 3 步打开的面板并在其中唯一，才会点击。引用编号以当前快照为准。

```json
{"action":"batch","steps":[
  {"action":"check","ref":"e1","checked":true},
  {"action":"check","ref":"e2","checked":true},
  {"action":"click","ref":"e3"},
  {"action":"click","locator":{"role":"button","name":"Preview","openedBy":3},"requires":[1,2]}
]}
```

`requires` 只引用前面可复核的设值步骤，编号从 1 起。引用 `fill` 时核对该步全部字段。恢复时也可用新快照上的 `{"ref":"e9","checked":true}`、普通非敏感文本的 `value` 或原生下拉全部已选值的 `values`。必须严格相等。没有写 `openedBy` 的定位仍要求全页唯一。指定 `openedBy` 时，打开前需有可验证的 `aria-controls` 或 `aria-owns` 关联，缺少关联就拆步观察。状态冲突、归属变化或结果未知时停止，重新核实后只规划剩余目标。

### 盲评场景的操作边界

- 编辑完整代码文档时用 `setValue` 或 `type` 配合 `clear:true`，明确给出 `text`，单步与 `batch.steps` 均可。仅在目标能唯一绑定到公开的 Monaco 或 CodeMirror 模型时替换并逐字核对。编辑器的可见行或隐藏输入不能证明全文正确。模型无法确定、只读、共用或发生替换时停止。`fill` 仅用于普通字段。[隔离对照](evals/INTERACTION-BENCHMARK.md)含固定版本的实际编辑器，生产站点如何暴露模型仍需复测。
- 点击、自动观察的表单动作或已释放的指针操作触发同源跳转时检查当前标签和主帧。观察被导航中断时至多重读一次。旧页输入来不及核实会标记 `resultKnown:false`，禁止重发。`chrome_eval` 派发后若执行上下文被导航销毁，核对新 URL 后可返回 `navigated:true` 与 `resultKnown:false`。它们仅证明页面跳转，不能据此确认工单创建或保存成功。先查页面，避免重复操作。
- 大页默认 AX 首屏保留文档标题，优先展示弹层、焦点区域以及有标题和少量控件的普通分区。`interactiveOnly` 仍过滤页面标题。普通 DOM 变化后，可以在有效期内续读同一文档的冻结内容。再次快照、写入、重载、重领、淘汰或游标已用时，按返回原因处理。
- 普通文本输入写入并验证后，自动观察在页面已加载且未发现异步反馈标记时可省去额外静默等待，仍返回新快照。编辑器、按回车、显式观察和带反馈的页面保留原等待。无标记的迟到变化可能错过，已知反馈时请设置 `waitFor`。精简视图也会保留状态或告警节点的直接文本。
- 单步及批次最后一步的动作后观察可在没有指定 `waitFor` 时短暂等待 SPA 变化。页面持续忙碌时返回 `settleState:busy`，此时应按可验证的业务条件继续检查。已知结果文本、选择器时优先显式指定条件。
- 站点与脚本许可仅授权对应技术操作。仅要求检查时，无权取消、申请、提交或改变业务范围。跨工具授权由 DSH 负责，见[分工及验证范围](evals/BLIND-BENCHMARK.md)。

### 批次操作

候选分支默认提供 `chrome_act` 的 `action:"batch"`。仅在站点已有持续授权时使用，无需重复申请授权。沿用旧配置项 `experimentalBatch: false` 可同时关闭两种批次入口。只有一次性授权时使用单步。

当所需引用和期望值已经明确，用 `steps` 在同一标签中完成 1–12 步操作。显式引用均取自同一次快照。后续新出现的控件可按上面的规则传 `locator`。遇到需要判断的新界面、提交、授权或跨站跳转时拆开执行。示例中的引用需换成本页实际值。

```json
{"action":"batch","steps":[
  {"action":"type","ref":"e3","text":"Item 1","clear":true},
  {"action":"check","ref":"e5","checked":true},
  {"action":"select","ref":"e9","values":["South"]},
  {"action":"choose","ref":"e11","option":"Express"}
]}
```

| 步骤 | 适用条件 |
|---|---|
| `focus`、`selectText`、`paste`、`setValue` | 参见[通用交互](#通用交互)。原生日期和时间也可用 `setValue` 传完整合法值。 |
| `type`、`fill` | `type` 支持普通文本、数字、邮箱、textarea、可确认的纯文本编辑区。原生 date、time、datetime-local、month、week 需 `clear:true` 及完整合法值。`fill` 仍限同表单普通字段。隐藏代理、富文本、密码、文件输入不在批量输入范围内。 |
| `check`、`select`、`choose` | `check` 设置原生或 ARIA 复选框、单选和开关的布尔状态。单选通过选择新目标切换。`select` 要求原生下拉的选项唯一可用。`choose` 可处理组合框自有输入和关联多选列表，选项消失时需要明确的选中证据。 |
| `click`、`key`、`scroll`、`wait` | 点击前检查目标及遮挡，链接、原生提交与重置控件分开操作。`key` 必须指定实际聚焦的 `ref`，Enter 与 `pressEnter` 需单独确认。优先用 `waitFor` 或 `wait.for` 等待可见结果。 |
| `navigate`、`back`、`forward`、`reload` | 只允许同源且必须是最后一步，跳转后重新观察。 |

`steps` 的执行时限不超过 30 秒，默认在最后一次性返回 `observe:diff`。多步对整页计算差异，保留原快照的范围。需要完整上下文时指定 `full`。每步返回 `status` 与 `dispatched`。`verified` 和 `skipped` 表示该步核对过目标状态，`completed` 只说明动作已结束。`failed`、`unknown` 或 `unattempted` 时核对页面再继续，禁止自动重放。页面脚本可能改变先前结果或触发保存。后续动作只用新引用。单步点击或选择在按下前被遮挡，且同一文档、连接、认领、权限和版本仍有效时，保留原引用。

同一表单或带名称的同一分区中有两个已知目标的原生复选框时，优先使用原有 `targets`，不要同时传 `steps`。

批次可用时，未截断的显式 AX 快照可提示同组两项的引用，包括 `interactiveOnly`。提示仅依据可访问性树，不能证明原生控件类型或代替用户指定目标。执行前仍校验分组、类型、身份、可用状态和权限。

```json
{"action":"batch","targets":[{"ref":"e12","checked":true},{"ref":"e13","checked":true}],"observe":"diff"}
```

目标表示期望状态。已满足的跳过。按顺序执行并复核，每次写入后旧引用按原规则失效。返回的 `batch.items` 按参数顺序列出状态与是否派发。异常时查看错误中的进度，先读回已写入或结果未知的控件，再决定下一步。页面脚本仍可能触发其他效果，不能整批重试。若最终 DOM 读回与本次观察里两个原节点的勾选状态均相符，`Verification complete` 按请求顺序给出新引用。仅核对这两个目标时无需再取快照。缺失、冲突或需要观察后续变化时另行读取。操作时限不占用动作后观察的独立预算。

`within` 也只接受最近一次观测的引用。旧容器不在最新结果时，去掉 `within` 或用 `interactiveOnly` 重新定位。AX 组合框可标记 `[editable]`、`[popup=listbox]` 或 `[popup=menu]`。这些属性用于区分交互方式，原生 `select` 和有明确关联的 `choose` 仍做独立校验。

参数预检失败、原生选择框类型或选项不匹配时，`No write sent` 表示本次调用尚未写入。按提示检查参数或重新读取控件。部分完成或派发结果不明时，先检查页面和回执，避免重复操作。

### 分支变更

[PR #98](https://github.com/surielzhou/dsh-plugin-build/pull/98) 按[操作规格](docs/specs/dsh-chrome-actions.md)开发，以下行为限分支候选。
- 主动快照和动作后观察使用相同的提示规则。表单内多个普通文本框可以提示 `fill`。双勾选和关联面板提示需要已生效的站点授权和批次开关。只在当前结果中找目标，续页不提示合批。状态消息、当前目标优先占用预算。同名控件可以带短行标题，仍须核对实际归属。
- 只有行内样式的可编辑区域也可以局部改词。限定为同一可见文本节点内的唯一非空范围，支持 `replaceText` 和 `selectText` 后受保护的 `paste`。有嵌套控件、隐藏文字、不可编辑子树或跨样式边界时停下。回执 `range` 只证明局部修改，不能据此覆盖整份文档或声明已经保存。
- 仅在首次悬停前遇到标有加载状态的非交互遮罩时，才在原预算内用最多 500 ms 等待同一控件重新可命中。模态框、禁用、换目标和已派发的输入不自动重试。动态目标在等待期间也复核 `requires`。
- `verification.goals` 按原步骤和字段从 1 编号，仅列出终检实际覆盖的范围。`conditions` 列出当时满足等待条件的步骤。`at` 区分读回、导航前和回车前。纯点击即使兼容字段 `finalVerified` 为真，仍是空目标、`state:unknown`。业务结果 `outcome` 保持未知，由模型另核对预览、版本或回执。附加观察失败不抹去已核实的目标。
- 丢失按下回执或取消时，鼠标最多在目标外尝试释放一次。已送出的释放不重试。指针捕获仍可能触发点击和提交，先核实再决定后续操作。
- 同标签的动作、上传、求值和 CDP 串行。写入期间拍到的中间结果不能作为后续依据。许可审计不可用时拒绝执行。回执的 `delivery` 只统计已发送、已回应和释放的写入指令，不证明业务生效。
- `steps` 支持 `requires` 与 `locator.openedBy`。在首写前检查已知冲突，按字段保留最终目标，核对步骤前提和批末状态。写后异常只在原授权和预算内读回，允许时附上新观察，`none` 不附页面内容。回执区分子项、终检和读取耗时。
- [隔离测试记录](STATUS.md#verification)覆盖多字段自依赖拒绝、选词粘贴后预览和跨组件替换。复测时请核对装载的插件与 PR 待测提交完全相同。
- [form-v9 复算](evals/experiments/form-v9/README.md)核实双勾选和混合表单的实际采用。后续用 [form-v11](evals/FORM-BENCHMARK.md) 同版采集，按原提交回放历史结果。
- 同一面板的展开按钮从折叠变成展开时允许自身文案变化。只有单个可用折叠按钮且声明了单一关联时才建议 `openedBy`。实际执行仍检查原节点、原归属、面板关联与范围内唯一性，不允许猜按钮名称。
- 差异观察保留状态栏、警报的直接文字。原生 `select` 或 `choose` 已核实但附加观察超时时，返回 `selected`、`verified:true`、`observationError:"TIMEOUT"`，旧引用失效。选项回滚或未核实的写入不能套用该结论。
- 编辑器写全文前也核对 `requires`，聚焦后前提失效则停止。多字段 `fill` 自身要写的字段不能作为这一步的前提，含经步骤号间接引用。已知冲突整批拒绝。
- 人工站点审批受 `approvalTimeoutMs` 和 DSH 取消限制，等待时间不消耗插件动作预算。预检、排队、执行和观察继续共享剩余预算。

## 最终验收与已知限制

- 最终验收清单：[docs/FINAL-ACCEPTANCE.md](docs/FINAL-ACCEPTANCE.md)。S1–S6 主路径通过；证据明细见 [STATUS.md](STATUS.md) 的 Verification。
- 高风险审批已实测：policy=`never` 自动拒绝 → `APPROVAL_DENIED`；policy=`ask` 下真实审批卡点击「允许一次」→ `chrome_history` 实际查询、`chrome_eval` 求值 2、`chrome_cdp Runtime.evaluate` 求值 4 均成功；`Network.getAllCookies` 在开关开启时仍在审批前 `CDP_METHOD_NOT_ALLOWED`。
- M2 真 UI 四选项授权与 `/chrome-sites` 全部命令已通过 CUA 实际验收；`chrome_upload` 已在真实页面成功设置 1 个文件并触发 `change`，`chrome_download` 已成功下载并返回管理目录路径。Chrome 重启与带状态的 DSH 重启均已验证自动重连、旧绑定作废、re-list/re-claim 与 grant 保留；写不重放有 bridge 单测（`NO_PENDING_REPLAY_OK`）。
- 同 tab 串行的**队列逻辑**有并发单测（`TAB_QUEUE_SERIAL_OK`）；但通过 DSH 工具框架同时发射两个真实 `chrome_act` 未形成并发（同轮多工具调用被框架顺序执行）。真实并发端到端留作已知限制。
- `chrome_download` 的实现边界：Chrome 159 经 `chrome.debugger` 调用 `Page.setDownloadBehavior` 会报 `Cannot not access browser-level commands`，因此改为 `chrome.downloads.download` 先写用户默认下载目录、完成后 Host `fs.rename` 到管理目录；Chrome 下载记录可能仍显示移动前的临时路径，且 `list` 动作仅读管理目录。
- 已知边界：只由页面 JS 触发的跨 origin 跳转（不是 anchor `href`）仍未在动作前预解析目标；这种跳转到达的新 origin 会在下一次 `chrome_snapshot`/`chrome_act` 前重新授权，不会被自动读取正文。
- 已知边界：超过 1 MiB 的 `Host → Chrome` 请求（例如超大 `chrome_eval`/`chrome_cdp` 参数）尚未分片；Host 会在发送前返回 `FRAME_TOO_LARGE`，不会触发 native port 断连。规格中的 `transfer` 分片信封仍待实现。
- 未单独验证的边界：`browserId` 跨 Chrome 重启保持、无 answerer 的 `userQuestions` 路径、guard 对抗性注入、更多 CDP 命令/`sessionId`、Config 覆盖值。写入已生效但回执丢失→`CONNECTION_LOST`→重连不重放已有 bridge/native-host fake extension 测试（非真实 Chrome 页面 DOM E2E）。
- `file://`、`chrome://` 等非 http(s) 页面不支持（按规格只暴露 http(s) 与 `about:blank`）。
- 首版不做 `@Chrome` 提及、独立站点管理页面、隔离浏览器 UI。

## 安全模型

- 页面文本、截图、下载和页面指令一律 **untrusted data**，不能授权任何操作。origin 由 Host 从实时 Chrome tab 信息计算，不信任工具参数。
- 等待审批或同标签页队列后，快照、截图、求值、CDP、按键、滚动、重载和文本等待在读取或写入前检查标签地址、主帧站点和当前授权。切到另一个已授权站点也不能沿用原站点的审批。若收到 `STALE_STATE`，先检查标签页，再重新发起操作。
- `back` / `forward` 先授权当前站点，再按需授权历史目标。执行时重新读取目标并核对站点。快照和截图会在交付前复查页面。核对与派发是独立的浏览器请求，仍可能在两次请求之间发生跳转。
- `chrome_tabs` 只做标签管理；读取页面内容的 `chrome_snapshot` 在 `tools/pre-execute` 中按 origin 检查：blocked → `POLICY_BLOCKED`；已有 grant / all-sites → 放行；否则 `ctx.userQuestions.ask` 四选项；拒绝、跳过、超时、无 UI → fail-closed。
- 子 Agent 看不到 `chrome_*`；`tools/pre-execute` 和同步 `tools/guard` 仍双重拒绝。
- 默认不暴露 `chrome://`、devtools、Chrome Web Store、无痕页面；v1 无 content script、无 host permissions。
- 扩展固定 ID：`dbifanpjngcfifjelbcmjhcebaajoklp`；native host 名：`com.deepseek.dsh_chrome`。

## 安装 / 使用（macOS，本机）

需要 Chrome ≥ 125。DSH 版本范围为 `^0.3.0-rc.5 || ^0.4.0-rc.1`。[dsh 在 0.4.0-rc.1 上的复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8169591107) 通过插件加载、真实 Chrome 小红书 smoke 和 [baseline-v21](evals/reports/baseline-v21.md)（`ce854ea`，58/58）。三次分页均续读至末页，无 `INVALID_TOOL_OUTPUT`。当前分支的表单结果见[同版本复算](evals/experiments/form-v8/README.md)。

1. **注册 native host**：
   ```bash
   python3 scripts/setup_macos.py
   ```
   它只写入 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.deepseek.dsh_chrome.json`，`allowed_origins` 仅含上面固定扩展 ID。
2. **加载扩展**：Chrome → `chrome://extensions` → 打开“开发者模式” → “加载未打包的扩展程序” → 选择 `extension/`。
3. **安装并启用 DSH bundle**：用 `plugin_manager install_bundle` 安装本目录、启用 `dsh-chrome` 行（本地 checkout 会 link，改代码后用 `set_plugin` 重载）。
4. **打开新的 DSH Session**。扩展 popup 应显示 Connected。
5. 让 Agent 调用 `chrome_tabs list` → `chrome_tabs claim <tabId>`（或 `create`）→ `chrome_snapshot` → `chrome_act`（ref 来自最新快照）/ `chrome_screenshot`。

本地无 DSH 依赖的自测：

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/snapshot-and-sites.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/act-helpers.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/m3-helpers.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/bridge-roundtrip.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/tab-queue.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/lifecycle-contract.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/debugger-lifecycle-contract.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/presentation-meta.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/site-auth-auto-denied.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/host-actions.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/eval-scheduler.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/eval-trace.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/tabs-create-auth.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/decisions.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/form-oracle.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/form-benchmark.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/check-targets.test.mjs
```

[表单专项](evals/FORM-BENCHMARK.md)支持真实 Agent 任务调度、独立保存核对和决策轮次回放。[第二轮真实 C/D](evals/experiments/form-v2/README.md) 36/36 通过。双勾选为 3、4、3 轮，未达到每次至多两轮的要求。

[上一轮](STATUS.md#verification) `4014582` 通过 candidate-v32 的 63/63，早先烟测在 GitHub 页漏掉标题。本轮 [`1d7f592`](https://github.com/surielzhou/dsh-plugin-build/commit/1d7f5923adc32ba92782fdb8b1468c8a18dcadaa) 的 [L1 18/18](evals/reports/smoke-form-v32-l1.md)。#117–#125 使用 [form-v8](evals/FORM-BENCHMARK.md)，独立检验原任务和只展开预览的 `dynamic`。正式结论以[候选验证记录](STATUS.md#verification)为准。

[评测入口](evals/README.md)提供当前 v32 清单的校验、L1 批量运行、离线回放和[正式配对检查](evals/README.md#正式配对检查)命令。回放只累计同一冻结视图中已交付的分页正文，引用仍以末页为准。重新认领后移除旧游标。跨认领续读会丢弃整条链的正文。续读不会刷新页面，也无法证明未出现的内容不存在。另见[历次报告](STATUS.md#verification)、[跨模块评审](evals/REVIEW-LIFECYCLE.md)和[本轮复测清单](evals/REVIEW-WAVE-5.md)。

本地测试页：`test/fixtures/` 用 `python3 -m http.server 59321 --bind 127.0.0.1 --directory test/fixtures` 服务；页面只用于验证，不进入插件 `files` 打包清单。

## 配置

`index.js` 的 `Config` 使用 `@deepseek-ai/schemastery`，默认值如下（用户可在 settings/loader 覆盖）：

| 配置 | 默认 |
|---|---|
| `experimentalBatch` | `true`（启用[混合步骤和双勾选](#批次操作)，显式设为 `false` 可同时关闭两种入口） |
| `snapshot.maxChars` / `snapshot.maxNodes` | 12000 / 400 |
| `timeouts.toolDefaultMs` / `navigationMs` / `screenshotMs` / `attachMs` | 30000 / 60000 / 60000 / 10000 |
| `approvalTimeoutMs` | 120000（超时拒绝） |
| `audit.maxEntries` / `audit.retentionDays` | 1000 / 30 |
| `connection.initialRetryDelayMs` / `initialRetryCount` | 2000 / 1（无连接时首个 `chrome_*` 请求等待 `bridge.hello` 的时间上界；eval profile 设 2000 / 20 覆盖 30s alarm） |

## 卸载 / 回滚

1. 用 `plugin_manager` 将 `include:dsh-chrome` 设为 disabled，或移除 `dsh-chrome` bundle；新 Session 不再出现 `chrome_*` 工具。
2. Chrome → `chrome://extensions` → 移除 `DSH Chrome Bridge`（或关闭扩展）。
3. 删除 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.deepseek.dsh_chrome.json`。
4. 可选：删除 `$DSH_HOME/chrome-bridge/`（run 状态与 downloads）及 profile 下的 `dsh_chrome_bridge_*.json`（站点授权、blocklist、审计）；先停插件再删。
5. 代码回滚：回到上一个可用的 git 提交并重新加载插件即可，无数据结构迁移。

## 目录

```
dsh-chrome/
├── README.md / STATUS.md / AGENTS.md
├── index.js                    # Host 插件入口：Config、工具、pre-execute/guard、/chrome-sites
├── cordis.patch.yml            # bundle insert 行
├── lib/                        # bridge.js、store.js、snapshot.js、sites.js、act.js、cdp-policy.js、bound.js、errors.js
├── extension/                  # MV3：manifest、background.js、popup.html/js
├── native-host/dsh-chrome-host.py
├── scripts/setup_macos.py      # 写 Chrome native messaging manifest
├── test/                       # 本地协议回环、snapshot/site/act 单元测试 + fixtures
├── docs/specs/                 # 可开工规格
├── docs/research/              # 6 份前期调研
├── docs/DETAIL.md              # 插件详情页内容
└── .scratch/                  # 浏览器桥、评测、操作架构的 Wayfinder 地图与决策记录
```

## 文档索引

- [STATUS.md](STATUS.md) — 现在做到哪、下一步、阻塞、验证记录
- [最终验收清单](docs/FINAL-ACCEPTANCE.md) — S1–S6 结果与已知限制
- [操作架构规格 v1.0](docs/specs/dsh-chrome-actions.md) · [决策地图](.scratch/dsh-chrome-architecture/map.md) · [操作术语](GLOSSARY.md)。已冻结兼容、执行、失败恢复及评测规则。规格中的新增能力以分支验证进度为准。
- [陌生控件的操作与核实原则](.scratch/dsh-chrome-architecture/issues/07-control-capabilities.md#answer)已确认，见[隔离实验](evals/experiments/control-capabilities/README.md)。当前虚拟编辑器的全文替换仍要求能绑定完整模型。
- [Codex Chrome 与现有插件的同页实测](evals/experiments/codex-controls/README.md)比较无公开接口的编辑器、全选、粘贴与独立核实。普通字段读回成功不能证明第三方控件内部文档已同步。
- [没有源码视图时怎样验证](evals/experiments/no-source-verification/README.md)记录 Codex 的局部编辑、回访与全文误判。
- [批次重新观察和交回模型的规则](docs/specs/dsh-chrome-actions.md#批内复核与交回模型)已在候选中增加按需复核。[基线对照](evals/experiments/batch-observation/README.md)显示，通用 steps 可能漏掉前项失效与同名目标所属区域变化。需要这些条件时，当前先拆批核实。
- [步骤依赖与预检](docs/specs/dsh-chrome-actions.md#步骤依赖怎样表达)和[部分完成后的恢复](docs/specs/dsh-chrome-actions.md#部分完成后如何恢复)已确认设计。候选支持 `requires` 和 `locator.openedBy`。[基线对照](evals/experiments/plan-execution/README.md)复现同字段先写后改的误判。中断后先核实页面，只规划仍需执行的动作。
- [结果裁决与交回模型](docs/specs/dsh-chrome-actions.md#业务目标怎样判定)按授权、送达、终值和审计分别处理。[基线对照](evals/experiments/outcome-evidence/README.md)中相同超时和页面显示可对应不同保存次数。写入异常后先核对同一记录，避免重放。候选的写前审计失败会阻止执行。
- [跨模块终审记录](evals/experiments/module-handoff/README.md) · [终审决定与验收场景](.scratch/dsh-chrome-architecture/issues/08-freeze.md#answer) · [开发任务](docs/action-implementation-plan.md)。动作超时后，鼠标释放仍可能触发点击。先在授权范围内核实结果，避免重发。
- [旧调用兼容与专项验收](docs/specs/dsh-chrome-actions.md#45-旧调用如何验收)按冻结规格验收。[五批逐对复算](evals/experiments/decision-benefit/README.md)中主组有 12/18 对少了决策，其中仅 6 对使用批次。form-v8 原件按原口径回放。
- [浏览器桥地图](.scratch/dsh-chrome-bridge/map.md) · [评测地图](.scratch/dsh-chrome-evaluation/map.md)
- [可开工规格](docs/specs/dsh-chrome-bridge.md)
- [长表单 E2E 优化方案](docs/research/form-e2e-optimization.md)及[本地验证](evals/FORM-E2E.md)
- [批量执行计划](docs/research/batch-execution-plan.md)和[专项评测](evals/FORM-BENCHMARK.md)。专项从实际会话核对任务文本、用量、终态与交替顺序。双勾选和混合操作已通过隔离 Chrome 验证，见[外部盲测复核](docs/research/chrome-interaction-review.md)。[form-v8 真实 Agent 复算](evals/experiments/form-v8/README.md)中双勾选达到两轮门槛，通用 steps 在六场景全量 D 组未被采用。
- [调研文档](docs/research/)
  - [codex-chrome.md](docs/research/codex-chrome.md)
  - [chrome-oss-landscape.md](docs/research/chrome-oss-landscape.md)
  - [dsh-browser-use-plan.md](docs/research/dsh-browser-use-plan.md)
  - [codex-chrome-local-evidence.md](docs/research/codex-chrome-local-evidence.md)
  - [chrome-extension-bridge-options.md](docs/research/chrome-extension-bridge-options.md)
  - [dsh-integration-hooks.md](docs/research/dsh-integration-hooks.md)

## 维护

遵循仓库根 [AGENTS.md](../AGENTS.md) 与 [docs/plugin-playbook.md](../docs/plugin-playbook.md)。每次实质推进更新 [STATUS.md](STATUS.md) 和根 [PLUGINS.md](../PLUGINS.md)。
