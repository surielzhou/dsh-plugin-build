# dsh-chrome — Status

- Last updated: 2026-12-25
- Stage: `Building`
- One-liner: 用自研 Chrome 扩展 + native messaging host + UDS + DSH Host-only bundle，为 DSH 做 Codex `@Chrome` 式浏览器能力；M1/M2 首轮完成，M3 首批（history/eval/cdp + capability/approval 门）已落地。
- Iteration owner: 当前会话（lead），2026-12-24 起
- Wayfinder map: [.scratch/dsh-chrome-bridge/map.md](.scratch/dsh-chrome-bridge/map.md)

## Current

- M3 首批已实现：`chrome_history`、`chrome_eval`、`chrome_cdp`（始终注册）；Host 读取扩展 popup 的 5 个能力开关，关闭时 `CAPABILITY_DISABLED`，启用后每次调用 `ctx.approval`；CDP allowlist + cookie/storage/target 永远拒绝；`history.query` 扩展方法。
- 下一步：真实审批 UI/启用路径验收、`chrome_upload`/`chrome_download`，以及 M1/M2 的人工交互验收与 S6 剩余场景。

## Done

- [x] Wayfinder 与可开工规格（01–09 全部 resolved；[dsh-chrome-bridge.md](docs/specs/dsh-chrome-bridge.md) 396 行已获评审）— 历史详见 git 与 [map.md](.scratch/dsh-chrome-bridge/map.md)
- [x] **M1 Host 插件**（`index.js` + `lib/`）：
  - [x] `BridgeServer` UDS 服务：`$DSH_HOME/chrome-bridge/run/<uuid>.sock`（目录 0700、socket 0600）、`current.json` 0600、单实例检测、stop 清理
  - [x] 帧协议（4B LE 长度 + JSON）、`bridge.hello`（protocol=1）、请求/响应/错误信封、超时/取消、`NOT_CONNECTED` / `CONNECTION_LOST`
  - [x] `chrome_tabs` 8 个 action + 每 Session tab 归属；`chrome_snapshot`（a11y 压缩 / text，默认 12000 字符、400 节点，`truncated`）
  - [x] 站点 origin 四选项 `userQuestions.ask` 路径（120s 超时 fail-closed）、blocklist、`Allow for this site` / `Allow for all sites` 持久 grant
  - [x] `/chrome-sites` 注册：list / revoke / revoke-all / block / unblock / clear-audit
  - [x] profile 级 `storageDomain` state（`dsh_chrome_bridge_<hash>`）：siteGrants / allowAllSites / blockedOrigins / audit 环；读时校验
  - [x] 子 Agent 隐藏/拒绝（`agent/created` restrict + `tools/pre-execute` + `tools/guard`）
  - [x] 基础审计落盘；`ctx.systemPrompt` 提示页面内容不可信
  - [x] `Config`（schemastery，默认值按规格第 6 节）
- [x] **Chrome MV3 扩展**（`extension/`）：固定扩展 ID `dbifanpjngcfifjelbcmjhcebaajoklp`；native host 连接、hello、tabs.create/activate/close/group、debugger.attach/detach/cdp（`Accessibility.getFullAXTree` / `Runtime.evaluate`）、Chrome WS/重连 alarm、popup 状态 + 重连 + Resume + 5 个能力开关（`history`/`upload`/`download`/`eval`/`cdp`，默认关；history/eval/cdp 已接入 Host）
- [x] **Native host**（`native-host/dsh-chrome-host.py`）：stdin/stdout 4B LE 帧 ↔ UDS 双向转发、socket 断开时退出让 Chrome 重连
- [x] **安装辅助**（`scripts/setup_macos.py`）：计算扩展 ID、可重复写 Chrome NativeMessagingHosts manifest（本机已成功执行）
- [x] 本地测试：`test/snapshot-and-sites.test.mjs`、`test/bridge-roundtrip.test.mjs`、`test/fixtures/`
- [x] 文档：README（功能/安装/配置）、`docs/DETAIL.md`、`locale/{en,zh}.json`、原创 `icon.svg`、`cordis.patch.yml`
- [x] 本机真实加载：`install_bundle` → `set_plugin include:dsh-chrome enabled=true` → `application: applied`；Chrome 以 Load unpacked 加载扩展、popup/连接状态正常
- [x] **M2 首轮（交互 + 截图 + lifecycle 开始）**：
  - [x] `chrome_act` 单动作全集：`navigate` / `back` / `forward` / `reload` / `click` / `type` / `select` / `scroll` / `key` / `wait`（`wait` 支持 `ms` 与文本 `for`）；`lib/act.js`
  - [x] ref 契约：每次快照 ref 单调递增（e1…不重用）；新快照/任何 mutating action/reload/导航后旧 ref → `STALE_REF`；无 snapshot 时不弹授权直接拒绝
  - [x] 显式 `navigate`/`back`/`forward` 的目标 origin 在动作前过授权；只允许 `http(s)`/`about:blank`，其他 scheme `TAB_RESTRICTED`
  - [x] `chrome_screenshot`：viewport / fullPage PNG → DSH attachment 图像附件 + 元数据；pre-execute 按当前 tab origin 授权并审计
  - [x] 同 tab `chrome_act` 入队串行（`withTabActionQueue`）；`agent/turn-stopping` 清理未标记的 Session 自建 tab，claimed 用户 tab 只释放归属
  - [x] 新 fixture `controls.html` 与 `test/act-helpers.test.mjs`；Host `Config` 的 `timeouts.screenshotMs` 已接入截图
  - [x] `click` 在授权当前 origin 后解析 anchor `href`，目标 origin 不同时先走同一四选项授权；`policyContext.origins` 让 guard 检查全部已授权 origin
  - [x] 真实 subagent 检查（`chrome-visibility-check`）：工具清单 `VISIBLE: no` / `CHROME_TOOLS_ABSENT`，未调用浏览器
