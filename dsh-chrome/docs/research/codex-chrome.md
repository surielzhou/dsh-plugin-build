# OpenAI Codex / ChatGPT 的 “@chrome” 能力调研笔记

- 调研日期：2026-12-24（只读网络调研；以下链接均为一手来源，归档页面为官方页面的 Wayback 快照）
- 名称沿革：2026-05-07 以 **Codex for Chrome / Codex Chrome extension** 上线（[官方 changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-05-07)）；2026-08-25 起官方文档改称 **ChatGPT browser extension**（浏览器扩展），Chrome Web Store 条目现名 **ChatGPT**（商店 URL 仍保留 `/detail/codex/...` 路径）（[changelog 2026-08-25](https://learn.chatgpt.com/docs/changelog#codex-2026-08-25-browser)、[Chrome Web Store](https://chromewebstore.google.com/detail/codex/hehggadaopoacecdllhhajmbjkdcmajg)）。**@chrome（官方写作 `@Chrome`）就是对话 `@` 提及菜单里选择这个扩展驱动能力的入口**，不是新的浏览器，也不是 MCP 服务器。

## TL;DR

- **是什么**：一个配合 ChatGPT/Codex 桌面应用（及 ChatGPT web）使用的 Chrome/Chromium 浏览器扩展。它让 ChatGPT/Codex 在**用户本机真实 Chrome 的登录态、profile、已开标签页**里读写页面、跨标签工作、点击/输入/填表，且默认不抢用户的前台浏览。（[官方文档 chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[官方培训页](https://learn.chatgpt.com/training/walkthroughs/using-your-computer-and-browser)）
- **何时何地**：2026-05-07 发布，官方视频标题明确为 **macOS and Windows**（[OpenAI 官方视频](https://www.youtube.com/watch?v=b6Mxcv1pyBU)、[changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-05-07)）；6 月 16 日起推向 EEA/UK/瑞士（[changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-06-16-app)）；8 月 25 日扩到 Edge、Brave、Opera、Vivaldi（[changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-08-25-browser)）；当前官方帮助页称**也可在 ChatGPT web 上用，不必装桌面 app**（[Help Center](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app)）；Linux 桌面 app 文档的 “Next steps” 也引导设置 Chrome extension（[Linux app docs](https://learn.chatgpt.com/docs/linux/linux-app.md)）。
- **怎么触发**：先装好扩展、在 app 里安装/启用 **Chrome 插件**；然后在有电脑访问权限的新 ChatGPT/Codex 对话里从 `@` 菜单选 **Chrome**（或直接输入 `@Chrome`）。官方说需要登录态站点时模型也可能主动建议/切换到 Chrome。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
- **能做什么**：读当前/其他标签页与内部后台页面、跨多个标签页（含后台标签页）并行取数、新开标签页、用页面控件/填表/点击/输入、使用已有登录态与已装扩展、下载/上传（需授权）、可选完整 CDP 开发者模式（看网络/控制台/DOM/样式/JS 性能）。（[培训页](https://learn.chatgpt.com/training/walkthroughs/using-your-computer-and-browser)、[changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-05-07)、[browser docs](https://learn.chatgpt.com/docs/browser)）
- **安全**：默认对每个新网站（按 host）弹确认；支持 Allow once / Allow for this site / Allow for all sites / Decline 和共享的 allow/block list；浏览器历史每次单独请求且没有 always-allow；完整 CDP 是独立开关并逐次批准；企业管理员可集中关闭或限制。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[Enterprise 帮助页](https://help.openai.com/en/articles/20001510-manage-browser-and-computer-use-in-your-enterprise-workspace)）
- **要装什么**：① 桌面 app 内的 **Chrome 插件**（入口旧文档为 **Plugins → Chrome**，现行文档为 **Settings > Computer Use**）；② Chrome Web Store 的 **ChatGPT** 扩展（ID `hehggadaopoacecdllhhajmbjkdcmajg`）。装完在 Chrome 里点扩展图标应显示 **Connected**。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)、[Web Store](https://chromewebstore.google.com/detail/codex/hehggadaopoacecdllhhajmbjkdcmajg)）
- **状态**：官方文档/帮助页**没有**给该功能的成熟度打 Beta/Experimental/Research preview 标签（对照[Feature Maturity 定义](https://learn.chatgpt.com/docs/feature-maturity)）；它已作为正式功能发布并已扩展到更多浏览器，但“可用性取决于 rollout、套餐和工作区设置”，未见官方使用 “GA” 一词（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）。
- **未公开**：内部工具协议/实现架构、页面理解到底靠 DOM/无障碍树/截图中的哪一种、Chrome 最低版本、是否用 `--remote-debugging-port`。公开线索显示扩展声明了 “Access the page debugger”“Communicate with cooperating native applications” 权限，排障文本提到 “missing native host”，据此**推断**是 chrome.debugger + native messaging 的本地桥，但官方未明说。

---

## 官方事实

### 1. @chrome 到底是什么

- 官方描述：“Use the ChatGPT browser extension to work in Google Chrome, Microsoft Edge, Brave, Opera, or Vivaldi from the ChatGPT desktop app. ChatGPT can read or act on sites where you're already signed in, such as LinkedIn, Salesforce, Gmail, or internal tools.”（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- 发布时官方 changelog：“With the new extension for Chrome, Codex is even better at working with apps and websites in your browser. It works in parallel across tabs in the background without taking over your browser, and you stay in control of which websites Codex can use.”（[changelog 2026-05-07](https://learn.chatgpt.com/docs/changelog#codex-2026-05-07)）
- 官方培训页对 `@Chrome` 的定位：“Let ChatGPT work in your regular Chrome browser, including sites where you're already signed in. It can start a new tab, read an internal dashboard, use page controls, or fill out a form.”同一页还有：“ChatGPT can read what's on screen, click, and type in apps and websites you allow it to use.”（[培训页](https://learn.chatgpt.com/training/walkthroughs/using-your-computer-and-browser)）
- 它和另外两条浏览器路径的分工（官方在同一段里并列说明）：
  - **`@Browser`**：ChatGPT 桌面应用**内置浏览器**（自带独立 profile，不自动共享你的 Chrome 标签/会话；用于 localhost、公开页面、不要求登录的预览）。（[browser docs](https://learn.chatgpt.com/docs/browser)、[Help Center](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app)）
  - **`@Computer` / `@AppName`**：原生 Computer Use（macOS 需要 Screen Recording + Accessibility 权限；直接看屏幕、点、打，受另一套 app 审批与策略约束）。（[培训页](https://learn.chatgpt.com/training/walkthroughs/using-your-computer-and-browser)、[computer-use docs](https://learn.chatgpt.com/docs/computer-use)）
  - **`@Chrome`**：真实 Chrome/Chromium **扩展**路径，价值在于已有登录态、已有 profile、已开标签页和 Chrome 扩展；官方建议“需要现有 Chrome profile、登录态、已开标签页或 Chrome 扩展时用扩展”。（[Help Center](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app)）
  - 官方文档还说 ChatGPT/Codex 会按任务自动在插件、Chrome（需登录态时）和内置浏览器（localhost）之间切换。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）

### 2. 可用客户端、平台、地区与状态

| 维度 | 官方口径 |
| --- | --- |
| 首发时间 | 2026-05-07（Codex “Codex for Chrome” changelog 条目）。（[changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-05-07)） |
| 首发平台 | 官方 YouTube 标题：“Codex can now use Chrome directly on macOS and Windows.”（OpenAI 官方频道）。（[YouTube](https://www.youtube.com/watch?v=b6Mxcv1pyBU)） |
| 地区 | 2026-06-16 起 EEA、UK、瑞士开始 rollout（官方措辞为“also began rolling out”）；此前未在这些地区提供。（[changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-06-16-app)） |
| 浏览器 | 2026-08-25 起：Chrome、Microsoft Edge、Brave、Opera、Vivaldi 五者都支持标签提及与浏览器控制；**Opera 不支持 side chat**（需从桌面 app 发起任务）。Chrome/Edge/Brave/Vivaldi 有 side chat。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-08-25-browser)） |
| 客户端 | 官方主入口是 ChatGPT desktop app（含 Codex 模式）；现行帮助页说扩展**也可配合 ChatGPT on the web 使用，无需安装桌面 app**（在 web 上 `@Chrome` 或从 `+` 菜单选标签页）。（[Help Center](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app)）桌面 app 的 Plugins 安装说明见 [官方培训页](https://learn.chatgpt.com/training/walkthroughs/using-your-computer-and-browser)。文档没有单独承诺 Codex CLI / IDE 扩展的内置支持（见下文“未公开/社区反馈”）。 |
| Linux | Linux 桌面 app 文档“Next steps”列出 “Set up the Chrome extension for browser integration”。（[Linux app docs](https://learn.chatgpt.com/docs/linux/linux-app.md)）可理解为当前 Linux 桌面 app 也指向该扩展，但 5 月首发口径只点名 macOS/Windows。 |
| 移动端 | 通过 Remote/connected host 使用：官方说在 always-on computer 或远端 host 上做浏览器任务，需要在该 host 上启用 Computer Use 并安装 Chrome extension；手机端发指令、审批。（[remote connections docs](https://learn.chatgpt.com/docs/remote-connections)） |
| 成熟度/状态 | 文档未标 Beta/Experimental；没有使用 “GA” 字样。官方反复注明 “availability can depend on rollout and your workspace settings”。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[Feature Maturity](https://learn.chatgpt.com/docs/feature-maturity)） |
| 版本/规模 | Chrome Web Store：OpenAI 发布，版本 1.26.1217.11231，更新于 2026-12-19，12M 用户，3.7 分（1.4K 评分）。（[Web Store](https://chromewebstore.google.com/detail/codex/hehggadaopoacecdllhhajmbjkdcmajg)） |

### 3. 触发方式（`@Chrome` 提及，以及其它入口）

- **主触发**：`@` 提及。现行文档：“start a new ChatGPT or Codex chat with access to your computer. Select Chrome, Edge, Brave Browser, Opera, or Vivaldi from the `@`-mention menu”。原始文档给了完整示例：`@Chrome open Salesforce and update the account from these call notes.`（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
- **是否出现在 @ 菜单由开关控制**：浏览器在 **Settings > Computer Use** 里的 toggle 决定它是否出现在 `@` 菜单；显示 **Manage** 才算配置完成。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **模型自动选择**：官方说 Codex 可以按任务需要在插件 / Chrome（需要登录态）/ 内置浏览器（localhost）之间切换；需要登录态站点时 Codex 可建议用 Chrome。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
- **Web 端**：`@Chrome`，或从 `+` 菜单选一个标签页。（[Help Center](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app)）
- **扩展自带入口（同一个 ChatGPT 扩展）**：在 Chrome/Edge/Brave/Vivaldi 工具栏点 ChatGPT 图标（macOS 可用 `Cmd+Shift+Space`）打开 **side chat**；直接引用已开标签页、把选中文字带进聊天、右键 “Ask ChatGPT”、提问 YouTube 视频（有字幕时用带时间戳的转录）。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[changelog 2026-07-30](https://learn.chatgpt.com/docs/changelog#codex-2026-07-30-app)）

### 4. 能做什么（能力清单）

- **读页面/标签页上下文**：读取用户已登录的站点（LinkedIn、Salesforce、Gmail、内部工具等）；提及其它已打开的标签页；官方 changelog 例子：“Compare the open product pages, collect the plan limits in a table, cite each source tab…”（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[changelog 2026-05-07](https://learn.chatgpt.com/docs/changelog#codex-2026-05-07)）
- **跨多标签、后台并行**：“can work in parallel across tabs in the background without taking over your browser”；官方 X 帖称能 “test web apps, gather context across tabs, use web DevTools efficiently in parallel, and keep results organized without taking over your browser”。（[changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-05-07)、[OpenAI Developers on X, 2026-05-07](https://x.com/OpenAIDevs/status/2052481136971125158)）
- **新开标签页与标签组隔离**：培训页说可以 “start a new tab”；原始文档说 “Chrome browser tasks run in Chrome tab groups so the work for a thread stays grouped together”（每个 thread 的工作在独立 Chrome 标签组里）。（[培训页](https://learn.chatgpt.com/training/walkthroughs/using-your-computer-and-browser)、[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
- **真实交互**：读内部 dashboard、使用页面控件、填表、点击、输入；Web Store 描述：“ChatGPT can pull in context and take action in your tabs with the full capabilities of ChatGPT…”。（[培训页](https://learn.chatgpt.com/training/walkthroughs/using-your-computer-and-browser)、[Web Store](https://chromewebstore.google.com/detail/codex/hehggadaopoacecdllhhajmbjkdcmajg)）
- **使用登录态/profile/已有扩展**：直接复用已登录会话、Chrome profile 和扩展；官方明确把它与内置浏览器的“独立 profile”区分开。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[Help Center](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app)）
- **下载/上传**：Web Store 说 “ChatGPT will always ask for your permission when referencing your browser history and downloading/uploading files”；若任务需要从本机上传文件，要在 Chrome 扩展详情里打开 **Allow access to file URLs**。（[Web Store](https://chromewebstore.google.com/detail/codex/hehggadaopoacecdllhhajmbjkdcmajg)、[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **页面资产/上下文增强**：Chrome 路径可以更快地下载并提取页面图片资产；对 Google Docs/Sheets/Slides 标签页做了专门的 “context capture” 改进。（[changelog 2026-05-21](https://learn.chatgpt.com/docs/changelog#codex-2026-05-21)、[changelog 2026-05-28](https://learn.chatgpt.com/docs/changelog#codex-2026-05-28-app)）
- **浏览器历史**：可按请求访问历史（每次单独问、无 always-allow），host 级权限不共享给其他浏览器。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **开发者模式（可选）**：Developer mode 同时支持 Chrome 与内置浏览器；在 **Settings > Browser > Developer mode** 打开 **Enable full CDP access** 后，ChatGPT/Codex 可获得受控的 Chrome DevTools Protocol 能力：JavaScript profile、console、网络流量、DOM 与样式、运行时错误、性能 trace 等。使用完整 CDP 前会**单独请求明确批准**；组织管理员可通过 `browser_use_full_cdp_access = false` 全局禁用。（[browser docs](https://learn.chatgpt.com/docs/browser)、[changelog 2026-06-11](https://learn.chatgpt.com/docs/changelog#codex-2026-06-11-app)、[Help Center](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan)）
- **Side chat 额外能力**（同一个扩展）：标签页上下文、选中文本、右键 Ask ChatGPT、YouTube 字幕问答；ChatGPT 记录可在 app 和 side chat 间延续。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）

### 5. 安装与前置条件

**官方原始安装流程（2026-05 版文档）**
1. 打开 Codex app → **Plugins** → 添加 **Chrome** 插件。
2. 跟随设置流程：安装 **Codex Chrome extension** 并批准 Chrome 的权限提示。
3. 打开 Chrome，确认扩展显示 **Connected**。
4. 新开一个 Codex thread；可以直接 `@Chrome …`。（[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）

**现行文档（2026-12）的入口：Settings > Computer Use**
1. 安装对应浏览器，打开 ChatGPT 桌面 app 的 **Settings > Computer Use**（没显示就在 **More browsers** 里找）。
2. 选择浏览器，按提示安装所需插件；点浏览器旁的 **Install** 打开扩展商店页，安装 **ChatGPT extension** 并批准权限。
3. 回到 Computer Use，确认浏览器显示 **Manage**。
4. 在有电脑访问权限的新 ChatGPT/Codex 对话里用 `@` 提及选择浏览器；**必须使用安装并启用该扩展的那个 Chrome profile**。
5. 浏览器在 Computer Use 里的开关决定它是否出现在 `@` 菜单；**Manage** 里改网站权限。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- 官方培训页仍写 “ChatGPT → Plugins → 安装 Chrome”，说明 UI 入口曾/仍有两套叫法（Plugins 与 Settings > Computer Use）。（[培训页](https://learn.chatgpt.com/training/walkthroughs/using-your-computer-and-browser)）
- 扩展商店：[Chrome Web Store — ChatGPT（ID `hehggadaopoacecdllhhajmbjkdcmajg`）](https://chromewebstore.google.com/detail/codex/hehggadaopoacecdllhhajmbjkdcmajg)。官方原文档与 changelog 的下线链接都指向这个 ID。（[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
- 桌面 app 安装在 macOS/Windows；扩展安装在该电脑上的 Chrome/Chromium 浏览器里。（[YouTube](https://www.youtube.com/watch?v=b6Mxcv1pyBU)、[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）

### 6. Chrome 版本、是否在运行、是否依赖调试端口

- **Chrome 必须已安装**（扩展装在它里面）。
- **是否必须先运行 Chrome**：不必。原始文档写明：“If Chrome isn't already open, Codex can open it.”（[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
- **特定 Chrome 版本要求**：官方未公开最低版本（在现文档、帮助页、归档文档中均未找到版本号要求）。
- **是否依赖 Chrome 调试端口**：官方文档**从未要求**用户用 `--remote-debugging-port` 启动 Chrome，也没有端口配置项。公开事实是：
  - Chrome 安装时的权限提示可能包含 “Access the page debugger”“Read and change all your data on all websites”“Read and change your browsing history…”“Manage your downloads”“Communicate with cooperating native applications”“View and manage your tab groups”等。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
  - 排障文本在扩展断开时会提示 “missing native host”，并建议删除/重加 Chrome 插件或重装扩展。（[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
  - **推断（非官方明示）**：这更像是 **Chrome 扩展（chrome.debugger 权限）+ 本机 native messaging host** 的本地桥接；完整 CDP 能力另由 “Enable full CDP access” 开关与逐站审批控制，不需要用户自己开远程调试端口。官方没有公开协议、端口或进程名，不能把该推断当事实。

---

## 用户使用流程（综合官方文档）

1. **升级 app**：先更新 ChatGPT 桌面 app（官方排障第一条；多个副本要都更新或删掉旧副本）。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
2. **配置 Chrome**：Settings > Computer Use（或 Plugins → Chrome）→ Install → Chrome Web Store 安装 **ChatGPT** 扩展 → 批准 Chrome 权限 → 回到设置确认显示 **Manage**；在 Chrome 里点扩展图标确认 **Connected**。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
3. **发起任务**：在有电脑访问权限的新 ChatGPT/Codex 对话里 `@Chrome …`（或从 `@` 菜单选 Chrome）；用有扩展的 profile。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
4. **审批网站**：首次访问某 host 会询问，选 Allow once / Allow for this site / Allow for all sites / Decline；可在 Manage 里维护 allow/block list。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
5. **按需升级权限**：要历史→单独请求；要上传本机文件→扩展详情开 Allow access to file URLs；要深调试→Settings > Browser 开 Enable full CDP access，并在使用前逐站批准。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[browser docs](https://learn.chatgpt.com/docs/browser)）
6. **看结果/接管**：任务在 Chrome 标签组里进行，可与用户正常浏览并行；需要时可 stop 任务。（[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)、[changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-05-07)）
7. **排障**：确认站点不在 blocklist → 更新 app → 重启浏览器 → 确认浏览器显示 Manage、profile 对、扩展 Connected → 新开 chat → 重启 app → 仍不行重装扩展/重加插件 → `/feedback` 带 chat/thread ID。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）

---

## 能力边界与安全

### 权限/确认机制

- **按网站 host 的默认确认**：“By default, ChatGPT asks before it interacts with each new website. ChatGPT bases the prompt on the website host, such as example.com.” 选项：Allow once / Allow for this site / Allow for all sites / Decline。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **Allowlist/blocklist**：Settings > Computer Use → Chrome 的 **Manage**；所有受支持浏览器**共享**同一份网站权限；从 allowlist 删除会重新询问，从 blocklist 删除则可再次询问。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **“Allow for all sites” 被标 Elevated Risk**：选了就不再逐站确认。**Browser history 也被标 Elevated Risk**：“ChatGPT asks when it wants to use browser history. ChatGPT scopes history access to the request, and history doesn't have an always-allow option.”（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **下载/上传**：Web Store 承诺引用历史、下载/上传文件时总会询问（[Web Store](https://chromewebstore.google.com/detail/codex/hehggadaopoacecdllhhajmbjkdcmajg)）；上传本机文件还要额外的 file URL 访问开关（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）。
- **完整 CDP**：默认关闭；开启后使用前仍需明确批准；管理员可用 `browser_use_full_cdp_access = false` 禁用并阻止本地开启。（[browser docs](https://learn.chatgpt.com/docs/browser)）
- **企业管理员策略**：可关掉 in-app browser pane、内置浏览器 Browser Use、**Chrome 扩展 Browser Use**、原生 Computer Use；可限制站点访问、上传/下载、历史、完整 CDP、自动审批（auto-review）、审批时长（一轮/一个 thread）、是否允许保存 Always allow；**用户批准不能覆盖管理员拒绝**。对应特性开关：`features.browser_use`、`features.browser_use_external`（专门针对扩展路径）、`features.browser_use_full_cdp_access`、`features.computer_use`。（[Enterprise 帮助页](https://help.openai.com/en/articles/20001510-manage-browser-and-computer-use-in-your-enterprise-workspace)、[Codex manual](https://learn.chatgpt.com/docs/codex-manual.md)、[Work local security docs](https://learn.chatgpt.com/docs/enterprise/chatgpt-work-local-security)）
- **自动审批**：符合条件时可由 auto-review 自动审核浏览器操作；管理员可关；普通网站批准可配置为持续一轮或整个 thread。（[Enterprise 帮助页](https://help.openai.com/en/articles/20001510-manage-browser-and-computer-use-in-your-enterprise-workspace)）
- **提示注入/不信任页面**：官方多处标注 “Treat page content as untrusted context”；建议先把任务缩小、批准前核对站点与当前登录账号、发现打开错误账号/页面就停止。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[Help Center](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app)）

### 边界/限制（官方明说或直接由官方描述推出）

- **不能越过站点/管理员限制**；被拒绝的 host 无法使用；用户批准不能覆盖管理员拒绝。（[Enterprise 帮助页](https://help.openai.com/en/articles/20001510-manage-browser-and-computer-use-in-your-enterprise-workspace)）
- **只在列出的五个 Chromium 浏览器内可用**（Chrome、Edge、Brave、Opera、Vivaldi）；Opera 无 side chat。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **必须有该 Chrome profile 里已安装并启用的扩展**；多 profile 时要在实际使用的 profile 里装并启用。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **本机文件上传默认不可用**，需要用户手动在 Chrome 里打开扩展的 Allow access to file URLs。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **浏览器历史没有 always-allow**；是否可用受管理员策略和站点策略限制。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **完整 CDP 需显式开启和逐站批准**，且企业可禁用。（[browser docs](https://learn.chatgpt.com/docs/browser)）
- **Memories 跟随 ChatGPT/Codex 的 Memories 设置**：关掉则浏览器控制不使用记忆。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **扩展不会留下单独、完整的浏览操作记录**：“OpenAI doesn't store a separate complete record of your browser actions from the extension. OpenAI stores browser activity only when it becomes part of the ChatGPT context, such as text ChatGPT reads from a page, screenshots, tool calls, summaries, messages, or other content included in the chat.”（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **官方建议的选择边界**：localhost、文件预览、不需登录的公开页面优先内置 `@Browser`；需要真实 profile/登录态/已开标签页/Chrome 扩展时用 `@Chrome`。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
- **内置浏览器的边界不能直接套到扩展上**：例如“内置浏览器不能自动化文件上传”是内置路径的限制；Chrome 扩展路径官方明确给了允许 file URL 后的上传指引。（[browser docs](https://learn.chatgpt.com/docs/browser)、[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- **Windows 前台限制是 Computer Use 的，不是 Chrome 扩展的**：官方说 Windows 上原生 Computer Use 在前台运行、不能在用户继续用同一会话时后台操作；而 Chrome 扩展的官方描述是在后台跨标签并行、不接管浏览器。两者不要混。（[computer-use docs](https://learn.chatgpt.com/docs/computer-use)、[changelog](https://learn.chatgpt.com/docs/changelog#codex-2026-05-07)）

### 数据/隐私

- 扩展权限是“能力上限”，ChatGPT 仍会叠加自己的确认、设置、allowlist/blocklist。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- 数据控制遵循 ChatGPT/Codex 的对话数据设置；官方建议除非必要且你在场审核，不要把密钥/高敏数据放进浏览器任务。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
- 多个客户端/浏览器共享同一份网站权限（支持的五种浏览器）。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）

---

## 未公开之处（不要当事实）

1. **内部架构/工具协议未公开**：官方没有公开 @chrome 暴露给模型的工具列表、消息格式、扩展与 app 的通信协议、native host 的二进制名/安装位置。
2. **页面状态获取方式未公开**：到底以 DOM、无障碍树（accessibility tree）还是截图为上下文主通道，官方没有说明。可确认的只是官方把 “text ChatGPT reads from a page, screenshots, tool calls…” 列为可能进入 ChatGPT 上下文的浏览活动（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)），以及 DevTools 模式下可看 DOM/样式/网络/console（[browser docs](https://learn.chatgpt.com/docs/browser)）。
3. **是否依赖调试端口未公开**：公开文档没有端口/启动参数；推断见上，不要写成官方事实。
4. **Chrome 最低版本未公开**；官方只说升级桌面 app、更新浏览器。
5. **是否用无障碍权限/API 未公开**：macOS 的 Screen Recording + Accessibility 权限要求是针对原生 Computer Use 的（官方文档），不能据此说 Chrome 扩展需要同样的系统权限。
6. **CLI/IDE 的官方支持状态未公开**：官方文档把该能力放在 ChatGPT desktop app / web 的语境；官方仓库中可见用户报告 CLI `@Chrome` 连接不稳定、Windows 桌面 app 中 `@Chrome` 缺失等 issue（见下），但这是社区问题单，不是官方承诺。
7. **具体套餐门槛未逐项列出**：官方只说取决于套餐、rollout、工作区设置；没有一份 “哪些套餐包含 Chrome 扩展” 的官方清单。
8. **是否开源未公开**：未找到 OpenAI 公开的该扩展源码仓库；公开的 [openai/codex](https://github.com/openai/codex) 仓库主要覆盖 CLI 等组件，不等于此扩展的实现。

---

## 社区问题单（官方仓库，但内容为用户报告，非官方口径）

- [#41090 macOS: Chrome extension connected but @Chrome tool is not provisioned to desktop task](https://github.com/openai/codex/issues/41090)
- [#62968 Windows: @Chrome missing despite being enabled; permission prompt labels local Chrome as cloud browser](https://github.com/openai/codex/issues/62968)
- [#45990 Windows Work @Chrome fails to load browser request policy while @Browser works](https://github.com/openai/codex/issues/45990)
- [#31980 Terminal npm Codex cannot reach connected Chrome extension; app-bundled binary works](https://github.com/openai/codex/issues/31980)
- [#22164 Codex CLI supports Chrome plugin](https://github.com/openai/codex/issues/22164)
- [#21791 Chrome plugin mention is selectable but chrome@openai-bundled is not exposed in active tools](https://github.com/openai/codex/issues/21791)

这些只用于提示“跨 surface / rollout 的一致性差、连接状态可能是假连接”，不应当作官方功能描述。

---

## 对 DSH 的启示（建议/推断，不是 OpenAI 事实）

1. **三条路径分层，不合成一个“浏览器工具”**：① 内置浏览器（独立 profile，适合 localhost/公开页/预览）；② 用户真实浏览器扩展（共享登录态/profile/标签页；本案例的 `@Chrome`）；③ 原生 Computer Use（兜底操作没有 API/扩展的界面）。DSH 可在 `@` 提及菜单里把它们做成三个可切换的工具档，并给出“何时用哪个”的提示（官方做法就是先让用户/模型选对路径，再做站点评审批）。（对照 [chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)、[browser docs](https://learn.chatgpt.com/docs/browser)）
2. **接入用“扩展 + 本机桥”，别要求用户开调试端口**：用 Chrome MV3 扩展 + native messaging/本地 IPC 与 DSH 通信；正常操作走扩展 API，高风险深调试（完整 CDP）做成独立开关 + 逐次审批 + 管理员可强制关闭。这比让用户自己用 `--remote-debugging-port` 安全、可管控。（推断，参考 [browser docs](https://learn.chatgpt.com/docs/browser) 的 CDP 开关设计与扩展权限清单）
3. **按 origin 的最小权限审批是核心 UX**：默认每个新 host 弹窗；Allow once / Allow for this site / Allow for all sites / Decline；共享 allow/block list；“Allow for all sites”和“history”明确标 Elevated Risk；history 每次问、无 always-allow；管理员策略优先于用户审批。这些机制值得直接借鉴。（[chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
4. **会话隔离**：给每个 thread 的标签页建独立 Chrome tab group，agent 在后台跑、用户可继续用浏览器；明确“必须在装扩展的那个 profile 里”。（[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)）
5. **对敏感动作的确认**：官方对内置浏览器写明提交信息、购买、改权限、删数据等需确认（[browser docs](https://learn.chatgpt.com/docs/browser)）；DSH 对真实登录浏览器路径可更严：表单提交、支付、删除、对外发送、上传/下载、权限变更均默认确认，并显示目标 origin。
6. **可观测与隐私**：不保存完整浏览器操作日志，只把进入模型上下文的页面文本/截图/tool call 记为会话数据；提供 Settings 清数据、浏览器历史管理与审计。DSH 若提供审计日志，应明确与“完整行为录制”的边界。（对照 [chrome-extension](https://learn.chatgpt.com/docs/chrome-extension)）
7. **工具面建议（推断）**：`browser.tabs.list / read / screenshot / navigate / click / type / select / upload` + `browser.history.search`（单独高危权限）；所有调用携带 thread/tabGroup、origin 与审批凭证；页面内容一律按不可信上下文处理，工具返回中区分“页面文本”与“系统指令”。（借鉴官方 “Treat page content as untrusted context” 与分路径权限模型）
8. **可靠性产品化**：扩展要能被用户一眼看到连接状态（Connected）、错误可诊断（missing native host、profile 不对、插件被关），并提供“重装插件/重启/新开 thread”等排障路径；官方 issue 显示 surface 之间容易不一致，DSH 应把“能力探测/降级提示”做成显式状态。（[归档版原始文档](https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension)、[issue #41090](https://github.com/openai/codex/issues/41090)）

---

## 参考链接

1. Codex for Chrome 发布条目（2026-05-07）：<https://learn.chatgpt.com/docs/changelog#codex-2026-05-07>
2. 浏览器扩展官方文档（现行，原 developers.openai.com/codex/app/chrome-extension 308 跳转至此）：<https://learn.chatgpt.com/docs/chrome-extension>
3. 同一页的 2026-05-20 Wayback 快照（含 Plugins 安装、@Chrome 示例、tab group、native host）：<https://web.archive.org/web/20260520234731/https://developers.openai.com/codex/app/chrome-extension>
4. 内置浏览器与 Developer mode 官方文档：<https://learn.chatgpt.com/docs/browser>
5. Codex Manual（含 requirements 策略字段）：<https://learn.chatgpt.com/docs/codex-manual.md>
6. Help Center《Using the built-in browser in the ChatGPT desktop app》：<https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app>
7. Help Center《Manage browser and computer use in your Enterprise workspace》：<https://help.openai.com/en/articles/20001510-manage-browser-and-computer-use-in-your-enterprise-workspace>
8. 官方培训页《Using your computer and browser》：<https://learn.chatgpt.com/training/walkthroughs/using-your-computer-and-browser>
9. OpenAI 官方视频《Codex can now use Chrome directly on macOS and Windows.》：<https://www.youtube.com/watch?v=b6Mxcv1pyBU>
10. OpenAI Developers on X（2026-05-07）：<https://x.com/OpenAIDevs/status/2052481136971125158>
11. Chrome Web Store — ChatGPT 扩展：<https://chromewebstore.google.com/detail/codex/hehggadaopoacecdllhhajmbjkdcmajg>
12. Changelog 后续条目：<https://learn.chatgpt.com/docs/changelog#codex-2026-05-21>、<https://learn.chatgpt.com/docs/changelog#codex-2026-05-28-app>、<https://learn.chatgpt.com/docs/changelog#codex-2026-06-11-app>、<https://learn.chatgpt.com/docs/changelog#codex-2026-06-16-app>、<https://learn.chatgpt.com/docs/changelog#codex-2026-07-30-app>、<https://learn.chatgpt.com/docs/changelog#codex-2026-08-25-browser>
13. Feature Maturity：<https://learn.chatgpt.com/docs/feature-maturity>
14. Linux 桌面 app 文档（Next steps 提 Chrome extension）：<https://learn.chatgpt.com/docs/linux/linux-app.md>
15. Remote connections 文档（host 上装 Chrome extension）：<https://learn.chatgpt.com/docs/remote-connections>
16. Work local security（browser sessions 表格，三类路径的权限边界）：<https://learn.chatgpt.com/docs/enterprise/chatgpt-work-local-security>
17. Help Center《Using Codex with your ChatGPT plan》（Developer mode for Browser use 段落）：<https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan>
18. OpenAI 官方仓库 openai/codex（含社区 issue）：<https://github.com/openai/codex>

---

## 本机补证（2026-12-25）

本机已安装的 Codex Chrome 插件（26.1218.51550）提供了公开文档没有明说的内部线索：Chrome native messaging host manifest `com.openai.codexextension.json`（`type: stdio`、`allowed_origins` 固定两个扩展 ID）存在；native host 进程由 Chrome 启动并经 `/tmp/codex-browser-use/<uuid>.sock` 的 Unix domain socket 与 app 通信；未见 TCP/WebSocket 或 6 位配对码。详见 [codex-chrome-local-evidence.md](./codex-chrome-local-evidence.md)。此前“chrome.debugger + native messaging”的推断现在有了本机证据。
