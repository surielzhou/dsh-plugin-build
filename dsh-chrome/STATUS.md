# dsh-chrome — Status

- Last updated: 2026-12-25
- Stage: `Building`
- One-liner: 用自研 Chrome 扩展 + native messaging host + UDS + DSH Host-only bundle，为 DSH 做 Codex `@Chrome` 式浏览器能力；M1 首轮实现已落地并在验收中。
- Iteration owner: 当前会话（lead），2026-12-24 起
- Wayfinder map: [.scratch/dsh-chrome-bridge/map.md](.scratch/dsh-chrome-bridge/map.md)

## Current

- M1（骨架 + 只读授权）首轮实现完成：代码、bundle 安装、真实 Chrome 回环都已跑通。
- 下一步是补齐 M1 验收的未验证项（交互式四选项授权、`/chrome-sites` 实际调用、blocklist/revoke、子 Agent 隐藏、S6 连接失败）；这些不是新功能，通过后再进入 M2。

## Done

- [x] Wayfinder 与可开工规格（01–09 全部 resolved；[dsh-chrome-bridge.md](docs/specs/dsh-chrome-bridge.md) 396 行已获评审）— 历史详见 git 与 [map.md](.scratch/dsh-chrome-bridge/map.md)
- [x] **M1 Host 插件**（`index.js` + `lib/`）：
  - [x] `BridgeServer` UDS 服务：`$DSH_HOME/chrome-bridge/run/<uuid>.sock`（目录 0700、socket 0600）、`current.json` 0600、单实例检测、stop 清理
  - [x] 帧协议（4B LE 长度 + JSON）、`bridge.hello`（protocol=1）、请求/响应/错误信封、超时/取消、`NOT_CONNECTED` / `CONNECTION_LOST`
  - [x] `chrome_tabs` 8 个 action + 每 Session tab 归属；`chrome_snapshot`（a11y 压缩 / text，默认 12000 字符、400 节点，`truncated`）
  - [x] 站点 origin 四选项 `userQuestions.ask` 路径（120s 超时 fail-closed）、blocklist、`Allow for this site` / `Allow for all sites` 持久 grant
  - [x] `/chrome-sites` 注册：list / revoke / block / unblock / clear-audit
  - [x] profile 级 `storageDomain` state（`dsh_chrome_bridge_<hash>`）：siteGrants / allowAllSites / blockedOrigins / audit 环；读时校验
  - [x] 子 Agent 隐藏/拒绝（`agent/created` restrict + `tools/pre-execute` + `tools/guard`）
  - [x] 基础审计落盘；`ctx.systemPrompt` 提示页面内容不可信
  - [x] `Config`（schemastery，默认值按规格第 6 节）
- [x] **Chrome MV3 扩展**（`extension/`）：固定扩展 ID `dbifanpjngcfifjelbcmjhcebaajoklp`；native host 连接、hello、tabs.create/activate/close/group、debugger.attach/detach/cdp（`Accessibility.getFullAXTree` / `Runtime.evaluate`）、Chrome WS/重连 alarm、popup 状态 + 重连 + Resume + M3 预留的 5 个能力开关
- [x] **Native host**（`native-host/dsh-chrome-host.py`）：stdin/stdout 4B LE 帧 ↔ UDS 双向转发、socket 断开时退出让 Chrome 重连
- [x] **安装辅助**（`scripts/setup_macos.py`）：计算扩展 ID、可重复写 Chrome NativeMessagingHosts manifest（本机已成功执行）
- [x] 本地测试：`test/snapshot-and-sites.test.mjs`、`test/bridge-roundtrip.test.mjs`、`test/fixtures/`
- [x] 文档：README（功能/安装/配置）、`docs/DETAIL.md`、`locale/{en,zh}.json`、原创 `icon.svg`、`cordis.patch.yml`
- [x] 本机真实加载：`install_bundle` → `set_plugin include:dsh-chrome enabled=true` → `application: applied`；Chrome 以 Load unpacked 加载扩展、popup/连接状态正常

## Next

1. **M1 剩余验证**（不新增功能）：
   - 用可交互的新 Session 触发一次真实未授权 origin，确认四选项 UI、Allow once 仅一次、Allow for this site 新 Session 仍在、Decline 零副作用
   - 实际输入 `/chrome-sites list|revoke|block|unblock|clear-audit`，确认 blocklist 命中时 `POLICY_BLOCKED` 且不弹选项、guard 不可翻盘
   - 子 Agent Session 断言：`chrome_*` 既不可见也不能执行
   - 断连/杀 native host 后：稳定报错 `NOT_CONNECTED` / `CONNECTION_LOST`，不重放写操作
2. M1 验收记录写回本文件并把 Stage 推进到 `Testing` / 通过后 `Usable`（仅限 M1 范围）
3. 进入 M2：`chrome_act` 全动作、`chrome_screenshot`、turn 清理/mark 完整规则、多 Session 写串行、完整 `/chrome-sites`/审计、S6 断连重启恢复

## Blockers / Decisions needed

- 无外部阻塞，无待产品决定项（规格已定稿）。
- 交互式授权/子 Agent/命令的实际 UI 验证需要用户可交互的 DSH Session；本会话的 CUA 对 DSH 窗口授权超时，未继续操作 DSH GUI。