- [x] **S6 断连基础**：
  - [x] `BridgeServer.onConnectionClosed` 在 ready 连接断开时触发 Host 清空所有 Session 的 tab/ref 归属（`activeStates`/`tabOwners`/`tabActionQueues`），旧绑定作废
  - [x] 扩展断连后 2 秒快速重试一次（`QUICK_RETRY_DELAY_MS=2000`, limit 1），之后回落 30s alarm；连上后计数清零
  - [x] 真实测试：kill 当前 native host → 约 3s 后出现新 host → 旧 tab（已生成所有权）在 `chrome_tabs list` 中变为未归属；重新 claim 后 `chrome_act wait` 成功
- [x] **M3 首批（capability gate + approval + history/eval/CDP）**：
  - [x] 能力通道：`bridge.hello` 的 `state.capabilitySwitches` + 扩展 `capabilities` 事件 → `BridgeServer.getCapabilities()`；未知/缺失一律 false（默认关）
  - [x] 高风险 pre-execute：capability 关闭 → `CAPABILITY_DISABLED`；无连接 → `NOT_CONNECTED`；启用后每次 `ctx.approval.request`，只有 `allowed-once` 继续（rejected/unavailable → `APPROVAL_DENIED`，cancelled → `CANCELLED`）；审批通过后仍需 blocklist 检查与当前站点授权
  - [x] `chrome_history`（extension `history.query` + Host 工具，query/from/to/maxResults bounded 1–100，默认 20）
  - [x] `chrome_eval`（Runtime.evaluate，awaitPromise/returnByValue，结果 bounded 12k，执行后 refs 失效）
  - [x] `chrome_cdp`（单条 CDP，sessionId 可选，结果 bounded 12k，执行后 refs 失效）；`lib/cdp-policy.js` allowlist + cookie/storage/target 危险方法永远拒绝
  - [x] 真实 popup 操作：History 开关 0→1 后 Host 从 `CAPABILITY_DISABLED` 变为通过能力检查（无效参数立即 `INVALID_ARGS`），再切回 0 后重新 `CAPABILITY_DISABLED`

## Next

1. **M1/M2 交互验收补齐**（需要用户在场，不代点）：
   - 未授权 origin 的真实四选项 UI：Allow once 仅一次、Allow for this site 跨 Session 持久、Decline 零副作用
   - 实际输入 `/chrome-sites list|revoke|revoke-all|block|unblock|clear-audit`，确认命令输出与 guard 不可翻盘（blocklist/allowAll 策略分支已用状态种子验证）
   - 同 tab 并发调用串行实测（单次队列烟测已过；并发发射未做）
2. **M2 收尾**：
   - S6 剩余：Chrome 重启 / DSH 重启、写不重放、旧 grant 保留（native host kill、2s 快速重试、旧 tab/ref 绑定作废、pending `CONNECTION_LOST` 已完成并实测）
   - 多 Session 归属/清理与完整 `/chrome-sites` 审计验收
   - 可选加固：页面 JS 触发的跨 origin 跳转在动作前预检（显式 navigate/history 与 click 的 anchor href 已预检；其余新 origin 在下次读取前重新授权）
