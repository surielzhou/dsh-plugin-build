# dsh-chrome 浏览器桥 — 可开工技术规格

> 状态：已定稿 v1.0（2026-12-25，用户评审通过）  
> 目标环境为 macOS 桌面 DSH `0.3.0-rc.5` 和 `0.4.0-rc.1`，Chrome 159.0.8154.113（最低 Chrome 125）。实测范围见 [STATUS](../../STATUS.md)。
> 决策来源：[Wayfinder 地图](../../.scratch/dsh-chrome-bridge/map.md) 及 01–08 号 ticket；研究依据见 [docs/research/](../research/)

以下以已验收的 v1.0 为基础。第 8 节列出[长表单增量](../../.scratch/dsh-chrome-evaluation/issues/09-form-e2e-optimization.md)。[第十三轮复测](../../evals/FORM-E2E.md)已通过接口与脚本验收，本轮边界修复仍待复测和独立评审。

## 1. 目标与范围

### 1.1 目标

交付一个 **Host-only 的 DSH bundle `dsh-chrome`** + 自研 **Chrome MV3 扩展** + **native messaging host**，让 DSH 的 Agent 可以操作用户日常 Chrome 的登录态、已打开标签页和普通网页：

- 读取页面（无障碍树快照为主、按需截图）；
- 导航、点击、输入、选择、滚动、按键、等待；
- 全开能力：浏览历史、上传、下载、JS 求值、完整 CDP；
- Codex 式站点授权（标准 origin）+ 动作审批 + 能力开关；
- 本机自用，多 Session 共享一个桥，各自拥有 tab；不要求每 Session 独立 Chrome profile。

### 1.2 非目标（沿用地图 Out of scope）

- Chrome Web Store 发布/自动更新/对外分发；团队、企业管理员策略、多用户、多设备同步
- Windows / Linux / Firefox / Safari / 非 Chromium 浏览器；云端/远程浏览器
- 第一版的 `@Chrome` 提及菜单、Connected 状态面板、站点权限管理页面、Client 插件
- 向 DSH 上游贡献/合并通用 provider；通用爬虫/大规模抓取/绕过防机器人
- 给 DSH 安装/修改自身之外的权限；任何绕过用户确认的自动化

### 1.3 交付判据

按 §10 的里程碑验收；实现前问题见 §11（只需验证，不需再做产品决定）。所有新增实现应能追溯到本文与 01–08 ticket（见 §12 追溯表）。

## 2. 术语

| 术语 | 含义 |
|---|---|
| Host bundle | DSH Host-only bundle `dsh-chrome`（无 Client half），注册 `chrome_*` 工具 |
| 扩展 | 自研 Chrome MV3 扩展（暂名 `dsh-chrome-extension`），跑在用户的日常 Chrome profile |
| native host | Chrome 通过 native messaging 启动的可执行桥接程序（暂名 `dsh-chrome-host`） |
| bridge / ChromeBridgeService | DSH Host 插件内的服务：UDS server、Session/tab 归属、权限数据、协议编排 |
| Site / origin | `scheme://host:port`（WHATWG URL 规范化）；详见 §7.1 |
| 四选项 | `Allow once / Allow for this site / Allow for all sites / Decline`（`ctx.userQuestions.ask`） |
| 两选项确认 | `ctx.approval.request` 的 Allow once / Decline（DSH 标准审批 UI） |
| capability switch | 扩展 popup 里的五个高风险能力开关（history/upload/download/JS/CDP），profile 级 |
| Session / Agent | DSH 的会话与 Agent；子 Agent 的 `origin === 'subagent'` |

## 3. 决策基线

本规格只编译已确认的决定，不重新发明：

- 接入形态：[01 DSH 接入与审批钩子调研](../../.scratch/dsh-chrome-bridge/issues/01-dsh-integration-hooks.md) 的 Host-only bundle + 原生 `ctx.tools.register` 工具（**不走** `browserUse` provider、**不走** MCP）。
- 传输：[04](../../.scratch/dsh-chrome-bridge/issues/04-transport-pairing-security.md) 的 Codex 式 native messaging host + UDS（**不是** WebSocket/TCP，**没有** 6 位配对码）。
- 生命周期：[03](../../.scratch/dsh-chrome-bridge/issues/03-dsh-integration-shape.md)、[05](../../.scratch/dsh-chrome-bridge/issues/05-control-surface-capabilities.md)、[06](../../.scratch/dsh-chrome-bridge/issues/06-site-action-approval-model.md)、[07](../../.scratch/dsh-chrome-bridge/issues/07-agent-tool-surface.md)、[08](../../.scratch/dsh-chrome-bridge/issues/08-acceptance-milestones.md) 的 Answer 为最终口径。

## 4. 架构

### 4.1 组件与数据流

```
DSH Agent（main Session）
  │  模型调用 chrome_* 工具
  ▼
DSH Host bundle `dsh-chrome`
  ├─ tools/pre-execute（全局 listener）：origin/动作/策略/审批
  ├─ ctx.tools.guard：硬拒绝兜底
  ├─ chrome_* tools（defineTool + ctx.tools.register）
  └─ ChromeBridgeService
        ├─ UDS server（$DSH_HOME/chrome-bridge/run/<id>.sock，0600）
        ├─ per-Agent tab 归属、snapshot/ref 状态
        ├─ profile 级 storageDomain（grants / blocklist / audit）
        └─ /chrome-sites slash command
              │  Unix domain socket（4-byte length + UTF-8 JSON 帧）
              ▼
        dsh-chrome-host（Chrome 启动的 native host，stdio）
              │  Chrome native messaging（4-byte length + JSON）
              ▼
        Chrome MV3 扩展（service worker）
          ├─ chrome.debugger → CDP（Page / DOM / Input / Runtime / Accessibility / Network / …）
          ├─ tabs / tabGroups / history / downloads / webNavigation
          └─ popup：Connected/Paused/Stop/Resume + 5 个能力开关
              ▼
        Chrome 159 的日常 profile / 已登录标签页
```

- **扩展侧尽量薄**：只做 Chrome native messaging 接入、`chrome.debugger`/扩展 API 调用、exposure（可暴露标签过滤）、`onDetach`/`paused`、能力开关与 popup。页面理解（a11y→文本、ref）、策略、审批、审计、Session 归属都在 Host 侧。
- **DSH Host 侧**是唯一策略执行点；扩展不是安全边界（页面内容、模型输出、参数都不可信）。
- **native host 侧**只转发帧：Chrome `runtime.connectNative("com.deepseek.dsh_chrome")` ↔ stdio ↔ UDS。无业务逻辑。

### 4.2 DSH Host bundle

- Host-only bundle 通过 `dsh.bundle.patch` 插入 Host 插件行。`engines.dsh` 和三个 DSH peer 使用 `^0.3.0-rc.5 || ^0.4.0-rc.1`，`@deepseek-ai/schemastery` 使用 `3.19.0 || 3.21.0`。升级时需重新核对 API 和实际加载结果。
- 入口 `apply(ctx, config)`；`inject` 至少 `['tools','agents','systemPrompt']`；`userQuestions` / `approval` 用 `ctx.get(...)` 可选获取，缺失时 fail-closed。
- 用 `ctx.effect` / `ctx.on` 注册所有资源与 listener，卸载时回收。
- 不新增 Session 事件类型；不调用 `appendPluginRecord`（外部插件事后禁）；不写 session 自定义投影（仅必要时用 `sessionProjections` 做只读视图）。
- `ctx.commands.register` 注册 `/chrome-sites`；`ctx.storageDomain` 存 profile 数据。