## Verification

### 已运行并通过（2026-12-25）

- JS 语法：`ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --check` 覆盖 `index.js`、`lib/*.js`、`extension/background.js`、`extension/popup.js`；Python：`python3 -m py_compile` 覆盖 native host 与 setup 脚本；所有 JSON 合法。
- 扩展 ID 重算：`python3 scripts/setup_macos.py --print-id` → `dbifanpjngcfifjelbcmjhcebaajoklp`，与 `chrome://extensions` 加载的扩展一致；popup 出现。
- 单测：`test/snapshot-and-sites.test.mjs` → `SNAPSHOT_AND_SITES_OK`（origin 规范化、fs 限制、截断、ref 生成）；`test/bridge-roundtrip.test.mjs` → `HELLO_OK / STATE_GET_OK / POINTER_OK 600 / STOP_CLEANUP_OK`（真实 Python native host ↔ `BridgeServer` UDS 全回环）。
- `scripts/setup_macos.py` 成功写入 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.deepseek.dsh_chrome.json`（300 bytes，allowed_origins 仅固定扩展 ID）。
- **真实 DSH 加载**：`plugin_manager install_bundle`（之后修订）→ `set_plugin include:dsh-chrome enabled=true` → `{"application":"applied","warnings":[]}`；`plugin_manager list_plugins` 中 `include:dsh-chrome` 已启用；工具列表出现 `chrome_tabs` / `chrome_snapshot`。
- **真实 Chrome 桥接**：Chrome 159 从 `chrome://extensions` 加载 `extension/` 后扩展自动连接；通过工具调用 `chrome_tabs list` 返回真实 Chrome 标签页；`chrome_tabs create` 创建测试 tab；`claim/release/activate/group/mark/close` 均返回成功。
- **真实快照**：对约 `about:blank` 和本地 `http://127.0.0.1:59321/`（`test/fixtures/`，本地 http.server）执行 `chrome_snapshot`；`mode:"ax"` 返回含 `[eN] role name` 的压缩树，`mode:"text"` 返回可见文本；`maxChars:500` 时同时验证 AX 与 text 截断并出现 `truncated` 提示。debugger attach / `Accessibility.getFullAXTree` / `Runtime.evaluate` 实际走通。
- **storageDomain 持久化**：profile 生成 `~/.dsh/storages/dsh_chrome_bridge_074ab9a96b6cfb65.json`（0600）；读取/写入 state 成功，审计条目可见（包含 `chrome_tabs list/claim` 与 `chrome_snapshot` 的 origin/决策）。
- **Config schema**：`cordis_inspect Config.listConfigs entry="include:dsh-chrome"` 可见完整 JSON Schema与默认值（snapshot 12000/400、timeouts、approvalTimeoutMs 120000、audit、connection）；插件以默认配置成功激活。
- **Host 重载/重连**：`set_plugin` 重新组合时 bridge 生成新 socket，扩展约 30s 内通过 alarm 重连；旧 Agent 的内存 tab 归属失效（模型需重新 claim），与规格的 fail-closed 方向一致（完整 S6 断言未做）。
- **已清理**：fixture 服务器已停止，Chrome 测试 tab 与本次新建的 Chrome 窗口已关闭，`/tmp` 测试文件已删除；profile 中测试用 site grant/blocklist 已清除并重载，当前只剩一次正常 `chrome_tabs list` 审计（无页面内容）。

### 未验证 / 限制（写入 STATUS 以免误报）

- **未在真实 UI 中选择过四选项授权**：为了验证“已授权 → snapshot”路径，直接向 profile state JSON 写入了 `http://127.0.0.1:59321` 的测试 grant 后重载插件；`userQuestions.ask` 的实际弹卡、标签精确匹配、Allow once/Decline 语义及超时路径**未端到端运行**。
- **`/chrome-sites` 的实际输入与命令输出未在 DSH GUI 执行**；handler 代码已注册但 `commands.register` 后的真实调用未验证；blocklist/revoke/allow-all 的状态变化与 guard 断言未端到端测试。
- **子 Agent 隐藏**未用实际 subagent 会话断言（代码路径：agent/created restrict + pre-execute + guard）。
- **S6 断连/重启/写不重放**未做完整验收；当前只验证了 Host 重载后 socket 重建与扩展 alarm 重连。
- **未实现 M1 之外能力**：`chrome_screenshot`、`chrome_act` 等其余 7 个工具尚未注册；M2/M3 生命周期/审批/高风险均未实现。M1 的 `turn/end` 清理、多 Session 写串行也尚未实现。
- **Config 的覆盖值**未实际通过 loader settings 改写验证；只验证了默认 schema 加载（插件能激活）和参数路径（`maxChars` 传入有效）。
- `zod` 依赖：本地 checkout 通过 pnpm link 安装时无法解析独立 `node_modules` 中的 `zod`（`ERR_MODULE_NOT_FOUND`）；已移除 zod 依赖，改用 `storageDomain` + 本地 schema-shaped validator（store.js 注释说明）。若未来发布为 registry 包可再评估恢复 zod 类型。
- Chrome 侧自动测试来源是 CUA 实际加载扩展（本机 Chrome，新建窗口）；用户原有标签页未被导航/关闭。