3. **M3 收尾**：
   - 真实审批 UI 验收：启用 history/eval/cdp 后每次 `ctx.approval` 的允许/拒绝路径（拒绝零副作用）；`chrome_history` 实际返回条目、`chrome_eval` 实际求值、`chrome_cdp` 通过白名单
   - 实现 `chrome_upload`（绝对路径、审批显示路径）与 `chrome_download`（桥管理目录、不任意落盘）
4. 通过后把 Stage 推进到 `Testing` / `Usable`（仅限已验收范围）

## Blockers / Decisions needed

- 无外部阻塞，无待产品决定项（规格已定稿）。
- 交互式授权与命令的实际 UI 验证需要用户可交互的 DSH Session；本会话的 CUA 对 DSH 窗口授权超时，未继续操作 DSH GUI。子 Agent 不可见性已真实验证。

## Verification

### 已运行并通过（2026-12-25）

- JS 语法：`ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --check` 覆盖 `index.js`、`lib/*.js`、`extension/background.js`、`extension/popup.js`；Python：`python3 -m py_compile` 覆盖 native host 与 setup 脚本；所有 JSON 合法。
- 扩展 ID 重算：`python3 scripts/setup_macos.py --print-id` → `dbifanpjngcfifjelbcmjhcebaajoklp`，与 `chrome://extensions` 加载的扩展一致；popup 出现。
- 单测：`test/snapshot-and-sites.test.mjs` → `SNAPSHOT_AND_SITES_OK`（origin 规范化、fs 限制、截断、ref 生成、startRef 单调）；`test/act-helpers.test.mjs` → `ACT_HELPERS_OK`（modifier 归一化/位掩码、key 映射、mutating 集合）；`test/m3-helpers.test.mjs` → `M3_HELPERS_OK`（CDP allow/deny、bounded JSON）；`test/bridge-roundtrip.test.mjs` → `HELLO_OK / STATE_GET_OK / POINTER_OK 600 / CAPABILITIES_OK / PENDING_CONNECTION_LOST_OK / STOP_CLEANUP_OK`（含 hello 能力状态、capabilities 事件、连接断开 pending 与 callback）。
- `scripts/setup_macos.py` 成功写入 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.deepseek.dsh_chrome.json`（300 bytes，allowed_origins 仅固定扩展 ID）。
- **真实 DSH 加载**：`plugin_manager install_bundle`（之后修订）→ `set_plugin include:dsh-chrome enabled=true` → `{"application":"applied","warnings":[]}`；`plugin_manager list_plugins` 中 `include:dsh-chrome` 已启用；工具列表出现 `chrome_tabs` / `chrome_snapshot` / `chrome_act` / `chrome_screenshot` / `chrome_history` / `chrome_eval` / `chrome_cdp`。
- **真实子 Agent 工具可见性**：启动 subagent `chrome-visibility-check`（未参与开发、只读检查）；其工具清单不含 `chrome_tabs` / `chrome_snapshot` / `chrome_act` / `chrome_screenshot`，返回 `VISIBLE: no` / `CHROME_TOOLS_ABSENT`，未调用任何浏览器工具。
- **真实 Chrome 桥接**：Chrome 159 从 `chrome://extensions` 加载 `extension/` 后扩展自动连接；通过工具调用 `chrome_tabs list` 返回真实 Chrome 标签页；`chrome_tabs create` 创建测试 tab；`claim/release/activate/group/mark/close` 均返回成功。
- **真实快照**：对约 `about:blank` 和本地 `http://127.0.0.1:59321/`（`test/fixtures/`，本地 http.server）执行 `chrome_snapshot`；`mode:"ax"` 返回含 `[eN] role name` 的压缩树，`mode:"text"` 返回可见文本；`maxChars:500` 时同时验证 AX 与 text 截断并出现 `truncated` 提示。debugger attach / `Accessibility.getFullAXTree` / `Runtime.evaluate` 实际走通。
- **storageDomain 持久化**：profile 生成 `~/.dsh/storages/dsh_chrome_bridge_074ab9a96b6cfb65.json`（0600）；读取/写入 state 成功，审计条目可见（包含 `chrome_tabs list/claim` 与 `chrome_snapshot` 的 origin/决策）。
- **Config schema**：`cordis_inspect Config.listConfigs entry="include:dsh-chrome"` 可见完整 JSON Schema与默认值（snapshot 12000/400、timeouts、approvalTimeoutMs 120000、audit、connection）；插件以默认配置成功激活。
- **Host 重载/扩展重载**：`set_plugin` 重新组合时 bridge 生成新 socket；通过 `chrome://extensions` 卡片“重新加载”重载扩展后立即连上新 bridge；旧 Agent 的内存 tab 归属失效（模型需重新 claim）。
- **M3 capability gate 真实验证（2026-12-25 第六轮，真实 Chrome + 真实 popup 点击）**：
  - 重载 Host 与扩展（含 `history.query`）后，扩展 popup 显示 `已连接（Connected）`，5 个能力开关均为 0。
  - 能力关闭时：`chrome_history {maxResults:5}`、`chrome_eval {expression:"1+1"}`、`chrome_cdp {method:"Runtime.evaluate", ...}` 均在 pre-execute 立即返回 `Chrome capability "<name>" is disabled...`（`CAPABILITY_DISABLED`），未到达审批/浏览器操作。
  - 用 CUA 在真实 popup 把「浏览历史」从 0 切到 1；Host 收到扩展 capabilities 事件后，`chrome_history {maxResults:0}` 不再返回 CAPABILITY_DISABLED，而是经过能力门后在参数校验返回 `maxResults must be a positive integer`（`INVALID_ARGS`）。把开关切回 0 后，`chrome_history {maxResults:5}` 又回到 `CAPABILITY_DISABLED`。
  - `ctx.approval` 的真实允许/拒绝路径、启用后的 `chrome_history` 实际查询、`chrome_eval` 实际求值、`chrome_cdp` 白名单命令实际执行尚未运行（均需用户在场确认）；测试后开关已恢复全关。
