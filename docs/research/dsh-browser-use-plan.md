# 在 DSH 里做 Codex `@Chrome` 类似能力：调研结论与实施路线

> 调研日期：2026-12-24（Asia/Shanghai）。仅调研，没有安装/启用任何插件或修改 DSH profile。
>
> 配套原始笔记：
> - [codex-chrome.md](./codex-chrome.md)：OpenAI `@chrome` / ChatGPT 浏览器扩展的一手资料梳理
> - [chrome-oss-landscape.md](./chrome-oss-landscape.md)：开源项目、组件分层与安全对比（含 2026-12-24 的版本/星标快照）

## TL;DR

1. **Codex 的 `@Chrome` 是“真实 Chrome + 浏览器扩展 + 本机桥”的路径**：直接复用用户日常 Chrome 的登录态、profile、已开标签和扩展；能后台并行跨标签读/操作、开新标签、点击/输入/填表；默认按站点（host）逐次授权，历史逐次问，完整 CDP 单独开关。它和内置 `@Browser`（独立 profile）、`@Computer`（原生屏幕操作）是三套不同路径。
2. **DSH 0.3.0-rc.5 已经有 browser-use 扩展点和三个官方实验性 provider，而且 npm 上有与当前版本完全一致的 `0.3.0-rc.5` 包**：
   - `@deepseek-ai/dsh-browser-use`（注册服务）
   - `@deepseek-ai/dsh-experimental-browser-use-chrome-devtools-mcp`
   - `@deepseek-ai/dsh-experimental-browser-use-playwright-mcp`
   - `@deepseek-ai/dsh-experimental-browser-use-stagehand-native`
   - **但这三者在当前 profile 没有挂载**（本机 `cordis_inspect` 的 `Config.listConfigs` 没有 browser-use 行；安装包目录里也没有这些包）。需要另做一个小 bundle / profile 组合显式启用。
3. **实验性 provider 开箱只支持两种浏览器来源**：自己 `launch` 一个隔离 Chromium，或 `attach` 到已有 CDP 调试端点（`endpoint`，HTTP/WS）。**当前 rc.5 的实现没有透传上游的 `--extension`（Playwright Extension）或 `--autoConnect`（Chrome 144+ 原生授权）开关**，而这两种才是能接管“日常 Chrome 默认 profile、已开标签、现有登录态”的现代路径。
4. **开源侧已经有成熟的控制组件，但还没有一个项目把“控制 + 逐站点/逐动作授权”打包成开箱即用、完全等价于 `@Chrome` 的 MCP server**：
   - 最接近体验：**Playwright MCP + Playwright Extension**（用户选标签组、tab 归属隔离、复用 profile 登录态）
   - 最快验证：**Chrome DevTools MCP `--autoConnect`**（Chrome ≥144，无扩展，Chrome 弹窗 Allow，但能访问默认 profile 全部窗口）
   - **本机 Chrome 是 159.0.8154.113，版本满足 `--autoConnect` 的门槛**。
5. **建议路线**：不要自研浏览器引擎，也不建议以 mcp-chrome 为底座。先用 DSH 自带的 `browser-use` + Chrome DevTools MCP provider 在 launch 模式跑通闭环；再按需写一个“薄 provider / MCP 适配”把上游 `--autoConnect` 或 Playwright Extension 透传进来；最后在 DSH 的非模型层补站点授权、敏感动作确认、审计 —— 这是相对开源组件最值得做的增量价值。

## 1. Codex `@chrome` 的基线

详见 [codex-chrome.md](./codex-chrome.md)。做类比时对齐这几条就够：

| 维度 | Codex `@Chrome` 的官方口径 |
|---|---|
| 本质 | ChatGPT/Codex + Chrome 扩展（Chrome Web Store：ChatGPT，ID `hehggadaopoacecdllhhajmbjkdcmajg`） |
| 入口 | prompt 里 `@Chrome` 提及（或用 `@` 菜单选 Chrome）；当前官方设置入口在 Settings > Computer Use |
| 浏览器 | Chrome、Edge、Brave、Opera、Vivaldi；真实用户 profile；不需要用户自己开 `--remote-debugging-port`（官方文档未要求） |
| 能力 | 读已登录站点、已开/后台标签页、跨标签取数、开新标签/tab group、点击/输入/填表/使用控件、下载/上传（需授权）、可选完整 CDP 开发者模式 |
| 安全 | 默认按 host 询问（Allow once / Allow for this site / Allow for all sites / Decline），共享 allow/blocklist；history 每次问、无 always-allow；完整 CDP 独立开关 + 逐次批准；管理员策略优先 |
| 未公开 | 内部协议、工具列表、页面理解手段（DOM/a11y/截图）、是否用 `chrome.debugger`/native messaging（权限提示与 “missing native host” 推断如此，但非官方明示） |