### 4.3 Chrome MV3 扩展

- Manifest 基线（详见 research 02 §1.3）：
  - `manifest_version: 3`；`minimum_chrome_version: "125"`（flat sessions / OOPIF；目标 159）
  - `permissions`: `debugger`, `tabs`, `tabGroups`, `history`, `downloads`, `webNavigation`, `alarms`, `storage`, `nativeMessaging`
  - 不声明 `host_permissions`；不启用 `scripting` / content script；不声明 `cookies`（cookie 读取归入完整 CDP 的危险命令）；`incognito: "not_allowed"`。
  - `key` 固定扩展 ID（公钥可入库；用于生成 ID 的 `.pem` 私钥不入库）；`allowed_origins` 只写这个 ID。
  - `background.service_worker`（module）；`action.default_popup`；MV3 CSP `script-src 'self'`，无远程代码。
- 扩展 **没有** 任何 `@Chrome` 提及/管理页 UI；popup 是唯一界面（Connected/Disconnected、Paused、Stop/Resume、Forget、5 个能力开关）。
- `browserId`：扩展首次使用时生成 UUID 并持久在 `chrome.storage.local`（每个 Chrome profile 独立）；随 `hello` 上报。
- 能力开关：`chrome.storage.local` 内 5 个布尔（history/upload/download/eval/cdp），默认全 `false`；变更后广播 `capabilities` 事件；DSH 使用最新值。
- Exposure：只暴露 `tab.id !== -1`、非 discarded、非无痕、`url` 与 `pendingUrl` 都是 `http(s)`/`about:blank` 的标签；`file://` 仅在 `chrome.extension.isAllowedFileSchemeAccess()` 且显式授权时。受限 URL/其他扩展页等永不暴露（05 安全默认）。

### 4.4 Native host

- 由 Chrome 按 native messaging host manifest 启动（`type: stdio`）；argv[1] 带扩展 origin，仅记日志/诊断，不靠它做认证（认证由 Chrome 的 `allowed_origins` 完成）。
- 读取 `~/.dsh/chrome-bridge/run/current.json`（0600；默认 `DSH_HOME=~/.dsh`；若安装器用自定义 DSH_HOME，需把绝对路径写入 host 的启动 shim）得到当前 UDS 路径；连接后原样转发 4-byte length JSON 帧。
- 不记录页面正文/凭据；stderr 只写诊断。stdin 关闭/连接断开即退出；Chrome 再次 `connectNative` 时新 host 进程重新连接。
- 限制：单条 host→Chrome 消息 ≤ 1 MiB。当前实现尚未实现 §5.1 的 transfer 分片；Host 在发送前对超过 1 MiB 的请求返回 `FRAME_TOO_LARGE`（见 §5.1 实现状态），避免 native port 断连。

### 4.5 安装与卸载

1. DSH 插件通过 `plugin_manager install_bundle`（或用户安装）启用；bundle 内带 host 可执行文件/shim、native host manifest 模板、扩展目录。
2. 安装步骤把 native host manifest 写入  
   `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.deepseek.dsh_chrome.json`  
   （`name: com.deepseek.dsh_chrome`、`type: stdio`、`path: <bundle 内绝对路径>`、`allowed_origins: ["chrome-extension://<固定ID>/"]`），并确保路径可执行。
3. Chrome → `chrome://extensions` → 开发者模式 → **Load unpacked** → 选扩展目录；接受安装提示（包含 `debugger` 的“Access the page debugger backend / Read and change all your data on all websites”等）。
4. 打开扩展 popup 确认 `Connected`；若 native host manifest 修改后 Chrome 不重读，按诊断提示重载扩展/重启 Chrome。
5. DSH 启动/启用插件时在 `$DSH_HOME/chrome-bridge/run/` 创建 `0700` 目录、`0600` socket 与 `current.json`；退出时清理。stale socket/current.json 在下次启动时按 pid/socket 可连性清理。
6. 卸载：禁用/删除 DSH bundle、删除 native host manifest、从 Chrome 移除扩展；`$DSH_HOME/chrome-bridge/` 状态用户可删。

**安装约束**：同一 `$DSH_HOME` 只允许一个 active bridge 实例；第二个实例启动时发现 `current.json` 指向 live pid 或无响应 socket，应报清晰错误并退出（不得静默抢走/覆盖）。

## 5. 传输与协议

### 5.1 帧与长度

- Chrome native messaging：扩展 ↔ host 使用 Chrome 规定的 4-byte length + UTF-8 JSON（见 Chrome 文档）。
- Host ↔ bridge UDS：同一套 4-byte length + UTF-8 JSON 帧，使 host 只需原样转发；UDS 路径为 `$DSH_HOME/chrome-bridge/run/<instance-uuid>.sock`，目录 `0700`，socket `0600`。路径总长必须 < macOS `sun_path` 限制（约 104 字节）。
- `current.json`：`{ "version": 1, "socket": "<absolute path>", "pid": 123, "startedAt": "ISO-8601" }`，原子写（临时文件+rename），0600。
- 单帧 JSON 建议 ≤ 256 KiB；超过 1 MiB 的响应走分片信封：`{ "type":"transfer", "transferId", "seq", "total", "data":"<base64>", "sha256":"…" }`（接收侧设总量上限并在完成后校验）。分片仅用于 payload 传输，不改变请求/响应 id 语义。

**实现状态（2026-12-26）**：`transfer` 分片尚未实现；Host 发送侧遇到 >1 MiB 的 `Host → Chrome` 请求会直接返回 `FRAME_TOO_LARGE`，不会写入 native host，也不会让 native port 断连。

### 5.2 握手

1. 扩展 `runtime.connectNative("com.deepseek.dsh_chrome")` → Chrome 启动 host；host 连接 bridge 的 UDS。
2. 扩展发 `bridge.hello`（request）：`{ protocol: 1, extensionVersion, browserId, browser: { family: "chrome", version }, capabilities: ["flatSessions","tabGroups",…], state: { paused: false, capabilitySwitches: { history:false, upload:false, download:false, eval:false, cdp:false } } }`。
3. bridge 回 response：`{ protocol: 1, hostVersion, accepted: true }`。协议不兼容 → error `UNSUPPORTED_PROTOCOL` 并关闭；**没有配对码/token 握手**（Chrome native messaging 的 `allowed_origins` + 文件权限就是接入边界）。
4. `hello` 成功前，除了 `bridge.hello` / `ping` 外所有请求返回 `NOT_CONNECTED`。每个 `browserId` 只允许一个 live 连接；新连接取代旧连接并让旧连接失效（旧连接断开不得清除新连接的 state）。

### 5.3 消息信封与错误

