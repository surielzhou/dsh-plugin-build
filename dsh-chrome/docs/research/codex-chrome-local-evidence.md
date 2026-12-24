# Codex `@Chrome` 本机架构证据（2026-12-25 只读检查）

> 为什么有这份笔记：用户要求“参考 Codex 先”来回答 [ticket 04](../../.scratch/dsh-chrome-bridge/issues/04-transport-pairing-security.md) 的四个问题。公开文档没有讲内部传输；以下是对**本机已安装的 Codex Chrome 插件 26.1218.51550（Proprietary）** 的只读观察，不修改任何东西、未做运行实验。
>
> 注意：这是“本机安装版 + 官方插件文档”的观察，不是 OpenAI 的公开规范；未核实项见末尾。不要把这里的推断当官方承诺。

## TL;DR

- **传输是 B：native messaging host，不是 TCP/WebSocket。**
  `Chrome 扩展 → Chrome native messaging（stdio）→ native host（Rust 可执行文件 “ChatGPT for Chrome”）→ Unix domain socket → ChatGPT/Codex app`。
  本机有 `NativeMessagingHosts/com.openai.codexextension.json`（`type: "stdio"`、`allowed_origins` 固定两个扩展 ID）；native host 进程由 Chrome 拉起（argv 带 `chrome-extension://<extension-id>/`），打开 `/tmp/codex-browser-use/<uuid>.sock` 的 UDS，并持有 stdio 管道。
- **没有用户可见的 6 位配对码 / Allow 配对步骤**。公开 UX 是：在 app 的 Computer Use 里 Install → Chrome 安装扩展 → 确认显示 Connected → `@Chrome`。本机可见的信任基础是 Chrome native messaging 的 `allowed_origins`（+ Chrome Web Store 签名的固定扩展 ID）、用户独占 socket/同用户信任边界；**没有观察到 WS server、固定端口或配对码**。
- **没有 TCP 端口要选。** 身份靠扩展 ID（native host manifest `allowed_origins`）与每个扩展实例的 `browserId`（`metadata.extensionInstanceId`）；同一机器多个 socket 并存（每个 host/连接一个 UDS）。
- **连接恢复**：官方插件文档要求会话内第一次 extension 调用失败后等 2 秒重试一次（如 list open tabs），仍失败就走诊断（浏览器是否运行 / 扩展是否安装启用 / native host manifest）；通信仍失败就让用户从插件 UI 重新安装，**不脚本化修复、不绕过扩展用 AppleScript**。错误明确说 “disconnected” 时要重新获取 browser 和 tabs，不能沿用旧绑定。没有发现自动重放写操作的描述。

## 证据（本机只读）

### 1. Native messaging host manifest

路径：`~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.openai.codexextension.json`

- `"name": "com.openai.codexextension"`
- `"type": "stdio"`
- `"description": "ChatGPT browser native messaging host"`
- `"allowed_origins"`：`chrome-extension://hehggadaopoacecdllhhajmbjkdcmajg/`（Chrome/Edge 的 ChatGPT 扩展）与 `chrome-extension://odlomjlbamekndcpllcnffbgeohgkmjh/`（Edge 商店 ID），**只有两个固定扩展 ID，没有通配**。
- `"path": "/Users/.../.codex/plugins/cache/openai-bundled/chrome/latest/extension-host/macos/arm64/ChatGPT for Chrome"`

插件目录 `~/.codex/plugins/cache/openai-bundled/chrome/26.1218.51550/` 的 `.codex-plugin/plugin.json` 显示 `version: 26.1218.51550`、`license: Proprietary`，描述它适用于需要用户现有 Chrome 状态（tabs、logged-in sessions、cookies、extensions）的任务。

### 2. 进程与 socket

- `ps` 观察到 native host 进程的命令行参数包含 `chrome-extension://hehggadaopoacecdllhhajmbjkdcmajg/`；父进程是 Chrome。→ Chrome 通过 native messaging 启动 host，并把扩展 origin 作为参数传入。
- 对该 pid 的 `lsof -U`：持有 `/tmp/codex-browser-use/<uuid>.sock` 的 Unix socket（同一 socket 多个 fd），以及 stdin/stdout 的 PIPE。
- `/tmp/codex-browser-use/` 目录本身是 sticky world-writable（`drwxrwxrwt`），里面并存多个 `.sock`；其中当前 host 连接的 `.sock` 是 `srw-------`（0600，所有者当前用户）。
- host 二进制（Mach-O arm64，Rust）里可见字符串：`/tmp/codex-browser-use`、`extension-host: socket path missing or replaced, exiting`、`extension-host: stdin read failed; exiting`、`extension-host: stdout write failed; exiting`、`JSON-RPC 2.0`。→ stdio 是 native messaging 的通道，UDS 是 host ↔ app 的通道。

> **对 DSH 的建议**：可以照 Codex 的组件顺序（扩展 ↔ native host ↔ UDS ↔ Host 插件），但**不要把 socket 目录照抄成 `/tmp` 下的 world-writable 目录**；DSH 应放到 user-only 目录（如 `$DSH_HOME/chrome-bridge/run/`，目录 0700、socket 0600），并自行清理 stale socket。这是有意比 Codex 更强的一处。

### 3. 浏览器身份与 tab 归属

插件文档 `docs/tab-claiming-chrome.md`：

- `@` 提及的 tab 链接带 `browserId=...&tabId=...&title=...&url=...`；
- 通过 `agent.browsers.list()` 选择 `extension` 类型浏览器，要求 `metadata.extensionInstanceId` 精确等于 `browserId`；
- `mentionedBrowser.user.openTabs()` 找到精确匹配的 tab，再 `claimTab(tab)`；`claimTab` 不移动 tab 到 agent tab group；
- 明确：不要假设上一轮的 browser binding 还在；browser 或 tab 不在/变了就报告不可用，不静默改选别的 tab。

