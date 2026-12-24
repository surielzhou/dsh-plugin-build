# 本地桥传输、配对与安全

Type: grilling
Status: resolved
Blocked by: 02

## Question

基于 [自研 Chrome 扩展与本地桥方案调研](02-chrome-extension-bridge-options.md) 的结论，确定扩展 ↔ 本机桥的传输与安全握手：

- 用 native messaging host 还是 loopback WebSocket/HTTP（还是混合）？端口怎么选、只绑 loopback、启动顺序、谁先启动谁？
- 扩展与桥怎么配对与认证：配对码、token 生成/存储/过期/撤销、Origin/Host 校验、防本机其他进程/网页冒充；用户如何重新配对或卸载？
- 多 Chrome profile、多窗口、Chrome 重启、MV3 service worker 休眠、桥重启/DSH 重启后的连接恢复与状态展示（不做 @ 提及/管理 UI 时，最小可观测状态是什么）。
- 明确必须写进 spec 的握手协议、状态码/错误语义、网络边界与安装/升级步骤。

请给出推荐方案并让用户确认。

## Answer

用户要求“参考 Codex 先”。对已安装的 Codex Chrome 插件 26.1218.51550 做只读检查后确认：Codex 走 **native messaging host + Unix domain socket**，不是 TCP/WebSocket（证据见 [codex-chrome-local-evidence.md](../../../docs/research/codex-chrome-local-evidence.md)）。据此定稿：

1. **传输：native messaging host（Codex 式，取代最初推荐的 WebSocket）**
   - 扩展声明 `nativeMessaging`；Chrome 按 `NativeMessagingHosts/com.deepseek.dsh_chrome.json`（`type: "stdio"`、`allowed_origins` 只含固定扩展 ID）启动 native host。
   - 扩展 ↔ host 走 Chrome native messaging 的 stdio 帧；host ↔ DSH Host 插件走 user-only Unix domain socket：`$DSH_HOME/chrome-bridge/run/<connection-id>.sock`，目录 0700、socket 0600；**不监听 TCP 端口、不用 WebSocket、没有端口扫描**。
   - 不照抄 Codex 放在 world-writable `/tmp/codex-browser-use` 的目录；DSH 用私有目录并清理 stale socket。
2. **配对与认证：不做 6 位码 / ECDSA 配对**
   - 信任来自 Chrome 强制的 `allowed_origins` + 固定扩展 ID（unpacked 用 manifest `key` 固定 ID，正式分发包由商店签名）+ 用户独占 UDS（0700/0600）+ 同用户信任边界。
   - 首次安装即可用，无配对码/Allow 页；扩展 popup 保留最小 `Connected / Pause / Forget` 状态控制。不实现已放弃的 WebSocket 配对协议。
3. **端口、身份与多实例：无端口**
   - 每个 host↔bridge 连接一个 UDS；`browserId` 取每个 Chrome profile/扩展实例的 `extensionInstanceId`，tab 身份为 `(browserId, tabId)`，浏览器/标签重启后 tabId 不可复用为持久身份。
   - 多 profile、多连接以独立 socket/browserId 并存；host 退出/DSH 重启时回收旧 socket，不能把旧绑定当仍有效。
4. **恢复与最小状态：Codex 的“一次重试 + 诊断 + 新绑定”**
   - 每个 Session 第一次浏览器调用做轻量调用（如 list open tabs）；失败等 2 秒只重试一次；仍失败按序诊断（Chrome 运行 → 扩展已装且启用 → native host manifest 有效）并给可操作的下一步；需要修 native host 时由用户/安装器重做，不脚本化修补。
   - 报错明确 disconnected → 丢弃旧 browser/tab 绑定，重新取 browser 与 tabs；不自动重放未确认的写操作。
   - 最小 UI 放扩展 popup（Connected / Paused / Stop / Forget）；DSH 侧只做结构化错误与诊断，首版不做 `@Chrome` 提及/管理页。

安装/卸载契约：扩展先以 unpacked（配 manifest `key` 固定 ID）加载；DSH 安装器写 native host manifest 到浏览器对应目录、绝对路径指向 DSH bundle 内的 host 可执行文件；卸载时移除 manifest、socket 与 identity 状态。细节与未核实项见研究笔记。