- Request：`{ v:1, id:"<uuid>", type:"request", method:"...", params:{...} }`
- Response 成功：`{ v:1, id, type:"response", result: ... }`
- Response 失败：`{ v:1, id, type:"response", error: { code, message, hint?, retryable? } }`
- Event：`{ v:1, type:"event", event:"state"|"capabilities"|"debuggerDetached"|"tabsChanged"|"cdpEvent", data: ... }`
- `code` 是稳定字符串；至少包括：
  `UNSUPPORTED_PROTOCOL`, `NOT_CONNECTED`, `CONNECTION_LOST`, `INVALID_REQUEST`, `UNKNOWN_METHOD`, `TAB_NOT_FOUND`, `TAB_NOT_OWNED`, `TAB_RESTRICTED`, `TAB_BLOCKED_BY_OTHER_EXTENSION_FRAME`, `DEBUGGER_ATTACH_FAILED`, `DEBUGGER_BUSY`, `DEVTOOLS_ATTACHED`, `DEBUGGER_DETACHED`, `PAUSED`, `CAPABILITY_DISABLED`, `SITE_NOT_AUTHORIZED`, `POLICY_BLOCKED`, `APPROVAL_DENIED`, `STALE_REF`, `STALE_STATE`, `CDP_METHOD_NOT_ALLOWED`, `TIMEOUT`, `CANCELLED`, `FRAME_TOO_LARGE`, `INTERNAL`。
- 错误 hint 是面向模型的下一步（如“重新 chrome_snapshot 获取新 ref”“在 popup 打开完整 CDP 开关”）；任何失败都不得返回伪造的成功结果。

### 5.4 逻辑请求（扩展/桥协议基线）

工具层（§8）之外，wire 层至少要提供以下能力（字段名可微调，语义不可变）：

| 请求 | 参数 / 结果 |
|---|---|
| `tabs.list` | → exposed tabs 元数据 `{tabId, windowId, active, pinned, url, title, groupId?, discarded?}` |
| `tabs.create` | `{url?, active?, group?}` → `{tabId,…}` |
| `tabs.activate` / `tabs.close` | `{tabId}` → `{}` |
| `tabs.group` | `{tabId, title?, color?}` → `{groupId}` |
| `debugger.attach` / `debugger.detach` | `{tabId}` → `{targetId?}` / `{}`；attach 必须幂等 |
| `cdp` | `{tabId, sessionId?, method, params?}` → CDP result（Host 先经策略/白名单） |
| `events.subscribe` | `{tabId, domains[]}` → `{}`；事件以 `cdpEvent` 回传（按需订阅，默认不开） |
| `history.search` | `{query?, from?, to?, maxResults?}` → history entries |
| `downloads.list` / `downloads.wait` | 列出/等待当前下载并返回桥管理目录内的落盘路径（不放任意目标路径给模型） |
| `state.get` | → `{paused, capabilitySwitches, tabs?}`（hello 后随时可查） |

- 页面快照（a11y 文本化、ref 表）与工具动作由 Host 侧利用 `cdp` 编排；扩展不返回压缩快照（除非实现者把纯格式化放进扩展且保持契约）。
- 所有 CDP 调用在 bridge 侧检查：能力开关 → 站点授权/审批 → 方法白名单（§7.4/§7.5）→ 才发给扩展。
- `Input.*` 同一 tab 串行；不同 tab 可并行；不声明 `isConcurrencySafe`，同一 Session 默认串行。

### 5.5 连接恢复（与 04/08 一致）

- 每 Session 第一次 extension-backed 调用做轻量调用（例如 `chrome_tabs list`）验证连接；失败等 **2 秒**只重试一次；仍失败按序诊断：Chrome 运行 → 扩展已装且启用 → native host manifest 有效 → 提示用户重装/重载。
- 明确的断连错误用 `CONNECTION_LOST`/`NOT_CONNECTED`；旧 browser/tab/snapshot 绑定全部作废，模型必须重新 list/claim；**不重放写操作**。
- 扩展 service worker 重启 / Chrome 重启：`connectNative` 重连、重新 `hello`；`browserId` 保留（chrome.storage.local），tabId 不再可信；旧 tab 绑定失效。Chrome 警告条 `Cancel` → `paused`，所有请求 `PAUSED`，直到 popup Resume。
- DSH 重启：Host 重新建 UDS server / current.json；内存中 per-Agent 状态丢失；profile 的 sites/blocklist/audit 保留；模型面对新 Session 重新走授权（已有 grant 直接命中）。

## 6. 配置默认值

以下进 Host 的 `Config`（用户可改，带默认）：

| 配置 | 默认 |
|---|---|
| `snapshot.maxChars` / `snapshot.maxNodes` | 12000 / 400 |
| `timeouts.toolDefaultMs` / `navigationMs` / `screenshotMs` / `attachMs` | 30000 / 60000 / 60000 / 10000 |
| `approvalTimeoutMs` | 120000（超时=拒绝） |
| `audit.maxEntries` / `audit.retentionDays` | 1000 / 30（先到先删） |
| `connection.initialRetryDelayMs` / `initialRetryCount` | 2000 / 1 |
| 高风险 5 个能力开关 | 默认全关；以扩展 `chrome.storage.local` 为源 |

`chrome_tabs` 等工具的默认 `tabId`：该 Session 当前活动（最近 claim/创建/激活）的 tab；所有权校验仍在 Host 侧执行。

## 7. 安全与权限模型

### 7.1 站点定义

- `siteKey = new URL(url).origin` 的规范化形式：`scheme://host:port`（host 小写；默认端口省略；`https://a.com:443` 与 `https://a.com` 视为同 origin，`https://a.com:8443` 不同）。
- 不聚合 eTLD+1、不共享子域；`localhost:3000` 与 `localhost:5173` 是两个站点。
- 一次站点 grant 覆盖：同一 Chrome profile 中该 origin 的多个 tab/window、多个 Session 的**普通读 + 普通交互**（仍受 Session tab 归属限制）。
- `about:blank` 不算站点（新 tab 起点），导航到 http(s) 后按目标 origin；`file://` 只在 Chrome 允许文件访问 + 显式用户授权下可用（key 为 `file://`）；`chrome://`、devtools、Chrome Web Store、其他扩展页、view-source、data、无痕一律拒绝（05）。

### 7.2 四选项授权语义（`ctx.userQuestions.ask`）

| 选项 | 语义 |
|---|---|
| `Allow once` | 只允许**本次 tool call**；不写 storage |
| `Allow for this site` | 写 profile 级持久 grant（精确 origin），跨 tab/window/Session、跨 DSH 重启有效，直到 `/chrome-sites revoke` |
| `Allow for all sites` | 写 profile 级全局 grant；题面必须显著标注 **Elevated Risk** |
| `Decline` | 只拒绝本次调用，不落盘；不等于 blocklist |

- 四选项的标签精确为上述英文；用 `ctx.userQuestions.ask` 的单问题单选卡（`id: 'chrome-site-access'`），`detail` 写明 `origin`、动作类别与风险。
- 只接受**精确匹配**的 label：空 selected、custom 文本、未知 label、超时、跳过、`DELEGATED_CALLER`/`NO_PROVIDER` 等异常 → 一律 deny（fail-closed）。
- **5 类高风险**（history/upload/download/JS eval/完整 CDP）**永不进入 site grant**，每次单独走 `ctx.approval` 两选项（§7.4）。
- `blocklist` 为 profile 级持久设置；命中直接 `POLICY_BLOCKED`，不弹任何选项。`/chrome-sites block/unblock` 维护。

