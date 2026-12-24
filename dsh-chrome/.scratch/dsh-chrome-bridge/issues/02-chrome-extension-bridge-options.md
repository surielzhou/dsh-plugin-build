# 自研 Chrome 扩展与本地桥方案调研

Type: research
Status: claimed
Blocked by:
Research branch: `research/chrome-extension-bridge` (findings: `dsh-chrome/docs/research/chrome-extension-bridge-options.md`)

## Question

我们要为 DSH（本机自用，macOS，Chrome 159）自研一个 Chrome MV3 扩展 + 本机桥，最终能力覆盖：读页面/已开标签、跨标签、点击/输入/填表/导航、上传/下载、浏览历史、JS 求值、完整 CDP 调试，以及 Codex 式站点 origin 与动作审批。请从 Chrome 官方文档与权威一手资料查清：

1. **能力实现面**：用 `chrome.debugger`（CDP）/ content script + `chrome.scripting` / Chrome 扩展其他 API（`tabs`、`tabGroups`、`history`、`downloads`、`webRequest` 等）分别能覆盖哪些能力？各自需要的 manifest 权限（permissions/host_permissions/optional_permissions）、用户安装时的权限提示、受限制的页面/iframe/无痕/多窗口限制、调试器被 Chrome 分离（detached）的情形，以及 Chrome 版本要求。完整 CDP 与普通页面操作如何分层最合适？
2. **传输与安装**：扩展 ↔ 本机桥用哪种传输——native messaging host（Chrome 启动的 host、manifest 注册位置、macOS 安装/升级/卸载）、本地 loopback WebSocket/HTTP daemon（端口选择、只绑 127.0.0.1、Origin/Host 校验）、还是混合？对比连接恢复、MV3 service worker 休眠、多 Chrome profile、浏览器重启、多个 DSH Session、配对/授权凭证（配对码/token 过期/撤销）、本机其他进程能否接入。Chrome 扩展的 `nativeMessaging` 权限和 host manifest 的 `allowed_origins` 约束是什么？
3. **可复用的开源组件**：哪些现有开源实现（如 BrowserMCP 的扩展/daemon/配对、Playwright Extension、chrome-remote-interface、puppeteer-core、CDP 客户端等）可以合法复用或借鉴？许可证与维护状态是否允许？明确说明哪些不值得作底座（如 mcp-chrome）及原因。
4. **推荐架构**：给出 2–3 个可选架构方案（组件、数据流、用户安装步骤、安全边界、复杂度），并推荐一个能支撑后续 grilling 的默认方案；列出版本/Chrome 要求与未核实项。

只做调研，不写产品代码、不改 DSH profile、不安装任何东西。把发现写成 `dsh-chrome/docs/research/chrome-extension-bridge-options.md`，提交并 push 到一次性分支 `research/chrome-extension-bridge`；不要开 PR、不要合并。
