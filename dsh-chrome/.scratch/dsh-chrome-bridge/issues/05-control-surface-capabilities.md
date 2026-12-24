# 扩展控制面与能力开关

Type: grilling
Status: resolved
Blocked by: 02

## Question

基于 [自研 Chrome 扩展与本地桥方案调研](02-chrome-extension-bridge-options.md) 的结论，确定扩展如何执行动作和暴露能力：

- 控制面以 `chrome.debugger`/CDP 为主、content script + `chrome.scripting` 为主，还是两者混合？各自负责哪些工具？
- 全开能力拆成哪些能力类和小开关：基础读/快照、导航/点击/输入/表单、上传、下载、浏览历史、JS 求值、完整 CDP 调试。哪些默认关闭、哪些需要单独批准、作用域是什么？
- 标签页归属：如何为每个 Session 选/建标签（或 tab group）、如何限制只能操作自己的标签、怎么回收；用户已开标签被接管时的提示与恢复。
- 受限页面（chrome://、Chrome Web Store、PDF、受限 iframe）、无痕窗口、多窗口、页面被关闭/导航后的行为；Chrome 权限提示如何向用户解释。

给出推荐方案与需要写进 spec 的能力矩阵，并请用户确认。

## Answer

用户确认，基于 [自研 Chrome 扩展与本地桥方案调研](02-chrome-extension-bridge-options.md) 的结论：

1. **控制面：CDP 主干 + 扩展 API，v1 不做 content script 兜底**
   - `chrome.debugger` + CDP 负责页面读数/快照、点击/输入、上传/下载、截图、JS 求值、完整 CDP（`chrome.debugger` 允许的 26 个 domain；没有 Browser/Security/ServiceWorker 等域）。
   - 扩展 API（`tabs`/`tabGroups`/`history`/`downloads`/`webNavigation`）负责标签、分组、历史、下载记录等浏览器状态；不启用 `scripting`/content script。
2. **能力默认开关：核心默认可用，高风险默认关**
   - 默认可用（仍走站点授权 + 动作审批）：基础读/快照、导航、点击/输入/表单。
   - 各自默认关：浏览历史、上传、下载、JS 求值、完整 CDP；各自独立开关。
   - 完整 CDP 仍在 `chrome.debugger` 允许的 domain 内；Cookie/Storage/`Target.*` 等危险命令保持默认拒绝清单，只有开启完整 CDP 且逐次批准后才可放宽。
3. **高风险开关放扩展 popup，profile 级持久**
   - popup 中“历史 / 上传 / 下载 / JS 求值 / 完整 CDP”各自独立开关，首次全部关闭，打开后保存在该 Chrome profile。
   - 打开后每次使用仍逐次确认；不进入站点 grant、不能 always-allow。关闭即禁用。
4. **标签页归属与回收（照 Codex 规则）**
   - Session 可列并 claim 用户已开标签，也可新建 tab。claim 不移动/不改变用户原 tab 位置；新建 tab 归该 Session，可放入该 Session 的独立 tab group。
   - turn 结束：未标记的 Session 自建 tab 自动关闭；claim 的用户 tab 只释放控制、绝不关闭。提供 `markDeliverable` / `markHandoff` 让模型标记要保留的交付/交接 tab。
5. **安全默认范围：严格默认 + 多窗口可用**
   - 只暴露 `http(s)` / `about:blank`；拒绝 `chrome://`、Chrome Web Store、其他扩展页、devtools、`view-source:`、`data:`、无痕（manifest `incognito: not_allowed`）。
   - `file://` 需要用户在 Chrome 开文件访问 + 显式授权；PDF 能力不作首版承诺；不删页面里的 extension iframe，受限 frame 返回结构化错误。
   - 多窗口可操作（tabs.list 覆盖所有普通窗口）；导航到新 origin 必须重新授权。

以上形成 05 的能力开关矩阵；具体站点/动作审批与四选项流程由 06 定稿。