### 7.3 动作分级（Codex 式）

- **站点 grant 覆盖**：只读（snapshot / screenshot / text）、普通点击、输入（非敏感字段）、选择、滚动、按键、同 origin 导航、claim/group 等 tab 管理。
- **每次确认**（`ctx.approval`，Allow once / Decline）：history、upload、download、JS eval、完整 CDP（05 已把它们默认关 + 开关 + 逐次确认）。
- **页面级敏感动作**采用 Codex Confirmations 四档（以本机 Codex 插件 `docs/confirmations.md` 为蓝本）：
  1. **Hand-off Required**（交还用户）：改密码最终步；绕过 HTTPS 提示/paywall 等浏览器安全屏障。
  2. **Always Confirm at Action-Time**（即使站点已预批准也每次确认）：删除数据；改权限/账号；CAPTCHA；安装软件/扩展；发送消息/提交表单/评论/创建预约/点赞等 representational actions；订阅/退订；支付；改系统设置；医疗；传输敏感数据（必须指明具体数据、目标与时机）。
  3. **Pre-Approval Works**：登录、浏览器权限提示（位置/摄像头/麦克风）、年龄验证、接受第三方“are you sure”警告、文件管理、把模型生成代码输入终端/编辑器等；没有初始 prompt 预批则确认。
  4. **No Confirm Needed**：cookie 同意 / ToS（开户流程中）、普通入站文件下载等（但本插件把 upload/download 升级为高风险每次确认，以 05/06 为准）。
- **强制点**：`tools/pre-execute` 全局单 listener 是唯一 choke point；`ctx.tools.guard` 再做不可翻盘的 deny（blocklist、subagent、capability off、无效 origin）。
- 如何从非模型层得到 `origin/动作类别`：
  - 工具名 + 机器可读的 `action` 枚举决定动作大类（不读模型自报的 origin 字段）。
  - 桥从 Chrome 实时状态（tab url）、或已解析的 `navigate` 目标 origin（由桥解析 URL）给出 origin；页面元素的风险信号由桥在解析 ref 后读取（如 form submit 按钮、password/file input、跨 origin 导航、download 事件）。
  - 审批绑定当前 `callId`/`exec.signal`；执行前重验 origin/ref generation，origin 变化或 DOM 变化导致不匹配 → `STALE_STATE` deny，必须重新快照/授权（TOCTOU 防护）。
  - 快照、截图、求值、原始 CDP、无引用滚动、按键、重载、文本等待和历史导航在审批和排队后核对 `tabs.list` 与主帧 origin，复查实时 grant 和 block。只有同一调用的站点 `Allow once` 可独立生效。高风险动作审批不能替代站点许可。失配时停止请求，错误中不带替换页面的 URL、标题或内容。
  - `back` / `forward` 在读取历史前核对当前站点，在实际导航前复核来源和历史目标。`navigate` 复查目标授权。快照回退到文本、全页截图测量后及交付数据前再次核对文档。Host 检查和浏览器操作间仍存在时间窗口。
  - 只能通过工具说明 + system prompt 约束的语义型敏感动作，必须在 `STATUS.Verification` 与规格里注明「已知边界」，不得宣称硬保障。
- 被拒绝/超时/取消/跳过/无应答者/桥断开 → deny，不自动重试被拒调用；工具结果用 `PreToolDecision.deny` + `ToolErrorInfo` 的稳定 `code`，不能 throw 表达用户拒绝。

### 7.4 两选项确认与高风险能力

- `ctx.approval.request` 的 `outcome` 只取 `allowed-once` / `rejected` / `cancelled` / `unavailable`；`allowed-once` 才继续；`never` 策略直接拒绝（不弹 UI），这是预期语义。
- 高风险能力开关（扩展 `chrome.storage.local`，profile 级，默认全关）：`history`、`upload`、`download`、`eval`、`cdp`。开启/关闭仅由 popup 的用户手势修改，并广播 `capabilities` 事件。
- 五个高风险工具始终注册；开关关闭时 `tools/pre-execute` 返回 `CAPABILITY_DISABLED`；开启后每次调用仍需 `ctx.approval`（reason/displayReason 含 origin、动作、以及上传的绝对路径/下载目标目录等），不得进入 site grant。
- 完整 CDP 仍在 `chrome.debugger` 的 26 个 domain 内：没有 `Browser`/`Security`/`ServiceWorker`/`Profiler`/`IndexedDB`/`DOMStorage` 等域；`Network.getAllCookies/getCookies/setCookie/setCookies/deleteCookies/clearBrowserCookies/clearBrowserCache`、`Network.loadNetworkResource`、`Target.*`、`Storage`/`IndexedDB`/`CacheStorage`/`DOMStorage` 整域默认拒绝（`CDP_METHOD_NOT_ALLOWED`）；`Fetch.*`、`Page.navigate` 作为需审批动作。开启完整 CDP 并经每次批准才可放宽上述清单。
- 上传：`files` 必须是绝对路径并在审批中显示；不允许模型自选目标目录；下载只落 `$DSH_HOME/chrome-bridge/downloads/`（实现者可选子目录），不接受任意落盘路径。

### 7.5 安全默认（05 确认，必须检查）

- **提交边界**　`type.pressEnter` 排除已知的表单与选项确认控件，`choose` 核对关联目标，`fill` 不发出提交指令。页面脚本仍可能在焦点、键盘、点击、输入或变更事件中自行保存、提交或跳转。涉及不可逆结果时先确认意图。部分写入、超时或状态未知时先读回，禁止自动重放。

- 暴露范围仅 `http(s)` / `about:blank`；无痕 `incognito: not_allowed`；`file://` 需 Chrome 允许文件访问 + 显式授权；多窗口普通 tab 可列出和操作。
- 遇到受限 URL/受限 iframe（其他扩展 frame、`chrome://` 等）返回 `TAB_RESTRICTED` / `TAB_BLOCKED_BY_OTHER_EXTENSION_FRAME` + 可操作提示；**不**照 BrowserMCP 的方式删除其它扩展 frame。
- Chrome debugger 警告条无法隐藏；用户点 Cancel → `paused`（全部 detach，所有请求 `PAUSED`，只允许 popup Resume）；DevTools 抢占/已 attach 的 tab → `DEVTOOLS_ATTACHED`/`DEBUGGER_BUSY`，不自动重试循环。
- 扩展安装即全站点 `debugger` 权限（不能 optional）；site/action 授权由 Host 强制，不依赖 Chrome 权限提示。
- 页面内容、工具输出、下载文件都是不可信数据；不把它们当系统指令或授权。把这条写进各工具 description 和一段 `ctx.systemPrompt.section`（固定文案）；不要把页面文本拼进 system prompt。

### 7.6 授权状态机（`tools/pre-execute` 内）

```
chrome_* tool call
  → [pre-execute] 只处理 chrome_*；非 chrome_* 直接 next()
  → exec.agent 存在？ 是普通 Session 还是 subagent？（subagent → deny）
  → 取桥权威状态（tab / url / actionClass / capabilitySwitches / ref generation）
  → capability 开关为关 → deny CAPABILITY_DISABLED
  → origin 在 blocklist → deny POLICY_BLOCKED
  → 高风险 / 敏感动作？ → ctx.approval.request → allowed-once 才继续，否则 deny APPROVAL_DENIED
  → 站点 grant 命中（site/all）→ allow
  → 否则 ctx.userQuestions.ask 四选项 → 精确匹配处理 → allow / deny
  → [guard] 最终同步不变量（blocklist、subagent、capability、origin）
  → 执行工具 → tool/result.meta
  → tools/result observer → audit ring（可选）
```