**对 DSH 的含义**：核心不是“再做一个 headless 浏览器”，而是**访问日常 Chrome 的登录态 + 已有标签页**，并且**把权限治理做好**。

## 2. DSH 当前已经有什么（本机 0.3.0-rc.5 已核对）

来源：本机 DSH 的 `docs/subsystems/browser-use.zh.md`、`docs/capability-seams.md`、`docs/config-catalog.md`、`docs/tool-catalog.md`，以及 npm registry。

### 2.1 browser-use 扩展点

- Host 服务 `ctx.browserUse` 只有一个注册位：`register(name)`，一个进程同时只能挂一个 provider。
- 上游文档：[docs/subsystems/browser-use.zh.md](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/browser-use.zh.md)
- **按 Session 隔离**：浏览器归创建/恢复它的确切 live Agent/Session 所有；跨轮次保留状态；Session 结束就关闭自己 launch 的浏览器；Session 日志不会恢复 Cookie/页面。
- **必须在 Session 创建/恢复之前挂好**：provider 在每个 `agent/created` 时初始化 MCP 连接并发现工具；加载 provider 不会接管已经活跃的 Session。attach 模式是独占的：被占用的连接本次激活就不使用浏览器，也不会后续重试。
- 所以任何切换 provider/配置的改动，都得**开新 Session** 验证。

### 2.2 三个实验性 provider（npm 上有 0.3.0-rc.5）

| 包（@deepseek-ai/dsh-experimental-browser-use-…） | 上游依赖（rc.5 固定版本） | 模型可见工具 |
|---|---|---|
| `…-chrome-devtools-mcp` | `chrome-devtools-mcp@1.9.0` | `mcp__chrome-devtools-mcp__*`（a11y 快照、截图、页面选择、网络/性能/控制台等上游工具集） |
| `…-playwright-mcp` | `@playwright/mcp@0.0.80` | `mcp__playwright-mcp__*`（Playwright 的 a11y 快照与交互工具） |
| `…-stagehand-native` | `@browserbasehq/stagehand@4.4.0` | `stagehand_act / observe / extract / navigate / screenshot / tabs` |

共同配置（前两个，`BrowserMcpConfig`）：
- `mode`: `launch` | `attach`（必填）
- `launch`：`headless`（默认 true）、`executablePath`
- `attach`：`endpoint`（HTTP(S) 调试 URL 或 WS(S) 端点）
- `toolCallTimeoutMs`

Stagehand 不同：`cdpEndpoint` + **独立模型凭据** `model.modelName` / `model.apiKey`；上游文档明确它不支持 DeepSeek 端点或 baseURL 覆盖。对当前使用 DeepSeek 的我们来说，它是额外供应商成本，不建议作为第一选择。

### 2.3 关键缺口（rc.5 源码确认）

`…-playwright-mcp` 的 rc.5 源码拼的参数是：`@playwright/mcp/cli.js --browser chromium`，attach 只加 `--cdp-endpoint <endpoint>`，launch 加 `--isolated`/`--headless`/`--executable-path`。**没有 `--extension` 入口**。

`…-chrome-devtools-mcp` 拼的是：`chrome-devtools-mcp --no-usage-statistics`，attach 用 `--ws-endpoint` / `--browser-url`，launch 用 `--isolated` / `--headless=…` / `--executable-path`。**没有 `--autoConnect` 入口**（虽然这个版本的 chrome-devtools-mcp 里有 autoConnect 相关代码）。

而 Chrome 136 起，默认数据目录不允许用 `--remote-debugging-port`/`--remote-debugging-pipe` 启动调试（会要求非默认 `--user-data-dir`）。所以按 rc.5 provider 的 attach 路径，如果要接日常默认 profile 的 Chrome，要么：
- 额外做一层自定义 provider / MCP 适配，把 `--autoConnect` 或 `--extension` 传进去；要么
- 用非默认 data dir 的 Chrome 另行登录（不是日常 profile 的登录态）。