- **M2 `chrome_act` 真实 Chrome 回环（2026-12-25 第二轮，fixture + 本地 http.server + 测试种子 grant）**：
  - `type` clear「Alice」→ snapshot `textbox "Name" = "Alice"`；`click e19` → text 模式出现 `Hello, Alice`；type 后旧 ref `e7` 立即 `STALE_REF`；新快照 refs 从 e12…、下一次 e24…（单调，不重用）。
  - `select e4 ["green"]` → `selected:["green"]`，页面 text `color:green`；`type e24 clear:true "Bob"` + `key Enter` → 页面 text `enter:Bob`。
  - `wait {ms:50}`、`wait {for:"Bottom marker"}`（matched true）、`scroll {deltaY:800}` / `-10000` 均成功。
  - `reload` 重置表单状态；`navigate .../second.html` → title「Second page」；`back` → controls 页；`forward` → second 页；`navigate chrome://settings` 在 pre-execute 被 `TAB_RESTRICTED` 拒绝（未导航）；省略 tabId 的 `wait` 使用 Session active tab。
  - `chrome_screenshot` viewport 与 `fullPage:true` 均返回 DSH ImageBlock 附件（实测 2925×1433、全页 1777×2359，预览可见内容且含 Bottom marker）；审计记录显示 `act.*`/`screenshot` 的 allow/deny。
  - turn-stopping 清理已通过跨轮实测（见下）；同 tab 写入队列已实现、单次烟测通过但未做并发发射测试；`navigate` 目标新 origin 的拒/批准路径同样需用户在场验证（本轮继续用测试种子 grant）。
- **S6 断连/2s 重试/旧绑定作废（2026-12-25 第三轮，真实 Chrome）**：
  - 测试前通过 `chrome_tabs create` 创建 about:blank（tabId 1718405417，归属当前 Session）；`kill -TERM` native host PID 85445 后约 3s 出现新 host PID 85475（扩展 2s quick retry 生效）。
  - 重连后 `chrome_tabs list` 仍列出该 tab 但不再显示归属（Host 的 `onConnectionClosed` 已清空 Session tab/ref 绑定）；随后 `chrome_tabs claim` 成功、`chrome_act wait {ms:5}` 成功，证明 fail-closed 后重新 list/claim 可用。
- **turn-stopping 跨轮清理（2026-12-25 第五轮，真实 Chrome）**：
  - 上一回合在新窗口 18937 创建三个 about:blank：A 起 `1718405438`（created 未标记）、B `1718405442`（created + `mark deliverable`）、C `1718405445`（release 后 claim，模拟用户 tab）。
  - 本回合 `chrome_tabs list`：A 已不在列表（turn-stopping 自动关闭）；B 仍在且仍带 `* ... [owned by this Session]`（mark 保留）；C 仍在但无归属（claimed 用户 tab 只释放控制不关闭）。
  - 随后手动 close B、claim+close C，并关闭测试窗口 18937；用户原窗口 15 个标签页保持，未受影响。