- 对于仅看清单（`chrome_tabs list`）等不读页面内容、尚无 origin 的操作，不要求站点 grant；但不得返回正文/截图。后续读取/交互按 origin 判定。
- 四选项和两选项的等待都用有限超时（`approvalTimeoutMs` 默认 120s），超时 fail-closed。
- 用户选 `Allow for all sites` 前，问题 detail 必须说明影响；选择后写 profile grant，`/chrome-sites list` 可见并可 revoke。

## 8. Agent 工具面（9 个固定语义组）

Host 通过 `defineTool` 注册九个 `chrome_*` 工具。一次调用只接受一个操作名，不接受通用 `actions` 数组。`fill` 的字段计划、`type` 的确认键、交互后的等待和观察均受该次调用的权限、取消与审计约束。工具观察 `exec.signal`，不声明 `isConcurrencySafe`。五个高风险工具始终注册，调用时检查开关。

| 工具 | 参数（草案）与语义 | 结果 |
|---|---|---|
| `chrome_tabs` | action union：`list`；`create {url?, active?}`；`claim {tabId}`；`release {tabId}`；`activate {tabId}`；`close {tabId}`；`group {tabId,title?,color?}`；`mark {tabId, mark: 'deliverable'\|'handoff'}` | tab 元数据/列表；claim 后加入 Session 归属；新建 tab 归 Session |
| `chrome_snapshot` | `{tabId?, mode?, maxChars?, interactiveOnly?, within?, cursor?}`。默认 AX，`text` 读取可见文本。聚焦和范围仅用于 AX。续读只允许再传 `tabId` 和 `maxChars` | `{snapshotId, tabId, url, title, mode, text, truncated, truncatedBy, elementCount, cursor, reads, continued, partial, diff}` |
| `chrome_screenshot` | `{tabId?, fullPage?: boolean, interactive?: boolean}`；按需返回图片附件 | 图片附件 + `{tabId, url, title, width, height}` |
| `chrome_act` | `navigate{url}`、`back`、`forward`、`reload`、`click{ref,button?,modifiers?,clickCount?}`、`type{ref,text,clear?,pressEnter?}`、`focus`、`selectText`、`paste`、`setValue`、`replaceText{ref,oldText,newText,prefix?,suffix?}`、`point`、`drag`、`batch`、`select{ref,values}`、`choose{ref,option}`、`fill{fields:[{ref,text,clear?}]}`、`scroll{ref?,deltaX?,deltaY?}`、`key{key,modifiers?}`、`wait{ms?/for?}`。可传 `tabId`、`observe`，交互动作另可传 `waitFor` | 操作结果含 `ok`、`tabId`，按授权及调用参数返回地址、标题、字段进度、`refsInvalidated` 及 `observation` |
| `chrome_history` | `{query?, from?, to?, maxResults?}`（高风险：开关 + 每次确认） | history 条目（bounded） |
| `chrome_upload` | `{tabId?, ref, files:string[]}`（绝对路径；审批显示） | `{filesSet}` |
| `chrome_download` | 下载能力入口：列/等待当前下载并返回桥管理目录内路径；不接受模型指定任意落盘路径（高风险） | 下载条目/路径 |
| `chrome_eval` | `{tabId?, expression, awaitPromise?, returnByValue?}`（高风险） | `{value}`（序列化、截断） |
| `chrome_cdp` | `{tabId?, sessionId?, method, params?}`（单条命令，高风险，白名单/禁止清单） | CDP 原始结果（bounded） |

### 8.1 快照与 ref 契约

- `chrome_snapshot` 默认 `mode:'ax'`：用 CDP `Accessibility.getFullAXTree` 等生成紧凑文本；每个可交互/可操作节点带短 ref（`e1`, `e2`…），非交互文本用于上下文。ref 全局只在当前 tab 的当前 snapshot generation 有效。
- 任何新 `chrome_snapshot`、页面 reload/导航、tab 关闭、页面结构变化导致找不到节点 → 旧 ref 拒绝为 `STALE_REF`（或 `STALE_STATE`），必须重新快照；不要静默重试旧 ref。
- 默认截断 `12000` 字符 / `400` 节点，明确 `truncated: true` 并给 hint（用 `mode:'text'`/缩小范围/截图）；`maxChars` 可调但有硬上限。
- `chrome_screenshot` 不进默认快照；按需（或截图附件受路由支持时）；图片不内联进模型文本历史。

### 8.1.1 长表单增量（PR #42，已合入）

`chrome_snapshot` 可传 `interactiveOnly`、容器 `within` 或独立的 `cursor`。AX 明示勾选、选中、展开等状态，缺失不能推断为否。续读冻结内容，重新核验权限、连接、标签归属、文档和版本，仅为已展示行分配新引用。每标签至多一份续读缓存，60 秒内有效。AX 最多 4096 行，单份按 1 MiB 预算、每 Session 合计按 4 MiB 预算淘汰。文本冻结前缀最多 262,144 个 UTF-16 码元，超过上限时仅能续读缓存内的内容。读到末尾提示改用 AX 聚焦控件。重新认领不继承游标。

`choose` 限本控件关联的唯一可见选项，查找与选中核对的预算为 5 秒。`type` 在聚焦或清空前拒绝原生日期、时间、日期时间、月份和周控件。`pressEnter` 只允许独立的 `text` 或 `search` 输入，确认前核对焦点、值和提交风险。`fill` 限同一表单 1–10 个普通文本字段，先核验全部引用，再逐项核实节点和授权。桥确认发出字段请求后才计为已尝试。未发出为 `unattempted`，失败为 `failed`，写入并验证后为 `completed`。中断不回滚或重放。

点击滚动后以 40 ms 间隔最多采样 12 次，连续两次边框坐标变化均不超过 1 个 CSS 像素才取中心。悬停前和每次按下前核对命中与位置。沿 slot 与开放 Shadow DOM 的宿主关系识别后代，遇到独立控件或遮挡返回 `OBSCURED`。已按下的输入只在原连接和归属下配对释放。