**结论：DSH 离 Codex `@chrome` 还差一层“把现代 Chrome 接入方式透传进来”的薄适配，以及一层审批策略；不缺浏览器引擎。**

### 2.4 本机的实际环境（只读检查）

- DSH `0.3.0-rc.5`（desktop profile）
- Google Chrome `159.0.8154.113` 已安装且正在运行（满足 Chrome DevTools MCP `--autoConnect` 的 Chrome ≥144 要求）
- 当前 profile 未挂载任何 browser-use 行；上述三个 provider 包不在本机安装包目录，但 npm 上存在精确匹配的 `0.3.0-rc.5`
- 终端 PATH 里没有独立 `node`/`npx`；DSH provider 用运行时自带的 Node/Electron 执行上游 server，不依赖额外安装 Node

## 3. 开源选项怎么选

完整对比表、许可、星标、版本、审批/安全细节见 [chrome-oss-landscape.md](./chrome-oss-landscape.md)。这里只留结论：

| 方案 | 许可证 / 维护 | 能否接管日常 Chrome | 机制 / 备注 |
|---|---|---|---|
| **Playwright MCP + Playwright Extension** | Apache-2.0；Microsoft，活跃（MCP v0.0.88，2026-12） | ✅ 用户选标签组/若干标签，复用默认 profile 登录态 | 最接近 `@Chrome` 的授权体验；a11y 快照为主；扩展需装，`chrome.debugger` 受限 frame 可能断连；MCP 自身声明“不是安全边界” |
| **Chrome DevTools MCP `--autoConnect`** | BSD-3-Clause；Chrome 官方，活跃（v1.17.0，2026-12） | ✅ Chrome ≥144，先开启 `chrome://inspect/#remote-debugging`，Chrome 弹窗 Allow | 不装扩展；能访问该 profile **全部窗口**（不是按标签组）；a11y 快照 + 网络/性能/控制台工具；有 URL pattern / 关 JS 求值 / 脱敏网络头等配置项 |
| DSH rc.5 自带实验性 provider | MIT；与 DSH 精确同版本 | ❌ 开箱只支持隔离 launch 或 CDP endpoint attach | 无需额外 Node；每 Session 独占/隔离；launch 模式适合低风险、公开页面/本地开发；接真实 Chrome 需补透传 |
| Playwright CLI | Apache-2.0；Microsoft，活跃（v0.1.27） | ✅（用同一个 Playwright Extension） | 不是 MCP；工具 schema 少、有增量快照，token 更友好；需 DSH 侧命令/审批适配 |
| browser-use / Stagehand / Skyvern | MIT / MIT / AGPL-3.0 | 各自能通过 Chrome 远程调试授权接现有 Chrome | 更偏“全自动 agent / SDK / 平台”；控制粒度、审批、合规与部署成本不适合作为 DSH 第一底座 |
| BrowserMCP | Apache-2.0；活跃（npm 2.5.0） | ✅ 登录态；❌ 只开自己的标签页，不接管已有标签 | 配对码 + 本地 daemon 工程实现较完整；可参考其 daemon/配对/loopback 设计 |
| mcp-chrome | MIT；但 2026-01 后无 push，README 仍把 Authentication 列为未完成 | ✅ | **不建议作为底座**：无认证本地服务 + 可注入脚本/读历史/网络响应，风险高 |
| Nanobrowser | Apache-2.0；活跃 | ✅ | 浏览器内 agent，不是可调用工具服务；其“每站 Allow/Ask/Block、敏感动作永远人工”可当权限 UX 蓝本 |
| BrowserOS neo | AGPL-3.0 | ❌ 需换到独立 Chromium fork 并导入 Chrome 数据 | 一站式、省事，但不是“现有 Chrome”；AGPL 需评估 |

**“有没有成熟一站式开源项目？”** 到 2026-12 底：**“接管真实 Chrome”已有成熟组件（Playwright Extension 路线、Chrome DevTools MCP autoConnect 路线）；“像 `@Chrome` 一样按站点/按动作治理”没有开箱即用的一站式开源实现。** 这正好是 DSH 补的那层。