- **click 目标预检 + S3 策略分支（2026-12-25 第四轮，真实 Chrome + 测试状态种子）**：
  - `click` button（e7）→ `Hello, guest`；新快照后 `click` anchor `Go to page 2`（e19）经 anchor `href` 预检后导航到 `.../second.html`（「Second page」），结果 URL/标题正确。
  - 种子 `blockedOrigins=["http://127.0.0.1:59321"]` 并重载后，`chrome_snapshot` 立即返回 `Error: Site ... is blocked by /chrome-sites.`（未出现授权停留）；审计记录 `decision: deny, reasonCode: POLICY_BLOCKED`。
  - 种子 `allowAllSites=true`、无逐站点 grant 并重载后，`chrome_snapshot` 直接成功；说明 `Allow for all sites` 的放行分支生效。测试后已清除。
  - `revoke-all` 的 command 层尚未在真实 GUI 输入验证；`store.revokeAllSites()` 已加。
- **已清理**：fixture 服务器已停止，Chrome 测试 tab 与本次新建的 Chrome 窗口已关闭，`/tmp` 测试文件已删除；用户原窗口 15 个标签页保持；profile 中测试用 site grant/blocklist/allowAll 已清除并重载；popup 能力开关已恢复全关。当前审计有 17 条正常测试/拒绝记录（chrome_tabs、chrome_snapshot、高风险 capability/参数拒绝等，无页面内容）。

### 未验证 / 限制（写入 STATUS 以免误报）

- **未在真实 UI 中选择过四选项授权**：为了验证“已授权 → snapshot”路径，直接向 profile state JSON 写入了 `http://127.0.0.1:59321` 的测试 grant 后重载插件；`userQuestions.ask` 的实际弹卡、标签精确匹配、Allow once/Decline 语义及超时路径**未端到端运行**。
- **`/chrome-sites` 的实际输入与命令输出未在 DSH GUI 执行**；handler 代码已注册但 `commands.register` 后的真实调用未验证；blocklist 与 allowAll 的放行/拒绝分支已用状态种子 + 重载验证，但 command 的 revoke/block/unblock/revoke-all 交互和 guard 被后续 listener 翻盘场景未端到端测试。
- **S6 剩余未验收**：Chrome 重启 / DSH 重启、写不重放、旧 grant 保留、扩展 reload 之外的浏览器重启场景。已实测 native host kill → 2s 快速重试 → 重连 → 旧 tab 归属作废 → 重新 claim；单测覆盖断连时 pending request → `CONNECTION_LOST` 与 `onConnectionClosed` 回调。
- **M3 尚未完成/未验证**：已注册 `chrome_history`、`chrome_eval`、`chrome_cdp`（capability 关闭路径与 popup 开关传播已实测）；`ctx.approval` 的实际允许/拒绝 UI、启用后 history 实际查询、eval 实际求值、CDP 白名单命令实际执行均未运行；`chrome_upload`、`chrome_download` 与对应开关尚未实现。`agent/turn-stopping` 清理已跨轮实测；per-tab 动作队列已实现并做单次烟测，但未做并发发射测试。
- **已知边界**：显式 navigate/back/forward 与 click 的 anchor `href` 已在动作前预检目标 origin；只由页面 JS 触发的跨 origin 跳转尚未预解析（新 origin 在下次 snapshot/act 前重新授权，当前不会自动返回正文）。`wait.for` 是对标题/可见文本的文本匹配（规格未细化）。
- **Config 的覆盖值**未实际通过 loader settings 改写验证；只验证了默认 schema 加载（插件能激活）和参数路径（`maxChars` 传入有效）。
- `zod` 依赖：本地 checkout 通过 pnpm link 安装时无法解析独立 `node_modules` 中的 `zod`（`ERR_MODULE_NOT_FOUND`）；已移除 zod 依赖，改用 `storageDomain` + 本地 schema-shaped validator（store.js 注释说明）。若未来发布为 registry 包可再评估恢复 zod 类型。
- Chrome 侧自动测试来源是 CUA 实际加载扩展（本机 Chrome，新建窗口）；用户原有标签页未被导航/关闭。