→ 每个扩展实例（每个 Chrome profile）有自己的 `browserId`；不能只靠 tabId（重启后会重用）。

### 4. 官方插件文档对连接恢复/诊断的要求

`docs/chrome-troubleshooting.md`：

- “On the first extension-backed browser task in a session, try a lightweight browser-client call such as listing open tabs. If it fails, wait two seconds and retry that call once. Any non-error response means the extension is working.”
- 仍失败时按顺序诊断：浏览器是否安装/运行 → 扩展是否安装且启用 → native host manifest 是否缺失/无效 → 若检查都通过，请用户允许后打开一个浏览器窗口再重试一次 → 仍然失败让用户从插件 UI 重新安装 Browser plugin。
- “Do not install or repair the native host yourself.” “Never … another scripting substitute.”

`docs/browser-troubleshooting.md`：

- “If an error explicitly reports that the selected browser disconnected, obtain a fresh browser and fresh tabs, then read that fresh browser’s complete documentation.”
- 空 tab 列表不是断连证据，但不要假设旧绑定还在。

`docs/browser-safety.md` / `docs/confirmations.md`：页面内容是不可信数据；读 vs 传输敏感数据区分；敏感动作需确认。这些是给 Agent 的策略文档（不是 native 传输层的 UI）。

## 按 Codex 方案回看 ticket 04 的四问

1. **传输方式 → 选 B（native messaging host）+ UDS，不用 loopback WebSocket**：扩展声明 `nativeMessaging`；Chrome 启动一个 `stdio` native host（manifest `allowed_origins` 只含我们的固定扩展 ID）；host 通过 `$DSH_HOME/chrome-bridge/run/<id>.sock`（0600）与 DSH Host 插件通信，stdin/stdout 遵循 Chrome native messaging 的 4 字节长度+JSON 帧。bridge 不再监听 TCP；端口/端口扫描问题消失。
2. **配对与认证 → 不做 6 位码配对**：信任来自 Chrome 强制的 `allowed_origins` + 固定扩展 ID（unpacked 需用 manifest `key` 固定 ID，或 store 签名）+ 用户独占的 UDS 目录/socket（0700/0600）+ 同用户信任边界。扩展安装后即连接，无 Allow 码 UI；可保留 popup 的“Connected / Pause / Forget”最小控制。**不再需要 ECDSA P-256 + 6 位比对码**（那是 WebSocket 方案为防本机其他进程接入而设；Codex 的 native messaging 方案用 Chrome 的 allowed_origins 取代它）。
3. **端口、身份与多实例 → 没有 TCP 端口**：每个 native host 连接一个 UDS（`run/<session-or-connection-id>.sock`，host ↔ bridge；host 已被 Chrome 按 `allowed_origins` 启动）；`browserId` 用扩展实例 ID（每 Chrome profile 一个 `extensionInstanceId`），DSH 的 tab 身份仍是 `(browserId, tabId)`。并发多 profile/多 host 通过多个 socket 区分；不要共享身份文件。DSH 自己负责清理 stale socket 并在 host 退出时回收。
4. **恢复与最小状态 → 采用 Codex 的“一次重试 + 明确诊断 + 新绑定”**：
   - 每 Session 第一次 extension-backed 调用做轻量调用（list tabs）；非错误即视为连接可用；失败等 2s 只重试一次；
   - 仍失败走诊断链（Chrome 运行 / 扩展已装且启用 / native host manifest 有效），错误给可操作的下一步；重装插件由用户从 DSH/插件 UI 做，不脚本化修补；
   - 错误明确 `disconnected` → 丢弃旧 browser/tab 绑定，重新取 browser/id 与 tabs；
   - 不自动重放未确认的写操作；
   - 最小状态 UI：扩展 popup 显示 Connected / Paused / Stop（以及可选的 Forget）；DSH 侧仅工具错误 + 诊断信息（首版不做 @ 提及/管理页）。不再有 6 位码/Allow 配对页。

## 未核实（别当结论）

- Codex host ↔ app 的 UDS JSON-RPC 具体方法/schema、是否还有额外 session token/认证、是否每个 socket 对应一个 session 或 host；以上只由字符串、lsof、公开插件文档推断。
- host 的自动重连/后台重启策略、浏览器崩溃后的确切行为；Codex 官方文档只给了上面的重试/诊断口径。
- 扩展侧 manifest 的完整权限列表（我们没读 Chrome 扩展安装目录；官方商店权限提示来自公开文档）。
- 未检查 Windows/Linux 的 Codex 安装；路径只验证了本机 macOS arm64。
- `/tmp/codex-browser-use` 下部分 `.sock` 的权限是 0755，原因未知（是否陈旧/不同版本/不同用途未确认）；我们建议 DSH 自己用 0700/0600。
- 这是对 Codex 本机安装的静态度量，不构成对 OpenAI 实现的完整逆向；后续可能有变化。

## 参考

- 本机：`~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.openai.codexextension.json`
- 本机：`~/.codex/plugins/cache/openai-bundled/chrome/26.1218.51550/` 的 `docs/chrome-troubleshooting.md`、`docs/browser-troubleshooting.md`、`docs/tab-claiming-chrome.md`、`docs/browser-safety.md`、`docs/confirmations.md`、`.codex-plugin/plugin.json`
- 前一份公开来源笔记：[codex-chrome.md](./codex-chrome.md)；开源调研：[chrome-extension-bridge-options.md](./chrome-extension-bridge-options.md)（其 4.0 的默认是 WebSocket，本笔记按用户“参考 Codex”改为 native messaging 路线）