## 4. 建议的 DSH 实现方案

```
模型 / Agent loop（DSH 已有）
   │  工具调用：chrome_snapshot / chrome_click / ...（或 mcp__…）
   ▼
DSH 策略层（自研，放在非模型层，如 tools/pre-execute / tools.guard）
   │  - origin allow/ask/block，按动作分类审批
   │  - 敏感动作人工确认（支付/密码/验证码/上传/删除/对外发送）
   │  - 审计（只记录进入模型上下文的内容与工具参数）
   ▼
browser-use provider（薄，注册在 ctx.browserUse）
   │  per-Session 浏览器归属 + mountSessionMcp
   ▼
上游 MCP server：chrome-devtools-mcp --autoConnect   或   @playwright/mcp --extension
   ▼
用户日常 Chrome / Playwright Extension / 或隔离的 Chromium
```

### 阶段 0：先吃 DSH 自带的实验性 provider（0.5–1 天，能验证闭环）

- 写一个小的本地 bundle（可先只做配置/Host wrapper）显式挂上：
  - `@deepseek-ai/dsh-browser-use`
  - `@deepseek-ai/dsh-experimental-browser-use-chrome-devtools-mcp@0.3.0-rc.5`（或 playwright 版）配 `mode: launch`, `headless: false`
- 用 `plugin_manager install_bundle` 安装，**开新 Session**；确认模型拿到 `mcp__chrome-devtools-mcp__*`（或 `mcp__playwright-mcp__*`）工具，能打开本地页面、`take_snapshot`、点击。
- 这一步证明“DSH + browser-use 扩展点 + 上游 MCP + 页面理解”整条链路在本机可用；也能量出工具 schema 数和 token 成本。
- **不推荐先做 attach**：日常 Chrome 有默认 profile 端口限制；先用隔离 launch 做验证。

### 阶段 1：MVP —— 用 Chrome DevTools MCP 的 `--autoConnect` 接日常 Chrome（最省事）

- 写一个薄 provider（可直接参考 DSH 自带的 chrome-devtools provider 源码，约几十行），让它 spawn `chrome-devtools-mcp` 时加 `--autoConnect`；通过 `ctx.browserUse` + `mountSessionMcp` 挂载。
- 或先用 DSH 通用 MCP 客户端配置挂上游 `chrome-devtools-mcp --autoConnect` 验证（少做嵌入，但失去 per-Session browser-use 所有权与动态工具范围）。
- 使用前提：Chrome ≥144（本机 159 OK），用户打开 `chrome://inspect/#remote-debugging` 启用，连接时在 Chrome 弹窗点 Allow；顶部会出现自动化横幅。
- 建议上游选项：`--allowedUrlPattern` / `--blockedUrlPattern`、`--javascriptEvaluation=false`、`--redactNetworkHeaders`、按 category 裁剪不需要的性能/网络工具（不要盲开 `--slim`，它不含 a11y 快照）。
- 局限要明确告知：它访问默认 profile 的**全部窗口**，不是像 `@Chrome` 那样只选几个标签/标签组；这是“1 天 PoC / 内部试用”的最佳折中。

### 阶段 2：产品化 —— Playwright Extension + 策略代理（最接近 `@Chrome`）

- 用 Playwright 官方的 Playwright Extension（Chrome Web Store 安装；用户选一个标签组/若干标签并批准连接，tab 归属隔离，默认 profile 登录态可用）。
- 驱动可选 `@playwright/mcp --extension`（先通）或 Playwright 库 `chromium.connectOverCDP('extension://…')` / Playwright CLI（后续压 token 与更好审批粒度）。
- DSH 侧写自己的 browser-use provider（重新拼 upstream 参数或用 Playwright 库），**不要设置 `PLAYWRIGHT_MCP_EXTENSION_TOKEN` 默认免批准**。
- 加 DSH 策略层：
  - 默认只读（快照/列表/截图）；首次访问新 origin 弹确认：Allow once / Allow for this site / Allow for all sites / Decline；维护 allow/blocklist。
  - 写动作（点击、输入、提交）按动作类型审批；支付、密码/验证码、授权、上传/下载文件、删除、对外发送一律交还用户。
  - 浏览器历史单独权限、无 always-allow；`evaluate_script`/完整 CDP 单独开关、默认关。
  - 每个 Session 独立 tab group；Session 结束释放；审计日志不记录 cookie/密码；页面内容一律当不可信数据并明确标来源。
