# 自研 Chrome MV3 扩展与本机桥：能力、传输与可开工方案

> 调研时间：2026-12-24（UTC+8）。对象：DSH 0.3.0-rc.5（macOS desktop）+ 自研 Chrome MV3 扩展 + 本机桥；本机 Chrome 159.0.8154.113。
> 方法：只读一手来源——Chrome for Developers 官方文档、Chromium 源码、Chrome DevTools Protocol 规范、各项目官方仓库/许可/源码。未安装、未运行、未改任何配置。版本与 commit 为 2026-12-24 快照。
> 下游：本文件直接服务于 ticket 04（传输/配对）与 05（能力控制面）的 grilling；第 5 节是建议写进 spec 的硬约束清单。

## TL;DR

- **能力分层：CDP 为主干，扩展 API 管浏览器状态，content script 只做可选兜底。** `chrome.debugger` 能覆盖 26 个 CDP domain（Page / Runtime / DOM / Input / Network / Accessibility / Emulation / Fetch / Target / Storage 等），足以做读页面、可信点击/输入、填表、导航、截图、JS 求值、网络与"完整 CDP 调试"。但它**不是全部 CDP**：没有 `Browser`（浏览器级命令/下载行为）、`Security`、`ServiceWorker`、`Profiler`、`Media`、`IndexedDB`、`DOMStorage` 等域（[chrome.debugger 文档](https://developer.chrome.com/docs/extensions/reference/api/debugger)）。"完整 CDP"在 spec 里应写成 **chrome.debugger 允许域范围内的 CDP**。
- **CDP 独有、content script 做不到或做不好的**：`isTrusted` 的鼠标/键盘输入；上传本地文件（`DOM.setFileInputFiles`）；网络响应体与请求拦截（`Network.getResponseBody` / `Fetch.enable`）；页面上下文里的 `Runtime.evaluate`（CSP 是否拦截见 6 的未核实）；跨域 iframe/OOPIF 的完整访问；完整 CDP 域。`tabs`/`windows`/`tabGroups`/`history`/`downloads`/`webRequest` 等 API 负责浏览器级状态，其中 **历史只有 `chrome.history` 能读**，`Browser` 域又不可用。
- **安装权限是"安装时一次性、全站点"的**：`debugger` 不能作为 optional permission（[permissions API](https://developer.chrome.com/docs/extensions/reference/api/permissions)），安装提示固定带 `Access the page debugger backend.` + `Read and change all your data on all websites.`（[权限清单](https://developer.chrome.com/docs/extensions/reference/permissions-list)）。**Chrome 不提供逐站点/逐动作的调试授权**——Codex 式站点 origin + 动作审批必须由 DSH/桥在每次调用前强制，扩展只能做静态的标签页/URL 过滤与 "Stop" 暂停。
- **只要 CDP 就可以不声明 `host_permissions`**：官方明确 `chrome.debugger` 不要求 host permission（[声明权限](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)）。只有启用 `scripting`/content script 的兜底时才要 `<all_urls>`（或运行时 `optional_host_permissions` + `scripting`）。注意 `debugger` 权限本身的警告已经包含"读取和更改所有网站数据"。
- **传输默认推荐 loopback WebSocket**：扩展是 WS 客户端（扩展**不能监听端口**），DSH Host 插件内嵌 `127.0.0.1` WS server。用固定候选端口 + 无秘密的 `/status` 探测；首次用 **ECDSA P-256 公钥 + 6 位数字比对码**配对（BrowserMCP 的成熟设计，Apache-2.0 可复用），之后把桥的公钥钉在 `chrome.storage.local`，重连不重复批准。**必须**只绑 `127.0.0.1`、校验 `Host`（防 DNS rebinding）与 `Origin`（必须是固定 extension ID），同用户本机进程不视为安全边界。
- **MV3 service worker 会休眠**，别用内存状态：Chrome 105+ `connectNative`、116+ WebSocket 活动、118+ 活跃 debugger 会话都会延续 SW 生命周期（[SW 生命周期](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)）；仍要 `chrome.alarms` 30s watchdog（Chrome 120+ 允许 30s）+ 重连退避（BrowserMCP 用 1/2/3/5s）+ `runtime.onStartup`。SW 重启后旧 debugger 会话可能还在，要 `chrome.debugger.getTargets()` 找 `attached` 的 tab 主动 detach，避免警告条残留。
- **native messaging host（Chrome 启动）是合法备选**，不是默认：它没有 TCP 端口、Chrome 用 host manifest 的 `allowed_origins` 约束调用方；代价是 macOS 的 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/<name>.json` 安装（绝对路径、固定 extension ID、加 `nativeMessaging` 权限提示）、每连接一个 host 进程、host→Chrome 单条消息 1 MB 上限、还要另建 host↔DSH 的 UDS。混合（native 做认证/发现 + WS 做数据）列了但不建议首版做。
- **可复用**：**BrowserMCP v2.5.0**（Apache-2.0，2026-12-24 仍在提交）的 protocol / 配对 / Origin+Host 校验 / exposure 规则 / 重连设计最值得直接借用（协议包 `private`，需拷源码并保留许可）；**Playwright Extension 0.7.0 + playwright 1.66.1**（Apache-2.0）可借鉴"客户端监听 + 打开 connect 页 + 用户选标签 + 每 profile token + tab 归属"。`chrome-remote-interface`（MIT）/`puppeteer-core`（Apache-2.0）不能直接把 `chrome.debugger` 变成 CDP 端点，只作 CDP 客户端/类型（`devtools-protocol`，BSD-3-Clause）。**不要以 mcp-chrome 为底座**（README Roadmap 仍把 Authentication 列为未做，仓库 2026-01 后无 push）。
- **Chrome 侧三个必须写进 spec 的硬约束**：① attach 期间 Chrome 在**当前 profile 的每个浏览器窗口**显示调试警告条，用户点 Cancel 即结束会话（无法隐藏）；② 页面只要有其它扩展的 `chrome-extension://` frame、`chrome://` frame 等**不可调试 frame，attach 会失败/被 detach**（Chromium 源码逐帧检查；Playwright README 也明说）；③ 同一 tab 被 DevTools 或另一个 debugger 占用时会 attach 失败/被 detach。这些要用错误码、暂停态与用户文案表达，不能静默重试。

---

## 1. 能力面与权限矩阵

### 1.1 分层建议（给 ticket 05）

| 层 | 首选实现 | 负责 | 不做 |
|---|---|---|---|
| 页面层（读/点/输入/导航/截图/JS/网络/完整 CDP） | `chrome.debugger` + CDP | 一切需要"像用户一样操作"或需要协议细节的事 | 浏览器级浏览数据 |
| 浏览器状态层 | `tabs` / `windows` / `tabGroups` / `history` / `downloads` / `webNavigation` | 标签/窗口枚举、开关/激活/分组、历史、下载管理、新标签事件 | 页面 DOM 内容 |
| 兜底层（首版可不做） | content script + `chrome.scripting` | debugger 不可用时的只读快照/轻量脚本；可选 | 可信输入、上传、响应体、完整 CDP |

**为什么不让 content script 当主干**（[chrome.scripting](https://developer.chrome.com/docs/extensions/reference/api/scripting)、[content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)）：

- `chrome.scripting.executeScript` 只接受 `func` + JSON 可序列化 `args` 或扩展内 `files`，**不能注入字符串**；`func` 会被序列化，不能捕获扩展作用域。
- 默认只注入主 frame；`allFrames` 只覆盖**有对应 host 权限**的 frame；`about:blank`/`data:`/`blob:`/`filesystem:` 需要 `match_origin_as_fallback`（注册脚本 Chrome 119+）或 `match_about_blank`；`frameIds` 与 `allFrames` 不能同时给。
- `world: "MAIN"` 的注入**受页面 CSP 约束**（官方原文：content script 注入 main world 时页面 CSP 适用）；`ISOLATED` 看不到页面 JS 对象。
- 脚本派发的 `click()`/`dispatchEvent` 是 `isTrusted=false`，与真实输入不等价；`input.files` 不能由脚本设置为本地文件；拿不到网络响应体；受 `chrome://` / 商店页的注入限制（[activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab)）。
- 选 CDP 还有一个工程理由：**同一套元素引用/a11y 快照语义**。两套栈会迫使你维护两套 ref/selector 失效与快照语义。

**CDP 的代价**（ticket 06 的审批必须建立在承认这些之上）：attach 期间的窗口警告条；不可隐藏；受权限页/frame 限制；`debugger` 安装提示已经宣告"所有网站数据"；`Target` 域允许时能跨 tab（所以 DSH 要在 `cdp` 调用前做命令级策略，而不是把"已 attach 到 tab X"当作权限边界）。

### 1.2 能力 × 实现面

图例：✅ 原生支持；⚠️ 有限制/不推荐；❌ 不可行（或只能绕行）。"CDP" 列默认指 `chrome.debugger.sendCommand`。

| 能力 | `chrome.debugger`（CDP） | content script + `chrome.scripting` | 其他 Chrome 扩展 API | 建议与限制 |
|---|---|---|---|---|
| 读页面正文/HTML/无障碍树 | ✅ `DOM.getDocument`、`DOMSnapshot.captureSnapshot`、`Accessibility.getFullAXTree`、`Runtime.evaluate` | ✅ 同源 frame 的 DOM/`innerText`；跨域 frame 需另有 host 权限 | `tabs` 没有 DOM 访问 | **CDP**；shadow DOM/OOPIF 也可覆盖。scripting 仅当只读兜底 |
| 列窗口/标签/URL/title/favicon | ✅ `debugger.getTargets()` 的 page target 带 `tabId`/`url`/`title` | ❌ | ✅ `tabs.query`：`url/pendingUrl/title/favIconUrl` 需 `tabs` 或 host 权限；`windows.getAll({populate:true})` 同 | 常规用 `tabs`（`tabs` 警告可被 `<all_urls>` 吞掉，见 1.3） |
| 跨标签、后台并行 | ✅ 每个 tab 一个 debugger 会话；事件按 target/session 路由 | ✅ 各 tab 注入 | ✅ `tabs.query` 覆盖所有窗口 | 同时 attach 多 tab；同一 tab 的 `Input.*` 必须串行 |
| 可信点击/滚动 | ✅ `Input.dispatchMouseEvent`、`Input.dispatchDragEvent` | ⚠️ `el.click()`/合成事件 `isTrusted=false` | ❌ | **必须 CDP** |
| 键盘/输入/IME | ✅ `Input.dispatchKeyEvent`、`Input.insertText` | ⚠️ 设 `value` + `input/change` 可骗过多数框架，但非可信输入 | ❌ | CDP |
| 填表/选择/聚焦 | ✅ `Runtime.evaluate` + DOM/Input | ✅ 常见可行 | ❌ | CDP 为主，JS 赋值仅兜底 |
| 导航/后退/刷新 | ✅ `Page.navigate`、`Page.getNavigationHistory`、`Page.navigateToHistoryEntry`、`Page.reload` | ❌ | ✅ `tabs.create`/`tabs.update({url})`/`tabs.reload`/`tabs.goBack`；基本不需额外权限 | 开/关/激活用 tabs API；页内导航用 Page |
| 上传本地文件 | ✅ `DOM.setFileInputFiles`（`nodeId`/`backendNodeId`/`objectId`）；`Page.setInterceptFileChooserDialog`、`Page.handleFileChooser` | ❌ 不能给 `input.files` 指定本地路径；`File` 只能由页面内存构造 | ❌ | **仅 CDP**；路径是浏览器进程可读的绝对路径 → 审批必须显示路径 |
| 下载 | ✅ `Page.setDownloadBehavior`（Browser 域不可用）+ `Page.downloadProgress` | ❌ | ✅ `downloads.download/search/pause/cancel/removeFile/erase`；`download()` 会带上目标 host 的 cookie；`filename` **只能相对 Downloads 目录** | 要控制落盘目录/读字节 → CDP + DSH 读盘（或 `Network.getResponseBody`）；要列表/清理 → downloads API；危险下载要用户在可见上下文 `acceptDanger`（不能静默接受） |
| 截图（视口/整页/元素） | ✅ `Page.captureScreenshot`（`captureBeyondViewport`、`clip`、jpeg quality） | ❌ | ⚠️ `tabs.captureVisibleTab` 只拍可见区域；需 `<all_urls>` 或 activeTab；activeTab 能拍 chrome:// 等敏感页 | **CDP**；受限页面截图可用 activeTab 的 captureVisibleTab 作为特例 |
| 读/写浏览历史 | ❌（无 History 域；`Browser` 域不可用） | ❌ | ✅ `chrome.history.search/getVisits/addUrl/deleteUrl/deleteRange/deleteAll`（`history` 权限） | 只能走 history API；安装警告写"所有已登录设备"；单独能力开关 |
| Cookie / localStorage / sessionStorage | ✅ `Network.getAllCookies`、`Storage.getCookies`...（在允许域内） | ⚠️ 仅同源 JS 可见（HttpOnly 不可见） | ✅ `chrome.cookies`（需 `cookies` + host 权限） | **默认不应给**：跨站 cookie/storage 可直接外泄，见 BrowserMCP 的 `cdp-policy.ts` 拒绝清单；只在"完整 CDP"级授权 |
| JS 求值 | ✅ `Runtime.evaluate`（`awaitPromise`、`returnByValue`、`userGesture`） | ⚠️ `executeScript` `world:"MAIN"`；页面 CSP 生效；不能返回不可序列化值 | ❌ | CDP；注意求值可做任意副作用 → 视为动作 |
| 网络抓包/响应体/改请求 | ✅ `Network.enable`/`getResponseBody`；`Fetch.enable`/`fulfillRequest`/`continueRequest` | ❌ | ⚠️ `webRequest` 只读观察；MV3 起 `webRequestBlocking` 仅 policy-installed；需 host 权限；拿不到响应体 | 网络调试 → CDP Network/Fetch；`webRequest` 最多用于轻量事件 |
| 页面新开 tab（`window.open`/`target=_blank`） | ✅（`Target` 域，须 allowlist） | ❌ | ✅ `webNavigation.onCreatedNavigationTarget`（`webNavigation` 权限）、`tabs.onCreated` | 用 `webNavigation` 事件 |
| 完整 CDP 调试（console、断点、trace、性能、模拟设备/地理位置、Fetch 拦截…） | ✅ 26 个域（见 1.4），`Target` 支持 flat sessions（Chrome 125+） | ❌ | ❌ | **只有 debugger**；记住不含 Browser 域 |
| 无痕 | ⚠️ 需用户给扩展开 "Allow in Incognito" | ⚠️ 同左 | ⚠️ 同左 | 首版默认拒绝；见 1.4 |
| 多窗口 | ✅ 每个 tab 独立 attach；事件正常 | ✅ | ✅ `windows` API（URL 仍要 `tabs` 权限） | tabId/windowId 在 profile 内唯一 |
| 自己的扩展页 / 其他扩展页 | ⚠️ Chromium 源码只允许自己的 extension URL；其他扩展的 `chrome-extension://` 会拒 | ❌ 不可注入 | ─ | 不暴露给模型 |
| `file://` | ⚠️ 需用户打开 "Allow access to file URLs" | ⚠️ 同左 | ⚠️ 同左 | 通过 `chrome.extension.isAllowedFileSchemeAccess()` 检测 |
| 写页面内容（改 DOM/样式） | ✅ `Runtime.evaluate` / `DOM.setOuterHTML` / `CSS.*` | ✅ | ❌ | CDP；DOM 改动属于动作需审批 |
| 读剪贴板 | ⚠️ 页面上下文 | ⚠️ | ✅ 需 offscreen document + `navigator.clipboard`（Chrome 109+） | 非本 ticket 范围 |

补充：

- **`tabs` 权限只控制 `url/pendingUrl/title/favIconUrl` 四个敏感字段**，不控制命名空间本身；多数 `tabs` 操作（创建、刷新、导航、激活）不需要权限（[tabs 文档](https://developer.chrome.com/docs/extensions/reference/api/tabs)）。
- **扩展的 `fetch` 是另一条下载字节的路径**：扩展 service worker/fetch 在声明 host 权限后可跨源读响应（content script 仍受同源策略），带 `credentials: "include"` 才会带 cookie（[跨源网络请求](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests)）。这不会替代用户审批，只是实现选项。
- **`chrome.downloads.download` 的 `filename` 不能是绝对路径、不能含 `..`**；所以"下载到 DSH 指定临时目录"必须用 CDP `Page.setDownloadBehavior`（Page 域允许），或下载后让桥去读 Downloads 目录（不推荐，路径不可控）。
- **`activeTab` 零安装警告**，但只在用户手势（点 action、右键菜单、快捷键、omnibox）后临时授权当前 tab，导航到别的 origin 即失效，且不能访问 chrome:// 等受限页（[activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab)）。它不能替代"后台无人值守的跨标签自动化"。

### 1.3 Manifest 权限与安装提示

建议的首版 manifest（CDP-only 时）：

```jsonc
{
  "manifest_version": 3,
  "name": "DSH Chrome Bridge",
  "version": "0.1.0",
  "minimum_chrome_version": "125",
  "key": "<固定扩展 ID 的公钥，见下>",
  "permissions": [
    "debugger", "tabs", "tabGroups", "history", "downloads",
    "webNavigation", "alarms", "storage"
  ],
  // 仅当要做 content script 兜底 / scripting 时：
  // "optional_permissions": ["scripting"],
  // "optional_host_permissions": ["https://*/*", "http://*/*"],
  "background": { "service_worker": "src/background.js", "type": "module" },
  "action": { "default_popup": "popup.html" },
  "incognito": "not_allowed",          // 首版建议：无痕完全禁用；要支持时改 spanning 并单独审批
  "content_security_policy": { "extension_pages": "script-src 'self'; object-src 'self'" }
}
```

| 来源 | 权限/字段 | Chrome 安装或运行时提示（英文原文） | 用途与取舍 |
|---|---|---|---|
| `permissions` | `debugger` | `Access the page debugger backend.` + `Read and change all your data on all websites.` | **不能在 `optional_permissions` 中**（permissions API 的例外表明确列出）；安装即全站点调试权 |
| `permissions` | `tabs` | `Read your browsing history.` | 读 tab 的 url/title/favicon；若同时声明 `<all_urls>`，这条提示被吞掉（官方 permission-warnings 页） |
| `permissions` | `tabGroups` | `View and manage your tab groups.` | 分组属性读/改/重排（`tabs.group`/`ungroup` 属 tabs API，其权限要求见 6 的未核实项） |
| `permissions` | `history` | `Read and change your browsing history on all your signed-in devices.` | 历史（读 + 删 + addUrl）；单独的能力开关 |
| `permissions` | `downloads` | `Manage your downloads.` | 下载列表/开始/暂停/删文件；`downloads.open`/`downloads.ui` 是另外的权限与提示 |
| `permissions` | `webNavigation` | `Read your browsing history.` | `getAllFrames`、`onCreatedNavigationTarget`、frame 信息 |
| `permissions` | `alarms` | （无） | watchdog / 重连；见 2.5 |
| `permissions` | `storage` | （无） | `chrome.storage.local` 存 browserId、已配对公钥、设置 |
| `permissions` | `nativeMessaging` | `Communicate with cooperating native applications.` | 仅 native host 方案需要；content script 不能用 |
| `host_permissions` | `<all_urls>` | `Read and change all your data on all websites.`（按站点范围显示） | **CDP-only 不需要**；启用 scripting/content script 或扩展 fetch 时才要 |
| `optional_permissions` | `scripting`、`history`、`downloads` 等 | 运行时弹窗（必须在用户手势内 `permissions.request()`） | 可以把 history/downloads 挪到运行时，代价是要有可点的入口（首版没有管理 UI，只有 popup 按钮） |
| `optional_host_permissions` | `https://*/*`、`http://*/*` | 运行时逐 origin 提示 | 想按站点开兜底脚本时用；请求时只给实际用到的 origin 更合理 |

具体事实与引用：

- 权限警告字符串全部取自 [permissions-list](https://developer.chrome.com/docs/extensions/reference/permissions-list)（页面更新 2026-09-09）；`debugger` 的 "Read and change all your data on all websites" 是它自带的，不是 host_permissions 带来的。
- 官方 [声明权限](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions) 的"无需 host permissions 的特例"明确包括 "Interacting with the browser using the chrome.debugger API"；Chromium 源码注释也写 "The `debugger` permission implies all URLs access (and indicates such to the user)"。
- 同一页面说明：`debugger`、`declarativeNetRequest`、`devtools`、`geolocation`、`mdns`、`proxy`、`tts`、`ttsEngine` **不能**作为 optional permission（[permissions API](https://developer.chrome.com/docs/extensions/reference/api/permissions)）；运行时请求必须在用户手势内，且只能请求已在 manifest 声明的 optional 项。
- 对 manifest 增加/修改 `host_permissions` 或 `content_scripts.matches` 也会触发警告。
- **固定 extension ID**：unpacked 扩展的 ID 来自路径，路径/目录名一变 ID 就变；[`key` manifest 字段](https://developer.chrome.com/docs/extensions/reference/manifest/key) 可以在开发期保持同一 ID。做法是打包得到 `.pem`，把其中 `-----BEGIN PUBLIC KEY-----` 的 base64 单行放进 `key`。**没有固定 ID，`allowed_origins` 与 loopback 的 Origin 白名单都不可写**。`.pem` 私钥不入库。
- 安装提示的形态：Chrome 在安装/更新时用同一个对话框列出上述警告；更新若新增*required* 权限会禁用扩展直到用户接受；新增 optional 权限不会。我们自用只做 unpacked，不走商店，无审核。

### 1.4 受限面：页面、iframe、无痕、多窗口、调试器分离、版本

#### 1.4.1 不能（或受限）调试/注入的页面

- **`chrome://*`、`devtools://*`、Chrome Web Store（`chromewebstore.google.com`、`chrome.google.com/webstore`）、`view-source:`、`data:`（顶层）、其它扩展的 `chrome-extension://` 页**：`chrome.debugger.attach` 会被拒；`activeTab` 与 content script 同样进不去（官方 activeTab 页："Access is not granted to restricted pages, such as chrome:// pages"；match pattern 的 scheme 也只有 `http`/`https`/`*`/`file`）。
- Chromium 的 `ExtensionMayAttachToURL()` 还明确：**`about:blank` 允许**；`blob:` 若其 origin 允许则允许；**自己的 extension 页面允许**；**其它扩展的 extension 页面不允许**（除非命令行开关）；`file:` 需用户给扩展开 "Allow access to file URLs"（否则 `kFileUrlsRequireFileAccess`）；随后才检查 `IsRestrictedUrl`（chrome://、商店等）。见 [debugger_api.cc](https://source.chromium.org/chromium/chromium/src/+/main:chrome/browser/extensions/api/debugger/debugger_api.cc)。
- 用户可读 `chrome.tabs` 的 `url`/`pendingUrl` 来**先判断再 attach**；**两个 URL 都要检查**（导航未提交时 `pendingUrl` 可能已受限）。
- **企业策略**：`ExtensionSettings.runtime_blocked_hosts` 命中的 URL（或其中任一 frame）会让 `attach()` 失败并报 "This page cannot be scripted due to an ExtensionsSettings policy."；已 attach 的目标里任一 frame 导航到被 block 的 host 会自动 detach（官方 debugger 文档）。

#### 1.4.2 iframe 是最大的坑（写进错误码与文案）

- **"任何 frame 可调试"是 attach 的前提**：Chromium 的 attach 检查会遍历 frame 及其祖先；任一 frame 是 WebUI（chrome://）、privileged WebContents、其它扩展 URL 或受限 URL，**整个 tab 的 attach 被拒**。已 attach 后这种 frame 加载也会导致 detach。**这不是权限请求能解决的**。
  - 官方一手表述见 Playwright Extension README 的 Troubleshooting："Chrome does not allow extensions to debug a page that contains a frame with a restricted URL, for example a page of another extension (`chrome-extension://`), a `chrome://` page, or a URL with a custom scheme. When such a frame loads, Chrome detaches the Playwright debugger."（[README](https://github.com/microsoft/playwright/tree/main/packages/extension#readme)）
  - 实际常见于**密码管理器等扩展在每个页面注入的 inline frame**。Playwright 的建议：在目标站点上关掉/设为 On click，或用干净 profile。BrowserMCP 采取了更激进的兜底：用 `scripting` + content script **删掉别的扩展的 frame 再 attach**（需要 `<all_urls>`，会改页面，且 Chrome 在该 frame 存在时甚至拒绝 detach，只能重试/先删 frame）——见其 `debugger.ts` 的 `attachRemovingExtensionFrames` / `letGoOfBlockedSession`。**建议我们首版不要这样做**：改为返回 `TAB_BLOCKED_BY_OTHER_EXTENSION_FRAME` 并给出可操作提示。
- 同一进程的 frame：它们没有独立 target，是**不同的 execution context**；监听 `Runtime.executionContextCreated`，在 `Runtime.evaluate` 里用 `contextId`。
- 跨进程 iframe（OOPIF）：**独立 target**。Chrome 125+ 支持 **flat sessions**：`chrome.debugger.sendCommand` 的 target 可带 `sessionId`；先对根 target `Target.setAutoAttach {autoAttach:true, waitForDebuggerOnStart:false, flatten:true, filter:[{type:"iframe", exclude:false}]}`，在 `Target.attachedToTarget` 里得到 `sessionId`（官方 debugger 文档的 "Attach to related targets" 示例）。**auto-attach 只覆盖直接子 frame，不递归**：A→B→C 要在 B 的 session 上再发 `Target.setAutoAttach`。Chrome 125 以下没有 flat sessions，跨进程 iframe 的完整处理会非常痛苦 → 这是 `minimum_chrome_version: 125` 的主要理由。
- `chrome.scripting` 路线的 iframe 语义不同：`target.allFrames` 只注入有 host 权限的 frame；`about:blank`/`srcdoc`/sandboxed 需 `match_about_blank` 或 `match_origin_as_fallback`（后者 Chrome 119+，要求 path 为 `*`）；注入结果数组**主 frame 保证在第一个，其余 frame 顺序不定**。`main` world 受页面 CSP 限制。
- `chrome.webNavigation.getAllFrames`（`webNavigation` 权限）可用于推断 frame URL 列表 / 诊断"哪个 frame 挡了 attach"，但不能绕过。
- **无法 attach 的 tab 不要无限重试**：至少区分 `TAB_BLOCKED_BY_OTHER_EXTENSION_FRAME`（含 frame URLs）、`TAB_RESTRICTED_URL`、`DEVTOOLS_ATTACHED`、`DEBUGGER_BUSY`、`TAB_CLOSED`。

#### 1.4.3 无痕（Incognito）

- 扩展**默认不在无痕窗口运行**；用户要在 `chrome://extensions` → 详情 → 打开 "Allow in Incognito"（官方 [声明权限](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)：file URL 与 incognito 都要用户在详情页给访问）。代码可用 `chrome.extension.isAllowedIncognitoAccess()` 检测。
- manifest 的 [`incognito` key](https://developer.chrome.com/docs/extensions/reference/manifest/incognito)：`spanning`（默认；单进程共享，无痕 tab 的事件带 `incognito` 标记，但无痕 tab 不能用该共享进程加载扩展页）、`split`（独立进程 + 独立内存 cookie store；常规/无痕进程无法通信，storage.sync/local 仍共享）、`not_allowed`（不能启用）。
- Chromium 源码的 `ExtensionMayAttachToTargetProfile()` 要求 `allow_incognito_access` 才能 attach 到无痕 profile 的 target；`tabs.Tab.incognito` 可用来过滤。
- **首版建议 `incognito: "not_allowed"`**（或在 spanning 下显式拒绝 `tab.incognito`），把无痕排除在"全开能力"之外：无痕的语义就是不留痕，DSH 的日志/审批/快照会与它冲突。若将来支持，要单独的"允许无痕"开关 + 单独审批，绝不因为用户给扩展开了 incognito 就默认允许。

#### 1.4.4 多窗口、多 profile 与 ID 稳定性

- `chrome.tabs.query` 默认跨该 profile 的所有窗口；`windows.getAll({populate:true})` 拿窗口内 tabs；`windows.update({focused:true})` 激活窗口。基础窗口操作不需要额外权限；要读 tab 的 url/title 仍需 `tabs` 权限（或 host 权限）。`lastFocusedWindow` 的语义见 windows 文档。
- tab / window / tab-group 的 ID **只在当前浏览器会话（profile 内）唯一且稳定**；浏览器重启后重新分配（tabGroup 文档：group ID "unique within a browser session"）。不能把 tabId 持久化当身份；恢复会话后用 URL+window 或 ownership map 重建。
- **profile 名没有公开 API 给扩展读**（`chrome.identity.getProfileUserInfo` 是账号邮箱，不是 profile 目录名）。多 profile 的区分靠：`browserId`（扩展生成、存 `chrome.storage.local`）+ 用户在 popup 里起的 label。Playwright 用 `--profile-dir-name` 在宿主侧指定 profile；我们的扩展无法知道自己是哪一个目录。
- 不同 profile 的扩展实例互不可见对方的 tabs；每个 profile 各自建一条 WS 连接、各自存储配对公钥。**桥的 tab 身份必须写成 `(browserId, tabId)`**，否则两个 profile 的 tabId 会串。

#### 1.4.5 调试器被分离（detach）/ 抢占

- `chrome.debugger.onDetach(source, reason)` 的 **reason 枚举只有 `target_closed`（tab 被关）与 `canceled_by_user`（用户点了调试警告条的 Cancel）**（[debugger API 类型](https://developer.chrome.com/docs/extensions/reference/api/debugger)）。官方说明写：会话在 "the tab is being closed or Chrome DevTools is being invoked for the attached tab" 时结束。
- **DevTools 会抢**：打开 DevTools 的 tab 不能再被扩展 attach（Chromium 的报错文案："Another debugger is already attached to the * with id: *."）；已 attach 的 tab 上开 DevTools 会 detach。**不要细分 reason**（官方只暴露两个值；DevTools 场景的 reason 不可依赖），以 `onDetach` 回调本身为准，重新 attach 前先征得用户同意。
- 另一个 debugger（另一扩展）占用时 attach 失败 → `DEBUGGER_BUSY`。
- 用户 **Cancel**（`canceled_by_user`）是明确的"我不允许"信号：扩展应进入 **paused** 状态、detach 全部、拒绝后续请求，等待用户在 popup 按 Resume（BrowserMCP 正是这样做的：`canceled_by_user` → paused + state 广播）。注意：**自己调用 `chrome.debugger.detach()` 不会触发 `onDetach`**（BrowserMCP 代码注释；官方文档也把 onDetach 定义为 "browser terminates … for the tab"）。
- **SW 重启后可能残留 attach**：浏览器/扩展不一定自动释放。扩展启动时调 `chrome.debugger.getTargets()`，对 `attached && tabId` 但不在自己内存 attach 集的 target 调 `detach`（BrowserMCP `detachStale()`），以免警告条一直挂着。反过来说，**"已 attach" 不能只存内存状态**。
- Chrome 在 attach 期间**在当前 profile 的每个浏览器窗口显示警告条**；用户只有点 Cancel 才能关；下次 attach 会再次出现（官方 debugger 文档原文）。这意味着"长期 attach 挂着等命令"会让用户一直看到警告——**按需 attach、用完或空闲即 detach** 是更贴合 UX 的策略（ticket 05 决定 attach 生命周期）。
- 扩展更新/reload 会销毁调试器会话与 SW；`runtime.onInstalled` 后重新开始。

#### 1.4.6 "完整 CDP" 的边界（逐域）

`chrome.debugger` 文档列出的**可用 CDP domain（26 个）**：
`Accessibility, Audits, CacheStorage, Console, CSS, Database, Debugger, DOM, DOMDebugger, DOMSnapshot, Emulation, Fetch, IO, Input, Inspector, Log, Network, Overlay, Page, Performance, Runtime, Storage, Target, Tracing, WebAudio, WebAuthn`。

**不在其中**（会失败）：`Browser`（`Browser.setDownloadBehavior`、`Browser.grantPermissions`、`Browser.setPermission` 等）、`Security`、`ServiceWorker`、`Profiler`、`HeapProfiler`、`Media`、`IndexedDB`、`DOMStorage`、`Memory`、`SystemInfo` 等——域清单以官方列表为准（Emulation 在，Memory 不在）；凡列表没写的都不可用。推论：

- "下载到指定目录"要用 **`Page.setDownloadBehavior`**，不能用 `Browser.setDownloadBehavior`。
- worker/service worker 的独立调试、浏览器级权限授予、网络条件（原生 throttling 的浏览器级部分）等不可用；`Performance`、`Tracing` 在页 target 上可尝试，但依赖 browser 级的调用会被拒。
- `Target` 域是允许的：**`Target.getTargets` / `attachToTarget` 等可能越过当前 tab 的范围**。若目标只是当前 tab 的 OOPIF，用 flat session（`Target.setAutoAttach`）即可；把 `Target.*` 留给"完整 CDP"授权级，并明确列出被拒的方法（BrowserMCP 的做法见其 `cdp-policy.ts`：拒绝 `Target.*` 全体、`Storage`/`IndexedDB`/`CacheStorage`/`DOMStorage` 域、`Network.getAllCookies` 等）。
- `chrome.debugger.sendCommand(target, method, params, callback)` 的 `target` 是 `{tabId}`（或 `targetId`/`extensionId`，Chrome 125+ 可加 `sessionId`）。方法/参数按 CDP 规范；不允许域或不存在的 target 会被 reject。
- `chrome.debugger.getTargets()` 的 `TargetInfoType` 为 `page` / `background_page` / `worker` / `other`；可查 `attached`。**不要假设 `targetId` 跨会话稳定**。
- `chrome.debugger.attach(target, requiredVersion)`：BrowserMCP 用 `"1.3"`；attach 返回后才有 `sendCommand` 的权限。`getTargets` 里 `attached=true` 可能是别的 debugger 或 DevTools 的。

#### 1.4.7 版本要求一览

| 机制 | 最低 Chrome | 说明 |
|---|---|---|
| `chrome.scripting` | 88+ | 需 `scripting` + host 或 activeTab |
| `ExecutionWorld`（`world: "MAIN"`） / `injectImmediately` / `documentIds` / `match_origin_as_fallback` | 95 / 102 / 106 / 119 | scripting 细节；注册脚本的 `world` 从 102+ |
| `chrome.tabGroups` | 89+ | `tabs.group` Chrome 88+ |
| `chrome.debugger` 活跃会话延续 SW 生命周期 | **118+** | [SW 生命周期](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle) |
| WebSocket 活动延续 SW 生命周期 | **116+** | 收发消息会重置 idle timer |
| `runtime.connectNative` 延续 SW 生命周期 | 105+ | host 崩溃/关闭后 port 关闭，需在 onDisconnect 里重连 |
| `chrome.alarms` 最小 30s 周期 | **120+** | lifecycle 页如此写；当前 alarms 参考页写"最低 1 秒"，两页不一致，按 30s 保守设计 |
| `alarms` 的 `persistAcrossSessions` | 150+ | 未支持时"行为不可预测"；自己每次启动重建 alarm |
| `chrome.debugger` flat sessions / `sessionId` | **125+** | OOPIF 的前提；建议 `minimum_chrome_version: "125"` |
| `downloads` 的 `UiOptions` | 105+ | 设置下载 UI 用 `downloads.ui` |
| `chrome.offscreen` | 109+ | 只有需要离屏 DOM/剪贴板才用 |

本次目标 Chrome 159 全部满足。`minimum_chrome_version` 建议 `125`（如果首版明确不承诺 OOPIF，可以降到更低，但会失去跨进程 iframe 能力）。另：不走 `--remote-debugging-port`（Chrome 136 起对默认 profile 的开关受限；Chrome 144 的远程调试授权有独立流程，见 [136 blog](https://developer.chrome.com/blog/remote-debugging-port)）；这些只作为调试/应急参考，不作为扩展方案。

---

## 2. 传输与安装对比

### 2.1 三种拓扑

```
(1) native messaging host（Chrome 启动 host）
DSH Host 插件 ◀─UDS / loopback─▶ native host（Chrome 拉起） ◀─stdin/stdout（4 字节长度+JSON）─▶ 扩展 SW ◀─chrome.debugger─▶ tab

(2) 本机 loopback WebSocket（DSH 是 server，扩展是 client）
DSH Host 插件 [ws://127.0.0.1:port] ◀──── WS ──── 扩展 SW ◀─chrome.debugger─▶ tab

(3) 混合：native host 只做"发现/启动/一次认证"，数据仍走 (2) 的 WS。
```

扩展**不能监听端口**——只要走 TCP，扩展必须是 client。Playwright 的 `crExtensionTransport.ts` 注释写得直接："An extension cannot listen on a port. Thus Playwright listens, opens the connect page..."。如果反过来让 DSH 连 Chrome 的 remote debugging 端口，授权会变成"Chrome 判定默认 profile 的全部窗口"（Chrome 144+ 授权流程），不符合我们按站点 + 动作的模型，不在本 ticket 讨论。

### 2.2 对比表

| 维度 | (1) Native messaging host | (2) loopback WebSocket | (3) 混合 |
|---|---|---|---|
| 谁发起 | 扩展 `runtime.connectNative`/`sendNativeMessage` → Chrome 拉起 host | 扩展 WS 客户端 dial DSH 的 `ws://127.0.0.1:port` | 扩展先用 native 拿 endpoint/nonce，再 dial WS |
| 组件 | 扩展 + host 可执行文件 + host manifest（独立 JSON）+ DSH 的 UDS 端点 | 扩展 + DSH Host 插件内嵌的 WS/HTTP server；**无需额外安装** | 两者都有 |
| 用户安装步骤 | 写 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/<name>.json`（绝对 path + allowed_origins），并安装/签名 host 二进制 | 只在 chrome://extensions → Load unpacked；DSH 启动即可 | 两者都要 |
| Chrome 权限 | `nativeMessaging`（提示 `Communicate with cooperating native applications.`） | 无额外权限 | 都有 |
| 端口 | 无 TCP 监听 | 必须 `127.0.0.1`（禁止 `0.0.0.0`）；有端口冲突与探测 | 同 (2) |
| 网页能否碰到 | 不能（不是网络端点） | **能发起尝试**：页面可连 `ws://127.0.0.1:port`，必须靠 Origin 校验拒绝（LNA 当前不拦 WebSocket，见 2.4） | 同 (2) |
| 同用户本机进程 | 可执行 host 二进制；不能只靠 argv 证明是 Chrome 调的（见 2.3） | 可连 port；靠配对/公钥挡住，同用户不是安全边界 | 同 |
| 生命周期 | host 由 Chrome 启动，initiator 是扩展；host 崩溃 port 断；Chrome 关闭即结束 | DSH 启动 server；Chrome 重启后扩展自己重连 | 混合 |
| SW 休眠 | Chrome 105+ `connectNative` 延续 SW；host 断了 SW 也会休 | WS 活动延续（116+）；alarm 30s + 重连 | 同 |
| 多 profile | 每个 profile 各自 connectNative → 各自 host 进程；需 `browserId` 区分 | 每个 profile 一条 WS；`browserId` 区分；一个 server 服务多 profile | 同 |
| DSH 不在时 | Chrome 起 host，host 找不到 DSH → 退出/重试 | 扩展 dial 失败，按退避重试 | |
| 消息大小 | host→Chrome **1 MB**；Chrome→host 64 MiB | WS 帧上限自定（比如 8–64 MiB），大图要分块 | |
| 安装升级 | Chrome 读 manifest；改 path/换 Chrome channel 要重写；卸载要手动清 manifest | 无 OS 级安装；替换扩展目录/Reload 即可 | 高 |
| 主要风险 | host path/签名、1 MB 上限、静态 manifest 的运维；权限提示吓人 | 本机监听口；Origin/Host 校验写错就裸奔；端口探测/冲突；SW 被杀后重连 | 两套都复杂 |
| 复杂度 | 高 | 中（BrowserMCP 给了完整可运行模板） | 最高 |
| 建议 | **备选 B**：要求"不监听 TCP"或 DSH 无法绑端口时选 | **默认 A** | 首版不做 |

### 2.3 native messaging 的硬事实

- host manifest 是**独立于扩展 manifest 的 JSON**，字段：`name`（小写字母/数字/`_`/`.`，不能以点开头结尾或连续点）、`description`、`path`（macOS **必须绝对路径**）、`type: "stdio"`、`allowed_origins`。`allowed_origins` 是"允许访问该 host 的扩展"列表，**不能含通配符**，按官方示例形如 `chrome-extension://<32 位 ID>/`（末尾斜杠）。见 [native messaging 文档](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging)。
- manifest 位置（**稳定版 Chrome，macOS**）：
  - 用户级：`~/Library/Application Support/Google/Chrome/NativeMessagingHosts/<name>.json`
  - 系统级：`/Library/Google/Chrome/NativeMessagingHosts/<name>.json`
  - Chrome for Testing 自 Chrome 146 起有独立目录（`.../Google/ChromeForTesting/NativeMessagingHosts`）；Chromium 用 `.../Chromium/NativeMessagingHosts`。**Chrome Beta/Dev/Canary 的路径官方文档未列，未核实**。
  - 用户级 manifest 位于 Chrome 用户数据目录根，**不是** `Default/` 下某个 profile → 一份 manifest 服务该 Chrome 的所有 profile；但每个 profile 里要有相同 extension ID（靠 `key` 固定）。
- 安装/升级/卸载：**macOS 没有安装命令/注册表**，把 JSON 放对位置 + host 二进制可执行即可。升级=替换二进制/改 JSON；卸载=删 JSON（不删会留下指向不存在路径的注册）。**Chrome 何时重新读取 manifest 未核实**（改完可能需重启 Chrome）。排障：`--enable-logging=stderr --log-level=1` 过滤 `native_messag`/`launch_context`。
- 协议：Chrome 为**每个连接**启动一个 host 进程，用 `stdin`/`stdout`；消息 = **4 字节本地字节序长度前缀 + UTF-8 JSON**；host→Chrome 单条 **1 MB**，Chrome→host **64 MiB**。`connectNative` 的 port 存活期间 host 一直跑；`sendNativeMessage` 每条消息起一个新 host（只把第一条 host 消息当响应，其余忽略）。
- host 启动时：**cwd = host 二进制所在目录**；**第一个 argv 是调用方 origin**（通常 `chrome-extension://<id>`），可用于日志/分辨多个 allowed origin。**不要把它当认证**：本机其它进程也能直接执行 host 并伪造 argv。
- `nativeMessaging` 权限必须在扩展 manifest 声明；`runtime.connectNative`/`sendNativeMessage` **不能在 content script 里调**（只能扩展页/SW）。官方安全提示：content script 能收网页消息，SW **必须校验 sender.origin/sender.url** 再转发给 host。
- Chrome 强制的是"**哪个扩展能连这个 host**"（`allowed_origins` + 调用方 origin）。它不阻止同用户进程直接运行 host 二进制，也不阻止同用户进程连你的 UDS。
- `connectNative` 保持 SW 活（105+）；host 退出让 port 关闭；必须在 `port.onDisconnect` 里重连 + 处理 `chrome.runtime.lastError`。
- 若选 native host 方案，DSH 侧仍需 host↔DSH 通道：建议 **UDS**（如 `~/Library/Application Support/DeepSeek Harness/.../chrome-bridge.sock`，目录 0700、socket 0600，Node `net.createServer` 可做）——这样整条链路**没有 TCP 监听**。host 找不到 DSH → 退出。
- 1 MB 上限的实际影响：**host→扩展**的命令/参数基本都小；**截图是扩展→host→DSH 方向（Chrome→host 64 MiB）** 不受限。若 DSH 要把大段字符串送进页面（`Runtime.evaluate`），要分块。

### 2.4 loopback WebSocket 的硬事实与安全要求

- **只绑 `127.0.0.1`**（Node：`server.listen(port, "127.0.0.1")`；省略 host 会绑所有接口）。若支持 IPv6：只另绑 `[::1]`，不要绑 `::`。校验 `Host` header 的 hostname ∈ `{127.0.0.1, localhost, [::1]}`，**并核对实际监听端口**；BrowserMCP 的 `isAllowedHost()` 就在防 DNS rebinding（恶意域名解析到 127.0.0.1，Host 仍是恶意域名）。
- **`Origin` 必须精确等于 `chrome-extension://<32 位 id>`**（由固定 extension key 决定），否则 403；缺 `Origin` 也拒。**不要 `Access-Control-Allow-Origin: *`**；`/status` 也只对扩展 origin 回显。Chromium 扩展的 WS 握手会带 `Origin: chrome-extension://<id>`（BrowserMCP 服务器依赖此点）。
- **网页能尝试连** `ws://127.0.0.1`。Chrome 的 **Local Network Access** 权限（Chrome 138 起试验）截至官方 2025-06 的博客明确写着 **"WebSockets … are not yet gated on the LNA permission"**，且是否已在 Chrome 159 默认生效**未核实**。所以**不能依赖浏览器替我们挡**：Origin 校验 + 配对/令牌是必需；LNA 以后也只是纵深防御。
- **同用户本机进程不是安全边界**：它能读同用户文件、能用原生 socket 伪造任意 Origin header。Origin 校验只防网页；配对/公钥只防"不知道秘密"的进程。对同用户恶意进程，正确态度是承认它已在信任边界内（写进 spec）。更强的隔离要靠 macOS 沙箱/不同用户/签名 helper——本版不做。
- 端口选择：
  - 扩展侧要发现端口。成熟做法：(a) **BrowserMCP**：固定候选 `9010, 9011, 9012`（首个空闲），扩展先 `GET /browsermcp/status`（只返回 product/version/protocol/pid，无秘密）再连 `/extension`；(b) **Playwright**：客户端 `listen` 随机端口 + 随机路径 `/extension/<uuid>`，然后用 Chrome 打开 `chrome-extension://<id>/connect.html?mcpRelayUrl=...`，用户在扩展页选标签；token 放 URL。Playwright 不用扫端口，但要求 DSH 能用指定 profile 打开 URL（`--profile-directory`）。
  - 建议首版：固定 3 个候选端口（**避开 9009–9012 BrowserMCP、12306 mcp-chrome、9200 BrowserOS、9222 常见 CDP**，例如 46821–46823，最终由 ticket 04 定）+ `/dsh-chrome/status` 探测 + `product` 字段防误连；全部占用时明确报错。以后可加 "connect 页" 模式。
  - `/status` 必须**只读、无副作用、无秘密**；不能被用来执行动作。
- **HTTP vs WS**：首版只要一个长连接 WS + 一个 `/status`。不要暴露未认证 HTTP 动作端点（Streamable HTTP MCP 之类）；轮询 HTTP 会有最多 30s 延迟（SW alarm 频率），不适合交互。
- **消息与 RPC**：JSON 文本帧；大图/大 HTML 要分块（建议单帧 ≤ 8 MiB，超出走 `blob.chunk` 序列 + sha256）。请求都要有 per-request timeout（BrowserMCP 的 ping 20s / pong 10s 超时、60s 静默断开可借鉴）。
- **TLS**：loopback 上 TLS 不能对抗同用户进程，还有自签证书问题；不需要。"传输不是认证"。

### 2.5 MV3 service worker 休眠、重连、重启

官方生命周期事实（[SW 生命周期](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)）：

- 30 秒无活动、单次请求超过 5 分钟、`fetch()` 响应超过 30 秒 → SW 被终止；事件/API 调用重置计时器。**内存状态随时会丢** → `browserId`、配对公钥、设置放 `chrome.storage.local`。
- Chrome 105+：`connectNative()` 保持 SW 活着；116+：WebSocket 收发消息重置 idle timer（并延伸生命周期）；118+：**活跃 debugger 会话**保持 SW 活着；114+：长连接消息传递才续命（开 port 本身不再重置计时器）。
- 这些是"续命"，不是保证：扩展更新/浏览器崩溃/强制停止仍会丢。**永远假设 SW 随时会死，所有状态可重建**。

建议机制（照 BrowserMCP 的可运行设计）：

- **watchdog**：扩展启动时创建 30s 周期的 `chrome.alarms`（Chrome 120+ 允许 30s；`periodInMinutes: 0.5`），`onAlarm` 调 `ensureRunning()`：WS 没连就扫描端口重连；顺带核对已 attach 的 tab。不能用 setTimeout（SW 休眠后 timer 消失）。
- **启动事件**：`runtime.onStartup`（Chrome 启动）→ ensureRunning；`runtime.onInstalled`（安装/更新/Chrome 更新）→ 初始化 alarm + 重连；`onAlarm` 是 SW 被唤醒的入口。**所有监听器在 SW 顶层同步注册**，否则唤醒事件收不到。
- **重连退避**：BrowserMCP 的 `RELAY_RECONNECT_DELAYS_MS = [1000, 2000, 3000, 5000]`（之后重复）；再加 30s alarm 兜底（SW 被回收 socket 会断，daemon 观察到 close）。协议版本不匹配要区分，不能无脑重试。
- **断线清理**：扩展在 WS 断开时 `detachAll()`（否则调试警告条一直挂），清内存 attach 集；daemon 把所有 in-flight 请求标失败、清 tab 状态；**不要自动重放点击/输入等有副作用的操作**（重连后最多由模型重发）。
- **paused 持久化**：用户 Stop / Cancel 后，扩展把 paused 存 `chrome.storage.session` 或 `local`，SW 重启后仍拒绝；Resume 只能用户手势。
- **attach 是懒的**：只在 DSH 要操作某 tab 时 attach；daemon 断线/用户 Stop → detach；不"后台常驻 attach"（警告条 UX，见 1.4.5）。

| 场景 | 现象 | 处理 |
|---|---|---|
| Chrome 启动 | SW 未必已运行；旧 attach 不存在 | `runtime.onStartup` + alarm 触发 ensureRunning；没有 tab 状态可恢复，重新枚举 |
| Chrome 重启 | WS 断；tabId/windowId 重发 | 同上；桥丢弃该 browser 的所有 tab 状态；重新枚举 |
| SW 被回收 | WS 断；daemon 见 close | alarm 或下一个事件唤醒重连；**重连后不自动重放动作**；`getTargets()` 清残留 attach |
| DSH 正常重启 | 端口关闭/重开；扩展在退避中 | 固定端口 + 持久公钥 → 自动重连，**无需重新配对** |
| DSH 崩溃 | socket reset/关闭 | 同 DSH 正常重启；pending 失败，不重放 |
| 扩展 reload（Load unpacked 的 Reload / 更新） | SW 销毁，debugger 会话释放；`chrome.storage.local` 保留 | 重新握手；固定 extension key → ID 不变 → 配对仍有效；版本号变化告知协议 |
| 用户关 tab | `onDetach`（target_closed）+ `tabs.onRemoved` | 从 registry 删 tab；pending 失败 |
| 用户点警告条 Cancel | `onDetach`（canceled_by_user） | 进入 paused，detach 全部；等 popup Resume（用户手势） |
| 用户打开 DevTools | attach 失败 / detach | 返回 `DEVTOOLS_ATTACHED`；不自动重试 |
| macOS 睡眠唤醒 | 定时器暂停、可能丢 ping | 唤醒后：连接仍在则继续；否则退避重连。不要把"错过 ping"当永久断开；给 grace |
| 多 DSH Session / 多窗口 | 共享一条 WS；tab 归属与队列在桥/扩展侧路由 | ticket 03/06 定；`(browserId, tabId)` 唯一键 |

### 2.6 配对、凭证、过期与撤销

**推荐：用"桥的公钥"配对，不用长期 bearer token。** 这是 BrowserMCP v2 已跑通的协议（可直接复用，见其 `packages/protocol/src/index.ts`，Apache-2.0）。

- 桥首次启动生成 **ECDSA P-256** 密钥对，存 DSH 私有目录 `identity.json`（0600），跨 DSH 重启/升级保留。扩展存"**已批准的桥公钥**"（`chrome.storage.local`，per Chrome profile）。
- 握手（每连接）：
  1. 扩展连上路径后发 `hello`，带 32 字节随机 `challenge` 与协议版本。
  2. 桥回 `welcome`：公钥、`pairingCommitment`（对当前连接随机 nonce 的 SHA-256）、对 `"{product}-pair-v1:{port}:{challenge}:{pairingCommitment}"` 的签名（**签名覆盖实际监听端口**，防中间人把 challenge 转发给真的 daemon 再拿签名）。
  3. 若扩展已信任该公钥：直接完成。否则扩展发自己的随机 nonce（`pairingNonce`），桥回 `pairingReveal`；扩展验 commitment 并计算 **6 位码** `f(公钥, extNonce, daemonNonce)`；**同一时刻桥的 UI 也显示同一个码**；用户比对后在扩展 popup 点 **Allow**。
  4. Allow 后公钥写入 `chrome.storage.local`；之后同一桥重启也**不再弹**（BrowserMCP 的体验：每台电脑一次）。
- 码的语义：6 位只是"人眼比对"的短认证串（BrowserMCP 注释：每连接 1/1,000,000 的成功率），安全性来自 commitment/reveal 顺序与签名；**不要把它当可长期复用的 token**，每次连接重新生成。
- 过期：**配对没有时间有效期**；撤销靠用户动作：
  - popup 提供 "Forget this bridge"：清掉该公钥并 `ws.close()`（BrowserMCP 当前源码未见显式 unpair 按钮 → 复用时要自己加）。
  - DSH 侧"换桥身份"= 删除 `identity.json`（下一连接未配对，要重新比码）或维护拒绝列表；DSH UI 应能显示"此 profile 已配对"。
  - 若未来要 `Allow once`：只在内存记此次连接，不写 storage，重连再问。
  - 若另加 bearer token：至少 32 字节随机、常量时间比较；**不要放 URL query**（会进日志）——浏览器 WS 不能自定义 header，可用 `Sec-WebSocket-Protocol` 子协议或握手首条消息；轮换 = DSH 重新生成 + 扩展重新录入。自用版**不推荐**（公钥配对已够）。
- "本机其他进程能不能接入"：
  - 网页：不能（Origin 校验，见 2.4）。
  - 同用户进程：**能尝试**。它能连口、能伪造 Origin/头（非浏览器），但没有私钥过不了签名，没有已配对公钥/码就停在 pending。不过在"同用户"威胁模型里它本就能读 DSH 配置/扩展存储——**不要说它能挡住同用户**。native messaging 同理。
  - 另一个 Chrome profile：有自己的 storage，未配对 → 要单独走一次码比对；`browserId` 不同，互不继承；DSH 要对每个连接分别显示配对码。
- DSH 的 `identity.json` 只是本机私钥，建议权限 `0600`（BrowserMCP 做法）。是否放 macOS Keychain 可后议。

### 2.7 多 profile / 多 Session

- 一个 Chrome profile 的扩展 SW 只能看到该 profile 的 tabs；**扩展无法读 profile 名**（`chrome.identity.getProfileUserInfo` 是账号邮箱，不是 profile 目录名）。`browserId` = 首次生成的 16 字节随机（base64url）存 `chrome.storage.local`，Chrome 重启/SW 重启不变，可让桥认成同一 "browser"；label 由 popup 里用户输入（或桥自动命名 "Chrome 2"）。BrowserMCP 用 `MAX_BROWSERS = 8` 限制同时连接数——可参考。
- 同一 daemon 同时服务多个 profile：每个 WS 一条连接（`browserId` 区分），流程/配对各自独立；**tabId 只在自己的 profile 内有意义**。桥对 DSH 内部的 tab 标识必须写成 `(browserId, tabId)`，否则会撞 ID（WS 协议上每条连接已经是一个 profile，帧里只需 tabId）。
- 一个 DSH 进程里的多个 Session 共用同一桥；tab 归属/并发/取消由 ticket 03/06 定；桥把 `(browserId, tabId)` 映射到扩展连接。**扩展侧没有 "Session" 概念**，所以必须由桥/DSH 强制作用域。
- 启动顺序：Chrome 先起 → 扩展扫描无桥 → 退避/等 alarm；DSH 先起 → WS 等连接 → 扩展连上。两种都要测。
- 同机开多个 Chrome profile 是常态；首版若只支持 default profile，要用 `browserId`/label 明示"只连接了哪个"，不要猜。

---

## 3. 可复用开源组件与许可

> 以下是 2026-12-24 的快照（npm `latest` 的发布时间 / GitHub main 提交），不是法律意见。许可证取包元数据或仓库 LICENSE；真正复用前复核 LICENSE、NOTICE 和依赖树。

| 项目（版本 / 日期） | 许可证 | 活跃度 | 可复用什么 | 注意 |
|---|---|---|---|---|
| **[BrowserMCP/mcp](https://github.com/BrowserMCP/mcp)**：`@browsermcp/mcp` 2.5.0（2026-11-12），main `b52a8ca`（2026-12-24） | Apache-2.0 | 活跃（main 当日有提交；README 已到 v2） | **整条 loopback 路线的蓝本**：`packages/protocol/src/index.ts`（ECDSA P-256 配对 + commitment + 6 位码 + 协议版本/错误码）；`packages/mcp/src/relay/server.ts`（只绑 127.0.0.1、Host/Origin 校验、token 常量时间比较）；`packages/extension-core/src/background/{connection,pairing,exposure,cdp-policy,debugger}.ts`（重连/退避、exposure 规则、CDP 拒绝清单、残留 attach 清理、SW 重启处理）；`apps/extension/wxt.config.ts` 的 manifest 权限组合 | 自带 Playwright 引擎和"agent 用自己的标签"的假设；**`cdp-policy.ts` 默认拒绝 `Target.*` 及 cookie/storage 域，不是"完整 CDP"**，要全开必须改造这个策略。协议包 `@browsermcp/protocol` 是 `private`、未发 npm（需拷源码并保留 Apache 头）。README 要求修改版另起名字/图标。构建需要 Node 24 + pnpm（npm 包要求 20+） |
| **[microsoft/playwright](https://github.com/microsoft/playwright)**：`playwright-core` 1.66.1（2026-12-17），main `2f0ecd6`（2026-12-23）；[Extension manifest](https://github.com/microsoft/playwright/blob/main/packages/extension/manifest.json) 0.7.0 | Apache-2.0 | 活跃 | `packages/playwright-core/src/server/chromium/crExtensionTransport.ts`：**服务端监听随机 WS + 打开 `chrome-extension://<id>/connect.html?mcpRelayUrl=…` + 用户在页里选标签/组**；`packages/extension/src/*`：tab 归属、每 profile token、tab group 归属、cookie 只读、disconnect 语义；扩展 manifest 权限：`debugger, activeTab, tabs, tabGroups, storage` + `<all_urls>` | 产品形态是 Microsoft 的浏览器扩展；官方 README 直接承认其 URL filter **不是安全边界**。我们是自研扩展，只借设计/代码模式，不把它当依赖或商店依赖。扩展 0.6+ 才有 resume/close-tabs，0.5+ 才有 background；要固定版本 |
| **[cyrus-and/chrome-remote-interface](https://github.com/cyrus-and/chrome-remote-interface)** 0.34.0（2026-02-09） | MIT | 低活跃（2026 只有一次发布） | Node 侧 CDP 客户端；API 简单，可作测试/诊断工具 | **不能把 `chrome.debugger` 当端点用**：它要 CDP WebSocket 或 `--remote-debugging-port`。与我们的传输不匹配，不能当桥的底座；类型也不如 `devtools-protocol` 全 |
| **[puppeteer/puppeteer](https://github.com/puppeteer/puppeteer)**：`puppeteer-core` 26.3.0（2026-12-17） | Apache-2.0 | 活跃 | 大量 CDP 命令的正确用法、`ConnectionTransport` 接口可被包装成自定义 transport；Chrome DevTools MCP 的底层 | `puppeteer.connect()` 要 `browserWSEndpoint`（浏览器级），**没有内置的 chrome.debugger/extension transport**。把 `chrome.debugger` 变成 CDP 要自己写 transport；不如 Playwright 已做好的 extension transport 参考成熟。不建议为此引入整个 Puppeteer |
| **[ChromeDevTools/devtools-protocol](https://github.com/ChromeDevTools/devtools-protocol)**：`devtools-protocol` 0.0.1781925（2026-12-24） | BSD-3-Clause | 活跃（Chrome 团队，频繁更新） | **CDP TypeScript 类型**（`Protocol` 命名空间）、`protocol.json`；建议作为唯一 CDP 类型依赖，避免手写方法名 | 只有协议/类型，没有传输/策略；版本随 Chrome 更新，要锁定 |
| **[websockets/ws](https://github.com/websockets/ws)**：8.23.4（2026-12-18） | MIT | 活跃 | DSH 侧的 WebSocket server（`noServer: true` + `handleUpgrade` 可按路径/Origin 手工分派，BrowserMCP 就这么用）；`maxPayload` 限制 | 只是 WebSocket 实现，不提供任何鉴权；Host/Origin/TLS/配对都得自己写 |
| **[ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp)** 1.17.0（2026-12-17） | BSD-3-Clause | 活跃 | 工具 schema/页面快照/Chrome 官方工具面的参考；**`--autoConnect`（Chrome 144+）是无扩展的应急备选** | 不是扩展；`--autoConnect` 拿的是 Chrome 判定默认 profile 的**全部窗口**、不按标签组最小授权；没有逐站点/逐动作审批；不走 Chrome 商店扩展权限模型。不要当主产品或"完整 CDP"答案 |
| **[GoogleChrome/chrome-extensions-samples](https://github.com/GoogleChrome/chrome-extensions-samples)** `api-samples/debugger/` | Apache-2.0 | 官方样例 | `chrome.debugger.attach` + `sendCommand` 的最小可运行例子 | 只是样例，无安全/重连 |
| **[hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome)**：npm `mcp-chrome-bridge` 1.0.31（2025-12-30），GitHub v1.0.0，最后 push 2026-01-06（此前研究快照） | MIT | **停滞约 1 年**（README Roadmap 仍列 `- [ ] Authentication`） | 可借阅 native messaging host + 扩展 + 本机 HTTP MCP 的"旧式"拼法；Chrome API 用法列表 | **不作底座**：无认证（历史、书签、网络响应体、脚本注入都能被本机调用）；自述架构里 Security 段缺失；向量检索/WASM/重排等无关复杂度大；维护停滞。最多抄某段 Chrome API 调用 |

**结论（怎么用）**

1. 以 **BrowserMCP 的 `protocol` + relay server + extension 的 connection/pairing/exposure 逻辑**为可复制的骨架（Apache-2.0，保留 LICENSE/归属；改名）。它的配对与重连是这条路线里最完整、被实际发布过的实现。
2. 以 **Playwright 的 `crExtensionTransport.ts`** 作为"connect 页 + 用户选标签"模式的备选（如果以后 DSH 愿意用 LaunchServices 打开 Chrome）。不要装 Playwright Extension 当前线。
3. 类型用 **`devtools-protocol`**；WebSocket 用 **`ws`**；CDP 客户端/runner 用 Playwright 或 Puppeteer 只在需要跑测试/脚本时（不是我们的 transport）。
4. **不把 mcp-chrome / BrowserMCP 整个 daemon / Playwright Extension / Chrome DevTools MCP 当产品底座**：分别因为无认证且停滞、策略默认拒绝完整 CDP 且绑定 Playwright 引擎、不是我们的扩展、没有扩展与站点级授权。都不满足"自研扩展 + DSH 按站点/动作审批"的目标。
5. 法务只做最低限度提醒：Apache-2.0 需保留 LICENSE/NOTICE 与改动声明，不能借官方名义；`devtools-protocol` 是 BSD-3；若以后引入 AGPL 项目（Skyvern/BrowserOS 之类，前一份研究已讨论）要单独评估——本方案不需要它们。

---

## 4. 推荐架构

### 4.0 默认结论

**默认选 A：loopback WebSocket。扩展是 WS 客户端；DSH 的 Host 插件内嵌 `127.0.0.1` WS server；配对用 BrowserMCP 式 ECDSA + 6 位码；不装 native host。**

理由：(1) 不需要在 Chrome 的 `NativeMessagingHosts/` 写 manifest，不需要额外的 host 可执行文件签名/路径维护，安装就是 `Load unpacked`；(2) 扩展侧和 DSH 侧都是普通 TypeScript，可复用 BrowserMCP 的 protocol/pairing/server 代码；(3) DSH 重启/Chrome 重启/SW 回收都已有清晰的重连路径；(4) 绑定口只在本机，靠 Origin + 配对即可挡住网页与未知进程（同用户是信任边界，已在 2.4 说明）。代价只是"存在一个本机监听口"和端口探测/冲突，都由 1 个 server + 3 个候选端口解决。

**什么时候改选 B（native messaging）**：如果安全评审要求"不得有任何 TCP 监听"，或 DSH 的运行环境/沙箱不允许绑定端口，或希望 Chrome 替我们绑定 host 生命周期。混合 C 不作为首版。

### 4.1 方案 A（推荐）：扩展主动拨 DSH 的 loopback WebSocket

**组件**

- **Chrome MV3 扩展**：service worker = WS client、握手/配对、`chrome.debugger` 适配、Tab/Window 事件、exposure 规则、alarms watchdog、paused 状态；popup = 连接状态、配对码 + Allow、Stop/Resume、Forget bridge、browser label；**首版无 content script**。
- **DSH Host 插件内的 `ChromeBridgeService`**（可放同一进程；不建议一开始就拆成独立 daemon）：WS/HTTP server（127.0.0.1）、`GET /dsh-chrome/status`、桥身份 `identity.json`（0600）、`browserId → 连接` 注册表、per-Session tab 归属、每调用的站点+动作审批挂钩（ticket 06）、命令白名单、取消/超时。对外只是 DSH 的工具实现（ticket 01/07）。
- **数据面**：一条 WS 多路复用 + JSON RPC；CDP 事件按需订阅；截图/大文本分块；无第二条 HTTP 控制面。

**数据流**

```
DSH 工具调用（chrome_*，ticket 07）
  → 策略检查（ticket 06：当前 tab 的 origin + 动作；每次调用）
  → ChromeBridgeService（session→tabs 归属、命令白名单、超时/取消）
  → WS（browserId, tabId, method, params）
  → 扩展 SW（exposure、paused、attach 检查）
  → chrome.debugger.sendCommand({tabId[, sessionId]}, …)
  → CDP result/event → 同一 WS → DSH 工具结果 / 事件流
```

**用户安装步骤**

1. 构建扩展（打包产物，manifest 固定 `key`）；Chrome → `chrome://extensions` → 打开 Developer mode → **Load unpacked** → 选扩展目录。记录 chrome://extensions 上显示出的 32 位扩展 ID（应等于固定 ID）。
2. 启动 DSH，启用浏览器工具（bridge server 开始监听候选端口）；DSH 设置/首启页显示配对码与"等待 Chrome 扩展连接"。
3. 点扩展图标 → popup 显示扫描到的桥（product `dsh-chrome`、版本）与 6 位码 → 与 DSH 上显示的码一致后点 **Allow**（每个 Chrome profile 一次）。
4. popup 显示已连接 + 本 profile 的 label（用户可起名）；DSH 端出现该 browser。
5. 第一次 attach 某个 tab，Chrome 会在该 profile 的每个窗口显示调试警告条（见 1.4.5）。用户可随时 Cancel 或在 popup 按 Stop。
6. 卸载：chrome://extensions 移除扩展（DSH 侧丢掉该 browser 即可）；DSH 卸载时删除 `identity.json`。

**安全边界**

- Chrome 层：只有安装提示里的全站点 debugger 权限（以及 tabs/tabGroups/history/downloads/webNavigation 等）。**站点级授权不是 Chrome 强制的**。
- 桥层（每次调用都检查）：origin/动作白名单；`(browserId, tabId)` 必须属于当前 Session；cookies/storage 类命令默认拒绝；`Target.*` 默认拒绝；"完整 CDP"是单独能力级（ticket 05/06）；`Input.*` 同一 tab 串行；禁止自动重放。
- 扩展层（静态边界）：只暴露 http(s) 和 about:blank；无痕默认拒绝；file 需用户开 file access 且显式允许；Chrome Web Store、`chrome://`、其它扩展页绝不暴露；`paused` 时全部拒绝；仅按请求 attach，空闲 detach；`onDetach(canceled_by_user)` → paused。
- WS 层：只绑 127.0.0.1；Host 白名单；Origin = 固定 extension ID；配对公钥；`/status` 无秘密；无 `ACAO: *`；不依赖 LNA。
- 信任边界：同用户本机进程视为可信（能读配置/内存）；网页、页面内容、模型输出、被提示注入的文本都是不可信输入。**模型不是安全边界**：审批/白名单在桥侧，不在模型侧。

**复杂度**：中。扩展约 1–2k 行 TS + DSH 侧 bridge 约 1k 行；主要工作量在配对/重连状态机、exposure 规则、策略挂钩；这些都有 BrowserMCP 参考实现。风险：端口冲突/扫描 UX、macOS 防火墙弹窗（未核实）、SW 被回收后的状态重建、受限 frame 的失败诊断。

### 4.2 方案 B：native messaging host（Chrome 启动）+ UDS 到 DSH

**组件**：扩展（多 `nativeMessaging` 权限；`runtime.connectNative`）+ **host 可执行文件**（Chrome 拉起，stdio 桥，连 DSH）+ **host manifest** + DSH 的 **UDS server**（建议不监听 TCP）。

**数据流**

```
扩展 SW ──stdin/stdout：4 字节长度+JSON──▶ native host（Chrome 启动）
                                                            │ UDS（0600）
                                                            ▼
                                                   DSH ChromeBridgeService
扩展 SW ──chrome.debugger──▶ tab
```

**安装步骤**

1. 把 host 二进制放到绝对路径（如 `~/Library/Application Support/DeepSeek Harness/chrome-bridge/dsh-chrome-host`），确保可执行并做签名/notarization（若 DSH 的分发形态要求）。
2. 写 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.deepseek.dsh_chrome.json`：
   ```json
   {
     "name": "com.deepseek.dsh_chrome",
     "description": "DSH Chrome bridge native host",
     "path": "/Users/<you>/Library/Application Support/DeepSeek Harness/chrome-bridge/dsh-chrome-host",
     "type": "stdio",
     "allowed_origins": ["chrome-extension://<固定 32 位 ID>/"]
   }
   ```
   `name` 必须与 `connectNative` 的字符串一致；`path` 绝对；`allowed_origins` 精确到扩展 ID、不能通配。
3. 扩展 Load unpacked（同 A）；manifest 加 `nativeMessaging` 权限，用户会在安装时看到 `Communicate with cooperating native applications.`。
4. DSH 启动并在 `$DSH_HOME/...` 创建 UDS（目录 0700、socket 0600）；扩展连上后按需要 attach。
5. 卸载：删 host manifest、删 host 二进制/DSH 的 UDS；Chrome 里的扩展移除。
6. 可能需要重启 Chrome 才会重读 manifest（**未核实**）。

**安全边界**

- Chrome 强制只有 `allowed_origins` 里的扩展能向该 host 发消息；**没有网络端点**，网页不可达。
- UDS 靠文件系统权限；同用户进程可连（不是边界）。host 的 `argv[1]`（origin）只能用于日志，不能当认证；要防"本机冒名 UDS server 驱动扩展"，仍要做配对/公钥或至少保证 host 只连 DSH 指定路径。
- 仍然有 debugger 的全站点权限与 attach 警告条——B 不改变页面的审批问题。
- 上层策略/审批完全同 A（在 DSH 侧）。

**复杂度**：高。额外需要 host 的打包/签名/Gatekeeper、绝对路径与 Chrome channel（stable/for-testing/Chromium）路径差异、host 生命周期与 1 MB 上限、UDS 权限与清理；`connectNative` 续 SW、`onDisconnect` 重连等仍要写。

**何时选**：需要"没有 TCP 监听口"、DSH 不能绑定端口、或想用 Chrome 的 host 生命周期。**不建议作为首版**，因为安装/升级/签名的维护成本明显高于 A。

### 4.3 方案 C：混合（native host 只做 rendezvous，WS 仍传数据）

**组件**：A 的 WS server + B 的小 native host（不传数据）。**数据流**：扩展 `connectNative` → host 向 DSH 要 `{port, nonce, expires}` → host 返回 → 扩展 `ws://127.0.0.1:<port>/extension?nonce=…`，nonce 一次性/短时有效 → 进入 A 的协议。host 还可用来"DSH 没运行时把 DSH 启动起来"（`open -a`）。

**取舍**：省掉端口扫描与固定端口；nonce 是额外的一次性认证；但**同时承担 A 与 B 两套安装/升级/权限**，代码路径多。**适合**：固定端口探测 UX 不可接受、或要让 Chrome 侧能唤醒 DSH 的 v2 功能。首版不做。

### 4.4 推荐落地顺序与后续触发

1. **先做 A 的最小闭环**：扩展 → WS → attach → `Runtime.evaluate` → detach；`chrome://extensions` Load unpacked；配对闭环。
2. 再做输入/导航/截图/上传/下载（Page/DOM/Input/Network/Page.setDownloadBehavior）；然后 history/downloads API；最后才开 `Target.*`/cookie 的"完整 CDP"级。
3. 触发改用/加 B 的条件（写进 ticket 04）：无法绑 127.0.0.1、安全评审否决监听口、或需要 Chrome 拉起 DSH。
4. 触发加 C 的条件：需要 DSH 未启动时 Chrome 侧主动唤醒；或端口扫描在多 profile/多 DSH 时不可靠。

**版本要求（A）**：Chrome ≥125（flat sessions；当前 159）、DSH 0.3.0-rc.5（Host 插件的 `ctx.tools` 等按 ticket 01 的结论）、Node 只需 DSH 自带运行时；扩展用纯 MV3（无构建期外部依赖，或仅 `devtools-protocol` 类型）。manifest `minimum_chrome_version` 建议 "125"。

---

## 5. 必须写进 spec 的接口与约束

这一节是"可以拿去定接口"的最小集合。名称/端口是建议值；凡标 `建议` 的由 ticket 04/05 最终拍板。

### 5.1 命名、路径、版本

- 产品字符串 `dsh-chrome`；协议版本整数 `1`；桥 WS 路径 `/dsh-chrome/ws`，状态 `/dsh-chrome/status`（只读、无秘密）；扩展 manifest 固定 `"key"`，把 ID 钉成 32 位。
- 候选端口 3 个（建议 `46821–46823`；避开 9009–9012/12306/9200/9222）；DSH 选首个可绑的，扩展按顺序探测；全部占用时 DSH 报错给出 `EADDRINUSE`，扩展显示"未找到桥"。
- DSH 私有数据：`$DSH_HOME/chrome-bridge/identity.json`（0600）保存桥的 ECDSA P-256 私钥/公钥（BrowserMCP 是 `~/.browsermcp/identity.json`，0600，跨重启保留）。
- `minimum_chrome_version` 建议 `125`（Chrome 159 是目标环境）；协议握手若版本不合必须 **close + 明确理由**，不能静默降级。

### 5.2 manifest 基线（详见 1.3）

- `permissions` 至少 `debugger`（**required**，不能 optional）、`tabs`、`tabGroups`、`alarms`、`storage`；`history`/`downloads`/`webNavigation` 作为必需还是 optional（需要 popup 用户手势按钮）由 ticket 05 定；**建议首版全部 required**（自用、全开、少一套权限弹窗）。
- **`host_permissions` 建议不写**（CDP 不需要）；将来做 content-script 只读兜底时，才加 `optional_permissions: ["scripting"]` + `optional_host_permissions: ["https://*/*","http://*/*"]`，运行时在 popup 按钮的 user gesture 里请求。
- 不加 `nativeMessaging`、`cookies`（除非 ticket 05 宣布 cookie 能力）、不加 `incognito` 访问；manifest `"incognito": "not_allowed"`（或 spanning + 运行时拒绝）。
- `key` 属公钥，可以入库；`.pem` 私钥不入库。
- 所有扩展页遵守 MV3 CSP（默认 `script-src 'self'`；无远程代码）。

### 5.3 WS 协议 v1（建议以 BrowserMCP v2 为蓝本裁剪重命名）

**发现/状态**

```json
GET http://127.0.0.1:46821/dsh-chrome/status
→ 200 {"product":"dsh-chrome","protocol":1,"minProtocol":1,"version":"0.1.0","pid":12345}
```

`fetch` 超时 2s；只对扩展 origin 回 `Access-Control-Allow-Origin`（echo，不用 `*`）；body 无 tab/URL/秘密。探测到再 `new WebSocket("ws://127.0.0.1:<port>/dsh-chrome/ws")`。

**帧**：一个 WS 文本帧一个 JSON 对象（大 blob 走分块）。所有消息有 `type`。连接 = 一个 Chrome profile（`browserId` 在 hello 中，之后 tabId 就够）。

- 扩展 → 桥：
  - `{"type":"hello","protocol":1,"extensionVersion":"0.1.0","browser":{"name":"Chrome","version":"159.0.8154.113","userAgent":"…"},"browserId":"<22 位 base64url>","capabilities":["flatSessions","tabGroups"],"challenge":"<base64 32B>","state":{"paused":false,"tabs":[]}}`
    - **未配对前 `state.tabs` 必须为空**（BrowserMCP 就是这么做的：配对前不向端口上的程序暴露标签）；配对后由 `tabs.list` / `state` 推送。
  - `{"type":"pairingNonce","nonce":"<base64 32B>"}`
  - `{"type":"response","id":42,"result":{...}}` 或 `{"type":"response","id":42,"error":{"code":"…","message":"…"}}`
  - `{"type":"event","event":{"type":"cdpEvent","data":{"tabId":7,"sessionId":"…","method":"Page.frameNavigated","params":{...}}}}`
  - `{"type":"event","event":{"type":"detached","data":{"tabId":7,"reason":"canceled_by_user"}}}`
  - `{"type":"event","event":{"type":"state","data":{"paused":true,"tabs":[...]}}}`
  - `{"type":"pong","id":…}`
- 桥 → 扩展：
  - `{"type":"welcome","protocol":1,"bridgeVersion":"0.1.0","publicKey":"<base64 SPKI>","pairingCommitment":"<base64 SHA-256(nonce)>","signature":"<base64 IEEE P1363>"}`
  - `{"type":"pairingReveal","nonce":"…"}`
  - `{"type":"request","id":42,"method":"cdp","params":{…}}`
  - `{"type":"ping","id":…}`（建议每 20s 一次；10s 无 pong 判定断开；60s 静默也断开——BrowserMCP 数值）
  - 协议不兼容 close code：4001（`unsupportedProtocol`），4002（`tooManyBrowsers`，BrowserMCP 上限 8 个 profile），4003（`shuttingDown`）。

**签名/比对码（建议照搬 BrowserMCP，改前缀即可）**

- 签名 payload：UTF-8 `dsh-chrome-pair-v1:<port>:<challenge>:<pairingCommitment>`；ECDSA P-256 + SHA-256；签名为 base64 IEEE P1363（`r||s`）。扩展必须核对**签名里的 port 就是它 dial 的 port**。
- `pairingCommitment = base64(SHA-256(daemonNonce 的 32 原始字节))`。
- 6 位码：`SHA-256("dsh-chrome-pair-code-v1:" + publicKey + ":" + extensionNonce + ":" + daemonNonce)` 的前 4 字节按 big-endian 取模 1,000,000，补零成 6 位（BrowserMCP 是 `482 913` 这样分两组显示）。**每次未配对连接都换码**；用户点 Allow 才写 `chrome.storage.local`。
- 未配对时：除握手/`pairingNonce`/`pairingReveal`/`ping-pong` 外，所有 `request` 返回 `NOT_PAIRED`；`hello.state.tabs` 空。

**请求方法（最小集）**

| method | params | result | 说明 |
|---|---|---|---|
| `tabs.list` | `{}` | `ExposedTab[]`（tabId/windowId/url/title/active/pinned/groupId/discarded/attached） | 仅已配对；只返回 exposure 允许的 tab |
| `tabs.create` | `{url?, windowId?, active?, group?}` | `{tabId}` | 默认 `about:blank` 或 `chrome://newtab` 按 ticket 05；新 tab 归调用 Session |
| `tabs.close` | `{tabId}` | `{}` | |
| `tabs.activate` | `{tabId}` | `{}` | 会激活窗口；要有 UX/审批 |
| `tabs.group` / `tabs.ungroup` | `{tabId, app/session}` | `{}` | 分组 title/color；tab group 只是 UX，不是安全边界 |
| `debugger.attach` | `{tabId}` | `Target.getTargetInfo` 的 targetInfo（含 targetId） | 幂等；内部 `chrome.debugger.attach({tabId},"1.3")`；失败给结构化错误 |
| `debugger.detach` | `{tabId}` | `{}` | 幂等；不触发 onDetach |
| `cdp` | `{tabId, sessionId?, method, params?}` | CDP 返回值 | 白名单/策略在桥侧先过；`Input.*` 同一 tab 串行；不支持/被拒的域报 `CDP_METHOD_NOT_ALLOWED` |
| `events.subscribe` | `{tabId, domains:["Network","Runtime","Log"]}` | `{}` | 按需开域，事件走 `cdpEvent`；避免默认全量流 |

**错误码（必须稳定，模型/用户可辨）**

`NOT_PAIRED` / `PAUSED` / `UNSUPPORTED_PROTOCOL` / `TOO_MANY_BROWSERS` / `TAB_NOT_FOUND` / `TAB_RESTRICTED_URL` / `TAB_BLOCKED_BY_OTHER_EXTENSION_FRAME`（附 `frames:[url…]`）/ `DEVTOOLS_ATTACHED` / `DEBUGGER_BUSY` / `DEBUGGER_DETACHED` / `CDP_METHOD_NOT_ALLOWED` / `TIMEOUT` / `CANCELLED` / `POLICY_BLOCKED` / `INTERNAL`。每个错误带面向用户的下一步（例如"请在此站点关闭 X 扩展，或换一个 Chrome profile"）。

**超时/并发/容量（建议值，可调）**

- 请求超时：默认 30s；`Page.navigate`/截图/等待类 60s；attach 10s。超时后桥要发 `CANCELLED` 或让扩展中止跟踪（CDP 没有统一 cancel；对长 `Runtime.evaluate` 用 `Runtime.terminateExecution` 作为可选）。
- 每 tab 同时 1 个 `Input.*` 队列；其它读命令可并行（BrowserMCP：Input one at a time per tab，input timeout 防挂死）。
- 单帧 ≤ 8 MiB；截图/大 DOM 分块（`{type:"blob", id, seq, total, bytes(base64), sha256}`），或直接写临时文件由 DSH 读（更省上下文，ticket 07 定）。
- 最多 8 个 browser profile 连接（参考）；每个 tab 1 个 debugger 会话；已 attach 的 tab 不跨 Session 共享。
- 断线/重连后**不重发未确认的写操作**；读操作可以重试，写操作交给模型重新决策。

### 5.4 扩展侧必须实现的规则（安全/UX，不依赖模型）

1. **exposure**（同 BrowserMCP `exposure.ts` 思路）：`tab.id !== -1`、`!discarded`、非无痕（除非显式开启）、URL 与 `pendingUrl` 都是 http/https 或 `about:blank`；拒绝 `chrome://`、`devtools://`、其它扩展页、Chrome Web Store、`view-source:`、`data:`；`file:` 必须 `isAllowedFileSchemeAccess()` 且显式允许。
2. 只对通过的 tab 暴露 URL/title；跨 profile 不泄漏。
3. 未配对 → 不返回 tabs；所有请求 `NOT_PAIRED`。
4. `paused`（Stop / Cancel）→ 拒绝所有请求、`detachAll`；Resume 必须是 popup 用户点击；paused 存 storage（SW 重启仍在）。
5. **attach 只由桥的 `debugger.attach` 触发**（不因列表/分组就 attach）；空闲/断线即 detach；attach 前重新验证 exposure（Stop/导航可能在途中发生——BrowserMCP 的 `verify` 回调就是这个）。
6. `onDetach`：`canceled_by_user` → paused + 通知；其它 → `detached` 事件；`detach()` 自己调用不触发 onDetach，注意状态。
7. 启动时 `debugger.getTargets()` 清理"自己不在内存 attach 集里的 attached tab"（残留警告条），失败可忽略（别人/DevTools 的）。
8. 扩展不记录页面文本/密码/token 到日志；不把 URL query 中的敏感值写日志（用脱敏）。
9. 对 `Runtime.evaluate`/`Page.navigate` 之后 URL 的改变必须广播（`state`/`tabUpdated`），桥据此撤销旧 origin 的授权（ticket 06 的审批必须绑定实时 origin，而不是 attach 时的 origin）。
10. 任何"全开"能力（完整 CDP、cookie/storage、Target.*、上传、下载、历史）都有独立的能力开关与审计；默认值由 ticket 05/06 决定。

### 5.5 DSH/桥侧必须实现的规则

- **每次** `attach`/`cdp` 前检查：调用 Session 对 `(browserId, tabId)` 的归属；当前 tab 的 origin 是否在本次授权范围；动作是否在该 origin 的允许类里。发起动作前严禁只依赖"模型认为已授权"。
- **导航/重定向后**：撤销旧 origin 的授权（至少下一次调用必须重新询问）；跨源 iframe 的 JS 执行要检查 frame 的 origin（必要时回退为需要单独授权）。
- **CDP 命令默认拒绝清单**（来自 BrowserMCP `cdp-policy.ts`，作为安全默认）：`Network.getAllCookies/getCookies/setCookie/setCookies/deleteCookies/clearBrowserCookies/clearBrowserCache`、`Network.loadNetworkResource`、`Target.*` 整域、`Storage`/`IndexedDB`/`CacheStorage`/`DOMStorage` 整域；另外 `Fetch.*`（可改请求）和 `Page.navigate` 属于动作。**"完整 CDP"= 用户明确开启+重新批准后才放宽**；即使放宽也没有 `Browser` 域。
- **审计**：记录 tool、browserId、tabId、origin、动作类别、结果、时间；不记页面正文/密码。可按会话/时间清除。
- **界面**：显示连接状态、当前 browser/label、paused、配对码、撤销（Forget）；首版不做管理页但 popup 的这些入口是必需的安全控件。
- **跨 Session**：tab 归属在桥侧；子 Agent 不获得父 Session 的 tab 权限（按 ticket 01/03 结论）。
- **多 DSH 进程/多实例**：端口冲突/同 identity 冲突要有定义（建议第二个实例启动失败或只读，不共享私钥文件乱抢）；在 spec 写一条。
- **卸载/重置**：DSH 端"重置桥身份"= 删 identity + 断开连接 + 全部扩展显示未配对；popup "Forget" 清列表并关 WS。

### 5.6 必须通过的验证（PoC 验收清单，未实测）

| # | 场景 | 断言 |
|---|---|---|
| 1 | 只绑 127.0.0.1；用 LAN 地址访问 | 连不上；`Host: evil.example` 403；`Origin: https://evil.example` 的 WS 403；缺 Origin 403 |
| 2 | 首连配对 | 未配对时 `tabs.list` 返回 `NOT_PAIRED`；popup 与 DSH 显示同一 6 位码；Allow 后连接状态为 paired；重启 DSH 后不再要码 |
| 3 | 错误码/篡改 | 用错公钥签名/错 port 的签名 → 扩展拒绝；错码 → 不允许 |
| 4 | SW 被回收 | `chrome://serviceworker-internals` Stop 该扩展 SW → 30s 内（或下一事件）重连；未残留调试警告条 |
| 5 | Chrome 重启 | 重启后扩展在 onStartup 重连；tab 列为空后重新列出；旧 tabId 不再使用 |
| 6 | DSH 重启 | 扩展自动重连；无重新配对；pending 请求失败而非卡死；不重放已发出的点击 |
| 7 | attach 可见性 | attach 后 Chrome 当前 profile 每个窗口出现警告条；点 Cancel → 扩展 paused + 所有请求 `PAUSED`；popup Resume 后才可再 attach |
| 8 | DevTools 冲突 | 对已 attach tab 开 DevTools → detach/`DEVTOOLS_ATTACHED`；不自动重试循环 |
| 9 | 受限页面 | `chrome://extensions`、Chrome Web Store tab：不列出/不 attach；`file://` 未开权限时拒绝，开启后可用 |
| 10 | 受限 frame | 页面含别的扩展的 `chrome-extension://` iframe：attach 失败并报 `TAB_BLOCKED_BY_OTHER_EXTENSION_FRAME` + frame 列表；禁用该扩展后可用 |
| 11 | OOPIF | 含跨源 iframe 的页面：Chrome 125+ 后能取到子 session 的 execution context / evaluate（用 `Target.setAutoAttach` + `sessionId`）；Chrome 124 不支持 |
| 12 | 可信输入 | `Input.dispatchMouseEvent` 后页面事件 `isTrusted=true`；`Runtime.evaluate` 返回页面值 |
| 13 | 上传 | `DOM.setFileInputFiles` 对真实 `<input type=file>` 生效；审批显示绝对路径 |
| 14 | 下载 | `Page.setDownloadBehavior` 写指定临时目录，DSH 能读到文件；`chrome.downloads.search` 能看到条目；`filename` 绝对路径被拒 |
| 15 | 历史 | `history.search` 返回条目（只在该能力开启时）；关闭后工具不可见/拒绝 |
| 16 | 完整 CDP 默认拒绝 | 未开"完整 CDP"时 `Network.getAllCookies`/`Target.getTargets`/`Storage.*` 返回 `CDP_METHOD_NOT_ALLOWED`；开启并重新批准后可用 |
| 17 | 多 profile | 两个 Chrome profile 各有 `browserId`，连接互不覆盖；tab 列表不串；各自配对 |
| 18 | 可选权限 | `permissions.request` 只能由 popup 点击触发；拒绝后扩展不崩 |
| 19 | 多窗口 | `tabs.list` 包含所有窗口；`tabs.activate` 聚焦正确窗口 |
| 20 | 重启后状态 | 配对/连接状态在 SW 重启后恢复；`getTargets()` 没有遗留的 attached tab |

### 5.7 交给后续 ticket 的未决项（不要在本文件替它们拍板）

- **ticket 04**：固定端口 vs connect 页；候选端口常数；token 是否仅作可选；单 DSH 实例的端口冲突语义。
- **ticket 05**：history/downloads/cookie/完整 CDP 的默认开关；`scripting` 只读兜底是否做；attach 的空闲超时；是否把 history/downloads 改成 optional。
- **ticket 06**：origin 规范化（scheme/host/port/IP/localhost/file）、访问一次/站点/全部三档、导航后撤销的粒度、iframe origin、上传/下载权限。
- **ticket 03**：Session↔tab 归属、子 Agent 隔离、并发和取消。
- **ticket 07**：工具数量/命名/输出（快照格式、ref 失效、截图大小）、按需事件订阅是否暴露给模型。

---

## 6. 未核实项

- **没有运行验证**：本文没有安装扩展、没有 start Chrome、没有连 WS、没有实测任何站点；所有结论来自官方文档、Chromium 源码、CDP 规范与开源项目源码/README（2026-12-24 快照）。"能做"不等于"在 Chrome 159 上已实测通过"。
- **Chrome 159 的具体行为**：Local Network Access 是否默认生效、是否已覆盖 WebSocket（官方 2025-06 文章说没有；此后变化未追踪）；调试警告条的实际文案与是否会按窗口/按 tab 变化 —— 官方只描述行为，没有给文案；企业策略/托管 Chrome 未评估。
- **`Runtime.evaluate` 是否绕过页面 CSP**：官方只明确 content script 注入 main world 时页面 CSP 适用；"CDP 求值不受 CSP"是 DevTools 的常识性推断，未在 Chrome 159 实测。
- **原生 host manifest 何时重读**：改 manifest 后是否需要重启 Chrome，未核实。Chrome Beta/Dev/Canary 的 manifest 目录未在文档列出（只列了 Chrome / Chrome for Testing / Chromium）。
- **`chrome.debugger.getTargets()` 在没有 `tabs` 权限时是否足以列 URL/title**：未实测；文中将 `tabs` 仍列入基线。**`chrome.tabs.group()` 是否要求 `tabGroups` 权限**：官方 function 页面上没有列权限，tabGroups 页说去 tabs API 做分组；不要依赖具体报错，按需以实测为准。
- **`chrome.alarms` 最短周期**：SW lifecycle 页写 Chrome 120+ 支持 30s，alarms API 参考页现在写"最低 1 秒"；两处矛盾，按 30s 设计。`persistAcrossSessions` 在 150+ 上线、以及 Chrome 159 是否还有变化，未实测。
- **SW 存活的边界行为**：Chrome 116+ WebSocket 续命、118+ debugger 续命是文档口径；"扩展更新/Chrome 崩溃/强制停止后残留 attach"的实际状态与 `getTargets()` 清理效果未实测（BrowserMCP 源码有针对性处理，但那是它自己的环境）。
- **受限 frame 的具体集合**：Chromium 源码的 `IsRestrictedUrl`/frame 祖先检查比文档细；PDF viewer 的 extension frame 被特殊跳过，PDF 页面能否 attach、能否读 PDF 文本未验证；`blob:`、`data:`、`srcdoc`、sandbox 的组合只按源码推断。
- **macOS 弹窗**：首次 `listen(127.0.0.1)` 是否触发 macOS 防火墙"接受传入连接"提示，未验证；这会影响首次配对 UX。
- **Playwright 的 token 细节**：每 profile token 如何存储/轮换、connect 页在 Chrome 159 的具体表现，只读了 README/源码注释；未在 Chrome 159 实测。BrowserMCP 的 6 位配对码与 ECDSA 实现读的是 `main` 源码（v2.5.0 附近），并非安装后行为。
- **许可**：只读了 package.json/LICENSE 顶层；未逐文件审计 NOTICE、依赖许可、商标/名称使用条款；不构成法律意见。
- **生态快照**：版本号、GitHub 活跃度、npm 发布时间抓于 2026-12-24，会变化；引用前重新确认。

---

## 7. 参考链接

**Chrome 扩展平台（官方，2026-12-24 访问）**

- [`chrome.debugger` API](https://developer.chrome.com/docs/extensions/reference/api/debugger)（可用 CDP domain、flat sessions Chrome 125+、attach 警告条、企业策略、detach 语义）
- [`chrome.scripting` API](https://developer.chrome.com/docs/extensions/reference/api/scripting)（InjectionTarget、ExecutionWorld、Chrome 88+/95+/102+/106+/119+）
- [`chrome.tabs`](https://developer.chrome.com/docs/extensions/reference/api/tabs) / [`chrome.windows`](https://developer.chrome.com/docs/extensions/reference/api/windows) / [`chrome.tabGroups`](https://developer.chrome.com/docs/extensions/reference/api/tabGroups) / [`chrome.history`](https://developer.chrome.com/docs/extensions/reference/api/history) / [`chrome.downloads`](https://developer.chrome.com/docs/extensions/reference/api/downloads) / [`chrome.webRequest`](https://developer.chrome.com/docs/extensions/reference/api/webRequest) / [`chrome.webNavigation`](https://developer.chrome.com/docs/extensions/reference/api/webNavigation) / [`chrome.alarms`](https://developer.chrome.com/docs/extensions/reference/api/alarms)
- [权限清单（含每条警告原文）](https://developer.chrome.com/docs/extensions/reference/permissions-list) · [声明权限](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions) · [权限警告](https://developer.chrome.com/docs/extensions/develop/concepts/permission-warnings) · [`chrome.permissions`（optional 例外表）](https://developer.chrome.com/docs/extensions/reference/api/permissions)
- [native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging) · [Extension service worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle) · [content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) · [match patterns](https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns) · [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) · [cross-origin network requests](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests)
- [Manifest — key](https://developer.chrome.com/docs/extensions/reference/manifest/key) · [Manifest — incognito](https://developer.chrome.com/docs/extensions/reference/manifest/incognito)
- [Local Network Access blog（2025-06-09）](https://developer.chrome.com/blog/local-network-access) · [LNA guide](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)（两者都写明 WebSocket 当时未被 LNA 权限限制）
- [Chrome 136 远程调试开关变更](https://developer.chrome.com/blog/remote-debugging-port)（解释为什么不走 `--remote-debugging-port`）

**Chromium 源码 / CDP**

- [`chrome/browser/extensions/api/debugger/debugger_api.cc`](https://source.chromium.org/chromium/chromium/src/+/main:chrome/browser/extensions/api/debugger/debugger_api.cc)（`ExtensionMayAttachToURL`、frame 祖先检查、file/incognito（`allow_incognito_access`）约束）
- [`chrome/common/extensions/api/debugger.json`](https://source.chromium.org/chromium/chromium/src/+/main:chrome/common/extensions/api/debugger.json)（`DetachReason` 只列 `target_closed`/`canceled_by_user`；`DebuggerSession` 有 `sessionId`）
- [Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/tot/) · [Page domain](https://chromedevtools.github.io/devtools-protocol/tot/Page/)（`setDownloadBehavior`、`captureScreenshot`） · [DOM domain](https://chromedevtools.github.io/devtools-protocol/tot/DOM/)（`setFileInputFiles`） · [browser_protocol.json](https://raw.githubusercontent.com/ChromeDevTools/devtools-protocol/master/json/browser_protocol.json)（本文用到的参数原文）

**开源项目**

- [BrowserMCP/mcp](https://github.com/BrowserMCP/mcp)（Apache-2.0）— [protocol src](https://github.com/BrowserMCP/mcp/blob/main/packages/protocol/src/index.ts) · [relay server](https://github.com/BrowserMCP/mcp/blob/main/packages/mcp/src/relay/server.ts) · [extension manifest](https://github.com/BrowserMCP/mcp/blob/main/apps/extension/wxt.config.ts) · [cdp-policy](https://github.com/BrowserMCP/mcp/blob/main/packages/extension-core/src/background/cdp-policy.ts) · [exposure](https://github.com/BrowserMCP/mcp/blob/main/packages/extension-core/src/background/exposure.ts) · [debugger adapter](https://github.com/BrowserMCP/mcp/blob/main/packages/extension-core/src/background/debugger.ts)
- [Playwright](https://github.com/microsoft/playwright)（Apache-2.0）— [Extension README](https://github.com/microsoft/playwright/tree/main/packages/extension#readme) · [manifest 0.7.0](https://github.com/microsoft/playwright/blob/main/packages/extension/manifest.json) · [crExtensionTransport.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/server/chromium/crExtensionTransport.ts)
- [chrome-remote-interface](https://github.com/cyrus-and/chrome-remote-interface)（MIT，0.34.0）· [puppeteer](https://github.com/puppeteer/puppeteer)（Apache-2.0，puppeteer-core 26.3.0）· [devtools-protocol](https://github.com/ChromeDevTools/devtools-protocol)（BSD-3-Clause）· [ws](https://github.com/websockets/ws)（MIT，8.23.4）
- [chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp)（BSD-3-Clause，1.17.0）· [Chrome extensions samples · debugger](https://github.com/GoogleChrome/chrome-extensions-samples/tree/main/api-samples/debugger)（Apache-2.0）
- [hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome)（MIT；README Roadmap 的 `- [ ] Authentication`；最后 push 2026-01-06）· [ARCHITECTURE.md](https://github.com/hangwin/mcp-chrome/blob/master/docs/ARCHITECTURE.md)

**本仓库的相邻研究**

- [codex-chrome.md](codex-chrome.md)：Codex `@Chrome` 的官方能力与安全模型（站点授权、完整 CDP 开关）
- [chrome-oss-landscape.md](chrome-oss-landscape.md)：候选项目的许可证/活跃度/能力对比
- [dsh-browser-use-plan.md](dsh-browser-use-plan.md)：DSH 的 browser-use 扩展点与总体路线

> 备注：引用中的英文提示词均抄自 Chrome 官方文档/权限清单；`browser.*` 是 Chrome 148 起文档使用的标准化命名，扩展里用 `chrome.*` 等价。
