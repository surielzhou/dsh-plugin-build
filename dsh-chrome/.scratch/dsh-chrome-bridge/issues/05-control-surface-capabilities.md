# 扩展控制面与能力开关

Type: grilling
Status: claimed
Blocked by: 02

## Question

基于 [自研 Chrome 扩展与本地桥方案调研](02-chrome-extension-bridge-options.md) 的结论，确定扩展如何执行动作和暴露能力：

- 控制面以 `chrome.debugger`/CDP 为主、content script + `chrome.scripting` 为主，还是两者混合？各自负责哪些工具？
- 全开能力拆成哪些能力类和小开关：基础读/快照、导航/点击/输入/表单、上传、下载、浏览历史、JS 求值、完整 CDP 调试。哪些默认关闭、哪些需要单独批准、作用域是什么？
- 标签页归属：如何为每个 Session 选/建标签（或 tab group）、如何限制只能操作自己的标签、怎么回收；用户已开标签被接管时的提示与恢复。
- 受限页面（chrome://、Chrome Web Store、PDF、受限 iframe）、无痕窗口、多窗口、页面被关闭/导航后的行为；Chrome 权限提示如何向用户解释。

给出推荐方案与需要写进 spec 的能力矩阵，并请用户确认。