- 这层审批应做在工具执行链路里（DSH 的 `tools/pre-execute` 可返回 ask，`ctx.approval` 发确认；`ctx.tools.guard` 做硬拒绝），不能只写在 system prompt 里。

### 阶段 3：UI 上的 `@chrome` 提及（可后置）

- 先靠“工具存在 + 提示词/技能”让用户直接说“用 Chrome 打开…”，不需要 UI 改动即可使用。
- 真正做 `@` 提及菜单、连接状态（Connected）、站点权限管理页，需要 DSH Client 插件：`@deepseek-ai/dsh-client-ui-input-trigger` 这类包名出现在本机配置目录里（当前未挂载/未安装），以及管理页的 client slot。属于 UX 打磨，不要阻塞控制层 PoC。

## 5. 不要踩的坑 / 安全底线

- ❌ 不要用日常 Chrome 默认数据目录 + `--remote-debugging-port`：Chrome 136+ 已封；绕过方式是独立 data dir，代价是重新登录。正确路径是 `--autoConnect`（Chrome 144+）或扩展。
- ❌ 不要把 Playwright MCP 的 `--allowed-origins`/`--blocked-origins` 当成安全边界（官方 README 明说它忽略重定向、not a security boundary）；MCP 自身不负责逐动作审批。
- ❌ 不要默认持久化扩展 token 或 `Allow for all sites`；Codex 把两者都视为 Elevated Risk。
- ❌ 不要把页面原文/HTML/网络响应全量喂给模型；优先 a11y 快照，截图按需；对 Cookie/凭据/密码字段一律不读取。
- ❌ 不要把 mcp-chrome 直接作为底座（认证未完成 + 久未维护）；不要给模型无限制 `evaluate_script` 或任意 Playwright 脚本执行而不过策略。
- ⚠️ Stagehand 路线：必须另配其支持的原生模型 key，且不支持 DeepSeek endpoint；成本/复杂度高于前两条路线。
- ⚠️ 所有 provider/配置变更后要**开新 Session**；已有 live Session 不会被接管。

## 6. 待验证清单（下一步 PoC 要做的）

1. npm 装 `@deepseek-ai/dsh-browser-use` + `@deepseek-ai/dsh-experimental-browser-use-chrome-devtools-mcp@0.3.0-rc.5` 到 profile（通过 bundle + `plugin_manager`）是否被 DSH 0.3.0-rc.5 正常解析；新 Session 是否真的出现 `mcp__chrome-devtools-mcp__*` 工具。
2. 实际看工具数量与 token 开销；`take_snapshot` 在真实登录站点上的可用性与体积。
3. `chrome-devtools-mcp@1.9.0 --autoConnect` 在本机 Chrome 159 的实际连接流程（`chrome://inspect/#remote-debugging` 开关、弹窗/横幅、是否需要重启 Chrome）；与 `--browser-url` attach 的差异。
4. 自定义 provider 是否能复用 `mountSessionMcp` 的最小实现；升级到 0.4.0-alpha 后 API 是否变化（当前装的是 0.3.0-rc.5，上游 HEAD 已是 0.4.0-alpha.1）。
5. Playwright Extension 在 Chrome 159 上的连接/标签组授权体验；MCP 0.0.80（DSH 当前 pin）与最新 0.0.88 的 `--extension` 能力差异。
6. DSH 审批层怎么拿到“本次动作的 origin/动作类型”（从快照 URL、工具名 + 参数映射，还是扩展/MCP 返回的元数据）；需要具体设计以避免靠模型自报。

## 7. 一句话答复

**DSH 已有浏览器扩展的地基（browser-use 扩展点 + 三个官方实验性 provider，npm 上有同版本 0.3.0-rc.5），今天就能用最小工作量验证隔离浏览器；要变成 Codex `@chrome` 那样的“操作我日常 Chrome 的已有标签/登录态”，基于开源的 Chrome DevTools MCP `--autoConnect`（最快）或 Playwright Extension（最接近）做一层薄 DSH provider + 自己的站点/动作审批策略即可，不需要从零造浏览器控制引擎。**