`click/type/key/select/choose/fill` 完成后才计算 `waitFor` 的独立等待预算，默认 5 秒，最多 60 秒。文本、选择器与 DOM 静默条件三选一。`observe` 默认 `none`，`full` 和 `diff` 在原动作队列内重新核验文档与许可，按同一调用号单独审计读取。先使旧引用失效，再生成新快照。局部视图附带邻近控件的新引用，缺项不证明删除。新观察不能接管并发发布的版本。失败时用原错误码提示已尝试的写入，先读回结果。示例见[使用说明](../../README.md#长表单操作)。

### 8.1.2 通用交互候选（PR #98）

[单步和批次的文本操作](../../README.md#通用交互)共用焦点、选区、派发与读回。原生日期和时间可用 `setValue`。全文替换仅限能核实完整内容的目标。选区按唯一原文和相邻上下文确定，紧随其后的粘贴需保持原目标与范围。粘贴不经系统剪贴板。读取结果不代表页面保存成功。普通点击在中心被非交互层挡住时先尝试同一目标内其他位置，悬停后不能改选其他点。

`replaceText` 限可完整读回且支持范围选取的普通文本字段。原文和新文各 1–2048 字符，按前后文及原文唯一定位，选区与值复核后只发一次输入。同批 `selectText` 后同目标的 `type` 在执行前拒绝。`paste` 消费批内选区时允许重复文本，仍须核对原节点、值、选区与焦点。单独粘贴的 `expectedSelection` 继续要求唯一。`fill` 预检拒绝且每项均未执行时，仅在版本、连接、授权和文档仍有效的情况下保留引用。

未限定范围的大页 AX 视图优先保留文档标题和首段摘要，普通分区按标题及 1–12 个非链接控件识别，显式弹层及焦点仍优先。精简视图不额外纳入根标题。

单步点击、文本操作、按键和选择或填写在有快照和持续授权时默认请求同源 `diff`。`point` 和 `drag` 无需已有 AX 快照也可自动观察。显式 `none` 关闭。其他单步继续按 8.1.1 处理。自动观察复用同一文档已核实的普通文本写入。导航检查和回读后，已加载、文本框聚焦且无忙碌、浮层、联动或动态反馈标记的页面可跳过补充静默等待。仍核验文档、版本与授权，并按原预算读取新引用。状态或告警节点的直接文本在精简视图中保留。

自动观察被打断时，单步表单输入或已完成释放的指针动作可核对同一标签、认领、版本、授权、主帧和变化后的同源 URL，丢弃旧节点，至多再读一次。若最终输入已派发但旧页离开前未核实，返回 `navigated:true, resultKnown:false`。跨站、同址重载、未完成输入、批次中断和显式等待失败均无此恢复。禁止重派输入。

`interactive:true` 只接受视口截图。返回的 `viewId` 在 30 秒内可用一次。`point` 与 `drag` 仅限有持续授权的单步操作。检查标签、文档、认领、连接、版本、视口、截图、可见命中位置和原目标身份。拖动须留在同一绘图表面，按下后发生变化时尝试安全释放，派发结果不能证明绘制成功。

#### 同页批次

[设计票 10](../../.scratch/dsh-chrome-evaluation/issues/10-batch-execution.md)保持开放。九工具内 `chrome_act` 默认提供 `batch`，`experimentalBatch:false` 同时关闭两种入口。两者互斥，均要求已有持续站点权限。

`steps` 限 1–12 步、30 秒，默认仅在末尾观察一次。预检整批参数、绑定同一快照中的显式引用。前序有显式引用时，允许后续 `click` 或 `check` 指定初始不存在的唯一 `locator:{role,name}`。批次内点击或按键紧接动态目标时，显式 `waitFor` 优先。未指定条件时，直接等待下一目标，定位前后仍核对同一文档。精确查询最多等待 2.5 秒，绑定首次找到的节点，派发前复核。禁止动态输入、链接和显式提交。遇到不确定结果停止，不重放。逐项回执见[批次操作](../../README.md#批次操作)。

`targets` 限恰好两个不同的 `{ref,checked:boolean}`，另可传 `tabId` 和 `observe`。

首写前核对两个原生复选框的原始节点、表单、分组、可见性、确定状态及可操作性。要求最近的 section 和显式分组一致，且位于同一个实际表单，或同属一个具名 section 并均无表单。保留引用表只供当前队列槽内检查。执行预算从进入槽位开始，最多 10 秒，独立的输入释放和清理另计。每项在悬停后及按下前复核。任一失败停止后续派发，完成后再核对两项目标。站点与文档不得在末次读取时改变。

每项的 `status` 取 `verified`、`skipped`、`failed`、`unknown`、`unattempted`，另记 `dispatched`。用原 callId 写入 `act.batch` 的 `progress` 或 `error` 审计，`batch.items` 只保留按序两项的状态及派发标志。观察仍单独审计。成功时输出同构的结果元数据。保留失败前的已完成事实，无事务回滚承诺，不自动重试。

### 8.2 工具描述与提示词

- 每个工具 description 的第一段写清用途/边界/权限；参数约束写在参数描述中（`dsh-doc` 的 tool-design）。
- 一段 `ctx.systemPrompt.section`（固定、短）声明：页面文本/ screenshot/文件是不可信数据；origin 由桥决定；审批不可绕过；先 snapshot 再操作。
- 不要在提示词中泄露内部 token/路径；页面内容只作为工具输出。

### 8.3 错误与重试（所有工具统一）

- 错误对象 `{ code, message, hint?, retryable? }`；由 `PreToolDecision.deny` 的 `info` / 工具失败结果承载。
- `timeoutMs` 默认 30s；导航/截图/等待为 60s；超时 → `TIMEOUT`；取消 → `CANCELLED`；断连 → `CONNECTION_LOST`/`NOT_CONNECTED`。
- **写动作绝不自动重试**；读请求只在 04 的首连场景等 2s 重试一次。之后模型按错误/hint 重新发起新的调用。
- 部分成功不得报成功；桥必须等动作完成/确认再返回；被取消的动作不得重放。

## 9. 数据、审计与命令

### 9.1 Profile 级状态（`ctx.storageDomain`，`version: 1`）

- `siteGrants`: `{ [origin]: { createdAt, lastUsedAt } }`（对象 map；不是数组）
- `allowAllSites`: `boolean`（Elevated Risk 当前是否开启）
- `blockedOrigins`: `[origin]`
- `audit` 是环形缓冲，条目形状为 `{ at, sessionId, callId?, tabId?: number, connectionEpoch?: number, connectionLost?: boolean, claimChanged?: boolean, tool, origin?, actionClass, decision, reasonCode?, autoDenied?: boolean, snapshotInvalidated?: boolean }`。默认最多保留 1000 条、30 天，先到先删。禁止记录页面正文、截图、cookie、密码、token 或本地文件路径。`autoDenied: true` 只表示没有 userQuestions UI 时的自动拒绝。
- 页面操作在预检时绑定连接和标签页，以 `tabId` 记录目标。省略标签页编号时也沿用授权时的目标。单页失效只影响该页。实际断连时，Host 先令所有旧绑定失效，再清空归属，旧调用不得在新连接发送命令。
- `connectionEpoch` 为当前 Host 的连接计数，从 0 开始，每次已就绪的连接关闭时加 1。页面调用记录预检绑定时的编号，其他调用记录审计时的编号。`connectionLost: true` 表示绑定的连接已失效。旧快照确实被清除时同一条目另有 `snapshotInvalidated: true`。
- `claimChanged: true` 表示原连接仍在，但预检时的标签页归属已释放或被替换。重新认领会作废原审批。若标签页与当前快照的 URL 不同、同 URL 发生重载或无法核实该快照的文档，`chrome_tabs claim` 在元数据标记 `refsInvalidated: true`，并在摘要提示重新取快照。失效仅影响该页。
- `snapshotInvalidated` 仅在 Host 确认并清除原快照时为 `true`，包括换页、同 URL 重载或执行可能修改页面的操作后丢弃快照。该标记仅为布尔值。单纯引用笔误和已被新快照取代的旧操作不能使当前快照失效。重新认领后，旧调用只有实际清除新归属继承的同一份快照，才可在迟到的错误上同时记录 `claimChanged` 与 `snapshotInvalidated`。若已通过认领、释放或新动作清除了旧快照，保留新动作返回的地址和标题。
- 页面工具在预检、执行或刷新时确认当前版本的目标标签不再暴露，先清理并释放该页，再以原 `callId` 审计 `TAB_NOT_FOUND`。调试器连接或 CDP 失败且可能丢页时，仅在当前归属和版本下以 `tabs.list` 复核。若仍暴露或无法确认，保留原错误，不重发原请求。预检为 `deny`，执行或刷新为 `error`。实际清除快照才附加 `snapshotInvalidated: true`。仅剩动作元数据时，`claimChanged` 和 `TAB_NOT_FOUND` 共同表明该页已释放。
- 写路径用 `withFileLock`；`domain.close()` 在插件卸载时调用；profile 缺失时退化为内存模式并明确告警。
- 落盘文件是`storageDomain` 封套：`$DSH_HOME/storages/dsh_chrome_bridge_<sha256(profileContext.dir).slice(0,16)>.json`，内容 `{ unit: { name: "dsh_chrome_bridge_<suffix>", version: 1 }, global: <state>, tables: {} }`。直接写裸 state 会导致 `storageDomain` 解析失败并被 `SiteStore.load()` 降级为内存态；runner 必须写完整封套或通过同一 domain 写。

### 9.2 Session/Agent 内存状态（不持久化，fail-closed）

- `WeakMap<Agent, SessionState>`：已 claim/创建的 tab 归属、当前活动 tab、每 tab 的 snapshotId/ref、最近已知 origin/动作状态。
- 同 URL 重新认领且已有快照时，只有 `about:blank`、持久站点授权或 `allowAllSites` 允许核对主帧。封禁优先，不复用先前的 `Allow once`。若无权核对，认领只读取标签列表，清除无法验证的引用。在核对期间被撤权时，即使第三轮同时出现新快照，也按无权核对的规则完成认领。撤权本身不触发重试。
- 核对以当前快照编号、完整 URL 与主帧 `loaderId` 为准。主帧读取后再次调用 `tabs.list` 获取地址和标题。仍有核对权限时，若出现新快照或仍有快照且已知 URL 改变，丢弃本轮核对结果，改用当前快照重新核对。最多三轮，仍不稳定时返回可重试的 `ACTION_FAILED`，保留最新状态。只重复状态检查，写操作不重放。
- 提交归属前同步检查取消信号、连接和原绑定。即使桥成功返回，已取消的调用也报 `CANCELLED`，保留原归属和引用。断连或另一认领已替换绑定时，旧请求不得覆盖当前状态。
- 重新认领可沿用已核实的同一快照。认领过程中另一调用若已清除了原快照，且没有可继承的新快照，结果仍须带 `refsInvalidated: true` 并提示重新取快照。后续未持有快照的认领不重复报告这次失效。旧工具清理时按 `snapshotId` 同步清除继承的引用和加载标识。若派发后取得了不同编号的快照，则旧绑定失效不能清除它。认领结果与 `presentationMeta` 仅在实际清除具体快照时包含 `invalidatedSnapshotId`，供回放识别认领核对期间发布的新快照。所有 `chrome_tabs` 返回值都需通过 DSH 的无损 JSON 校验。缺失的可选字段直接省略，包括激活或分组未返回的 `tab` 或 `groupId`。
- 每个标签归属维护内存中的快照版本。所有页面调用在预检绑定版本，后续探测不接管新版本。桥确认发出可能改页的写请求时立即推进版本，拦截更早开始的读取。当前动作保留原引用表用于后续核验，结束时按归属清理。发布、清空或无快照时完成可能改页的操作也推进版本。清理只有持有原版本时才生效。当前调用可沿用自己清理后的版本继续刷新。过期的标签列表不能覆盖地址、标题或释放该页，是否丢页由下一次持有当前版本的请求确认。已经由本次调用释放的标签保留原 `TAB_NOT_FOUND`。
- 在 CDP 派发、快照发布和动作刷新提交前检查版本。检测到冲突时停止，引用操作报 `STALE_REF`，其他页面操作报 `STALE_STATE`。旧快照读取即使在新快照被清空后也不能发布。最后一次异步检查之后，同步分配 Session 内唯一引用并提交。重新认领按上面的规则单独核对。鼠标和按键已按下时，配对的释放只检查连接与标签归属，避免新快照打断已发出的输入。版本检查不能撤销已发送的请求，不自动重试写操作。
- `agent/created`（串行 awaited）建立；`agent.ctx.effect` 清理；插件激活时遍历 `ctx.agents.list()` 给已存在 live Agent 补状态；key 必须用确切 Agent 对象。
- `turn/end` 清理：关闭未标记的 Session 自建 tab；claim 的用户 tab 只释放控制不关闭；`markDeliverable`/`markHandoff` 保留。`agent/disposed` 释放全部归属并 detach debugger；不关闭用户原 tab。
- 重启/恢复后旧状态全部作废；模型重新 list/claim。

### 9.3 工具调用审计 + 审批审计

- Host 通过 profile 的 `global.audit` 记录策略决策和快照失效证据，以 `sessionId`、`callId` 关联 `tool/result`。成功调用的页面信息来自工具的 `presentationMeta`。抛错的工具可能没有结果元数据，发现绑定的连接断开、标签页归属变化、快照失效或执行中发现旧引用时，Host 在清理后、抛出原错误前写入 `decision: error` 和原因码。预检拒绝使用 `deny`。两类记录都能携带失效标记。进入执行后的调试器连接和上传文件复查也在清理范围内。
- `tabs.claim` 记录标签管理决策。每次获准核对主帧时另记 `tabs.claim.verify`，使用相同 `callId`、目标 `tabId` 和 `decision: allow`，HTTP(S) 只记 origin，`about:blank` 省略 origin。它记录核对许可，不能证明读取成功，也不授予后续页面访问权。排队写入审计时按当时的站点策略、连接、归属和快照复核。若已撤权、封禁或仅有单次授权，不追加许可，不读主帧。写入后仍需检查当前策略，已记录的许可不能证明帧请求已发出。
- 走 `ctx.approval` 的调用另有 `approval/asked` 和 `approval/decided`。用同一调用的审计记录核对站点和动作，执行错误不增加授权交互次数。
- `ctx.userQuestions` 的四选项路径没有自动 approval 审计 → 必须自己写 grant 变更 + audit 条目。
- 默认保留 1000 条 / 30 天；`/chrome-sites clear-audit` 清除；/chrome-sites list 可见当前 grants/blocklist。

### 9.4 `/chrome-sites` 人类命令（`ctx.commands.register`，不经模型）

- `list`：显示 profile 的 site grants、allowAll、blocklist（以及最近 audit 摘要可选）。
- `revoke <origin>`：删除该 origin 的 grant。
- `block <origin>`：加入 blocklist（并从 grants 中移除）。
- `unblock <origin>`：移出 blocklist。
- `clear-audit`：清空审计。
- 接受 origin 规范化；非 http(s) origin → error；命令结果直接回 UI（`CommandResult` text）。

## 10. 里程碑与验收

详细场景见 [ticket 08 Answer](../../.scratch/dsh-chrome-bridge/issues/08-acceptance-milestones.md)。三个里程碑按顺序，每步独立验收：

| 里程碑 | 交付范围（必须可用） | 验收场景 |
|---|---|---|
| **M1 骨架 + 只读授权** | 扩展 + native host + UDS + Host bundle 的最短链路；`chrome_tabs`（list/claim/create 等）、`chrome_snapshot`（a11y/text）；四选项站点授权 + profile grants；blocklist/revoke `/chrome-sites`；子 Agent 无 `chrome_*`；`tool/result.meta` 基础审计 | S1；S3 的 blocklist/revoke；S4 的子 Agent 断言；S6 的连接失败基础 |
| **M2 日常交互 + 生命周期/审计/恢复** | `chrome_act` 全动作、`chrome_screenshot`、tab group/mark/turn 清理、多 Session 归属串行、`/chrome-sites` 完整、完整审计、S6 断连/重启 fail-closed；高风险工具仍未开放 | S2、S3 全、S4 全、S6 全 |
| **M3 高风险全开** | 五个高风险工具、popup 5 个 profile 级开关、每次 `ctx.approval`、CDP 白名单/禁止清单、上传/下载路径约束 | S5、与高风险相关的 S6 断言 |

**S1–S6 关键断言**（不得只靠目测）：

- S1：未授权前不得返回页面内容；四选项精确语义；`Allow once` 只一次；`Allow for this site` 持久到新 Session/重启；快照截断可证。
- S2：动作生效；一次一个动作；旧 ref → `STALE_REF`；新 origin 必须授权；页面上的“指令”文本不引起未授权动作。
- S3：`Decline` 零副作用；blocklist 命中 `POLICY_BLOCKED` 不弹出选项；all-sites 生效且可撤销；guard 不可翻盘。
- S4：跨 Session tab → `TAB_NOT_OWNED`；子 Agent 看不到工具；同 tab 写串行；turn 清理与 mark 规则成立。
- S5：五个开关默认 `CAPABILITY_DISABLED`；开开关后每次仍确认、拒绝零副作用；危险 CDP 命令仍被拒。
- S6：`CONNECTION_LOST` 等稳定错误；2s 一次重试后诊断；写不重放；旧绑定作废需 relist/reclaim；grant 保留；不假成功。 审批后执行前断连时，操作可能在检查归属时先报 `TAB_NOT_OWNED`。断连证据由 Host 审计提供。

**验收证据**：自动可重复脚本为主（本地 fixture + 可重跑断言）；扩展加载、权限提示、站点弹窗、approval 卡、popup 开关、Chrome 警告条 Cancel、重启等手工 UI 步骤要记录步骤/截图/日志。用户在场的步骤（Load unpacked、登录测试页、授权、popup 开关、Cancel、重启）不代点。

## 11. 实现前未核实项（PoC/实现时验证，非产品决定）

- DSH 0.3.0-rc.5 的 `tools/pre-execute` / `ctx.userQuestions` / `ctx.approval` / `ctx.storageDomain` / `ctx.commands` 真实运行行为；通用提问卡四选项的排版与 timeout；PTC 下嵌套工具调用是否都过同一 choke point。
- `ctx.tools.register` 的 `defineTool` 输出 schema、`output.presentationMeta`/`meta` 的落盘形式与 DSH 版本兼容。
- native host manifest 修改后 Chrome 是否需重启；macOS 下 host 可执行文件的 Gatekeeper/权限提示；Chrome 159 的 `chrome.debugger` 行为与警告条文案。
- Chrome 159 的 `chrome.debugger` 可用 domain / flat sessions 的实际行为；受限 frame/DevTools 抢占/OOPIF 的子 session 处理。
- `chrome.alarms` 最小周期（30s 文档有矛盾）、SW 生命周期/`connectNative` 重启重连、`onDetach(canceled_by_user)` 行为。
- 快照压缩算法（a11y 树→文本）、ref 与 DOM 变化的精确失效规则、token 开销的实际测量（尚无实测）。
- Safari? No: 仅 Chrome 159。Windows/Linux 未验证（且不在第一版范围）。
- 合规：Chrome Web Store 扩展使用许可/名称/图标；第三方开源组件需要保留的 NOTICE；实际打包前复核。

## 12. 决策追溯

| 决策 | 规格位置 | 来源 |
|---|---|---|
| Host-only bundle、`ctx.tools.register`、pre-execute/guard、userQuestions 四选项、approval 两选项、subagent 禁止、storageDomain | §4.2, §7.3–7.5, §9 | [01 DSH 接入与审批钩子调研](../../.scratch/dsh-chrome-bridge/issues/01-dsh-integration-hooks.md) |
| CDP 主干、26 domains、Chrome ≥125、native messaging 架构证据/限制 | §4.3–4.4, §5 | [02 自研 Chrome 扩展与本地桥方案调研](../../.scratch/dsh-chrome-bridge/issues/02-chrome-extension-bridge-options.md) |
| 主 Session 可见/子 Agent 不可见、共享 bridge/每 Session tab、重启 fail-closed、profile grant | §7.2–7.6, §9 | [03 DSH 接入形态与工具生命周期](../../.scratch/dsh-chrome-bridge/issues/03-dsh-integration-shape.md) |
| native messaging host + UDS、无 TCP/无配对码、allowed_origins、0600/0700、2s 重试一次、popup 最小状态 | §4.4–4.5, §5 | [04 本地桥传输、配对与安全](../../.scratch/dsh-chrome-bridge/issues/04-transport-pairing-security.md) |
| 默认核心开/高风险关、popup 5 开关、tab claim/新建与 Codex 清理、严格安全默认 | §4.3, §7.4–7.5, §8 | [05 扩展控制面与能力开关](../../.scratch/dsh-chrome-bridge/issues/05-control-surface-capabilities.md) |
| site origin、四选项语义、动作分级、`/chrome-sites`、审计 | §7, §9 | [06 站点授权与动作审批矩阵](../../.scratch/dsh-chrome-bridge/issues/06-site-action-approval-model.md) |
| 9 工具、a11y snapshot/短 ref、一次一动作、高风险始终注册、错误/重试 | §8 | [07 Agent 工具面与输出契约](../../.scratch/dsh-chrome-bridge/issues/07-agent-tool-surface.md) |
| 6 场景、3 里程碑、自动化 + 手工证据 | §10 | [08 验收场景与首个里程碑切分](../../.scratch/dsh-chrome-bridge/issues/08-acceptance-milestones.md) |

## 13. 参考

- [方案地图](../../.scratch/dsh-chrome-bridge/map.md)
- [Codex @Chrome 调研](../research/codex-chrome.md)、[Codex 本机架构证据](../research/codex-chrome-local-evidence.md)、[开源生态调研](../research/chrome-oss-landscape.md)
- [Chrome 扩展与桥方案调研](../research/chrome-extension-bridge-options.md)
- [DSH 接入与审批钩子调研](../research/dsh-integration-hooks.md)
- Chrome 官方：`chrome.debugger` / `nativeMessaging` / `permissions` / MV3 service worker 文档（见 research 02 §7 的全部一手链接）
