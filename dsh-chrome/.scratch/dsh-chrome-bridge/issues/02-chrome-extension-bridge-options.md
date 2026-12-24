# 自研 Chrome 扩展与本地桥方案调研

Type: research
Status: resolved
Blocked by:
Research branch: `research/chrome-extension-bridge` (findings: `dsh-chrome/docs/research/chrome-extension-bridge-options.md`)

## Question

我们要为 DSH（本机自用，macOS，Chrome 159）自研一个 Chrome MV3 扩展 + 本机桥，最终能力覆盖：读页面/已开标签、跨标签、点击/输入/填表/导航、上传/下载、浏览历史、JS 求值、完整 CDP 调试，以及 Codex 式站点 origin 与动作审批。请从 Chrome 官方文档与权威一手资料查清：

1. **能力实现面**：用 `chrome.debugger`（CDP）/ content script + `chrome.scripting` / Chrome 扩展其他 API（`tabs`、`tabGroups`、`history`、`downloads`、`webRequest` 等）分别能覆盖哪些能力？各自需要的 manifest 权限（permissions/host_permissions/optional_permissions）、用户安装时的权限提示、受限制的页面/iframe/无痕/多窗口限制、调试器被 Chrome 分离（detached）的情形，以及 Chrome 版本要求。完整 CDP 与普通页面操作如何分层最合适？
2. **传输与安装**：扩展 ↔ 本机桥用哪种传输——native messaging host（Chrome 启动的 host、manifest 注册位置、macOS 安装/升级/卸载）、本地 loopback WebSocket/HTTP daemon（端口选择、只绑 127.0.0.1、Origin/Host 校验）、还是混合？对比连接恢复、MV3 service worker 休眠、多 Chrome profile、浏览器重启、多个 DSH Session、配对/授权凭证（配对码/token 过期/撤销）、本机其他进程能否接入。Chrome 扩展的 `nativeMessaging` 权限和 host manifest 的 `allowed_origins` 约束是什么？
3. **可复用的开源组件**：哪些现有开源实现（如 BrowserMCP 的扩展/daemon/配对、Playwright Extension、chrome-remote-interface、puppeteer-core、CDP 客户端等）可以合法复用或借鉴？许可证与维护状态是否允许？明确说明哪些不值得作底座（如 mcp-chrome）及原因。
4. **推荐架构**：给出 2–3 个可选架构方案（组件、数据流、用户安装步骤、安全边界、复杂度），并推荐一个能支撑后续 grilling 的默认方案；列出版本/Chrome 要求与未核实项。

只做调研，不写产品代码、不改 DSH profile、不安装任何东西。把发现写成 `dsh-chrome/docs/research/chrome-extension-bridge-options.md`，提交并 push 到一次性分支 `research/chrome-extension-bridge`；不要开 PR、不要合并。

## Answer

调研完成，全文见 [chrome-extension-bridge-options.md](../../../docs/research/chrome-extension-bridge-options.md)（一次性分支 `research/chrome-extension-bridge`，commit `2f69fcf`；未合并分支，全文已收回 main）。

- **控制面默认**：以 `chrome.debugger`（CDP）为主干，扩展 API（`tabs` / `tabGroups` / `history` / `downloads` / `webNavigation`）负责浏览器状态；content script 仅作可选兜底。Chrome 125+（flat session 覆盖 OOPIF），目标 Chrome 159 满足；`chrome.debugger` 只覆盖 26 个 CDP domain，**没有 Browser/Security/ServiceWorker 等域**。
- **权限是安装时全站点**：`debugger` 不能作为 optional permission，安装即全站点调试权；Chrome 无逐站点/逐动作授权 → Codex 式站点+动作审批必须在 DSH/桥每次调用前强制。`debugger` 不要求 host permission。
- **传输默认方案 A**：扩展做 WS client，DSH Host 插件内嵌 `127.0.0.1` WS server；固定候选端口 + 无秘密 `/status` 探测；首次 ECDSA P-256 公钥 + 6 位比对码配对，公钥钉在 `chrome.storage.local`；必须校验 Host / Origin（固定 extension ID），只绑 127.0.0.1。native messaging host 是合法备选，混合方案首版不做。
- **可复用**：BrowserMCP（Apache-2.0）的配对/Origin+Host 校验/exposure/重连设计最值得借鉴；Playwright Extension 可借鉴标签归属；`chrome-remote-interface`/`puppeteer-core` 只能当 CDP 客户端/类型；**不要以 mcp-chrome 为底座**。
- **硬约束**：调试警告条无法隐藏（用户 Cancel → paused）；含受限 frame（其他扩展 frame、chrome:// 等）的 tab 不能 attach 或会 detach；DevTools 抢占会 detach；无痕首版 `not_allowed`；多 profile 用 `(browserId, tabId)` 身份。
- 未决项已留给 ticket 04/05/06/03/07（见调研第 5.7 节），本票不替它们拍板；研究全文含协议草案、错误码、20 条 PoC 验收清单与未核实项。
