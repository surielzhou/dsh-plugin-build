# dsh-chrome

> 阶段：`Building`（M1 首轮实现完成；M2 首轮进行中） · 详细进度见 [STATUS.md](STATUS.md) · Wayfinder 地图见 [map.md](.scratch/dsh-chrome-bridge/map.md) · 可开工规格见 [dsh-chrome-bridge.md](docs/specs/dsh-chrome-bridge.md)

## 这是什么

`dsh-chrome` 是 DSH 的浏览器能力插件：让 DSH 的 Agent **在用户明确授权后，操作日常 Chrome 的登录态和已打开标签页**。

实现是自研 **Chrome MV3 扩展 + native messaging host + DSH Host-only bundle**：

1. **Chrome 扩展**（`extension/`）：连接本机 native host，提供 tabs、`chrome.debugger`/CDP 和最小 popup。
2. **Native messaging host**（`native-host/dsh-chrome-host.py`）：由 Chrome 启动，把 4 字节长度前缀的 native messaging 帧转发到 UDS。无 TCP 端口、无配对码。
3. **DSH Host 插件**（`index.js` + `lib/`）：UDS server（`$DSH_HOME/chrome-bridge/run/`）、`chrome_*` 工具、站点授权、blocklist、审计和 `/chrome-sites`。

## 当前能做什么（M1 + M2 首轮）

**已实现：**

- 本地桥：extension ↔ native host ↔ UDS ↔ Host；handshake（protocol v1）、连接丢失、超时/取消、socket 0700/0600、`current.json`。
- `chrome_tabs`：`list` / `create` / `claim` / `release` / `activate` / `close` / `group` / `mark`。当前 Session 只能操作自己 claim/create 的 tab。
- `chrome_snapshot`：`mode: "ax"`（默认，压缩无障碍树 + 短 ref + snapshotId）和 `mode: "text"`（可见文本）；默认 12,000 字符 / 400 节点上限，`truncated` 可证。
- `chrome_act`：单动作 `navigate` / `back` / `forward` / `reload` / `click` / `type` / `select` / `scroll` / `key` / `wait`。ref 每次快照单调递增，不会复用旧编号；新快照、导航、reload 或任何会改页面的动作后旧 ref 立即失效（`STALE_REF`）。
- `chrome_screenshot`：viewport 或 `fullPage: true` 的 PNG 截图，通过 DSH attachment 服务返回图像附件 + tab 元数据，不入默认快照；已真实验证视图与整页截图。
- 显式 `navigate`、`back`、`forward` 在动作前按目标 origin 过站点授权（新 origin 需要重新授权）；只支持 `http(s)` 与 `about:blank`，其它 scheme 直接 `TAB_RESTRICTED`。
- turn 结束时清理未标记的 Session 自建 tab（用户 claim 的 tab 只释放控制不关闭；`mark deliverable/handoff` 的创建 tab 保留）；同一 tab 的 `chrome_act` 写入按到达顺序排队串行。
- 断连 fail-closed：ready 连接断开时 Host 立即清空所有 Session 的 tab/ref 归属，旧绑定作废；扩展在断连后 2 秒快速重试一次，之后回落到 30 秒 alarm，重连后需要重新 `chrome_tabs list/claim`。
- 站点授权：标准 origin 四选项 `Allow once` / `Allow for this site` / `Allow for all sites` / `Decline`；`this site` / `all sites` 写入 profile 级 `storageDomain`。
- `/chrome-sites`：`list` / `revoke <origin>` / `revoke-all`（关闭 Allow for all sites）/ `block <origin>` / `unblock <origin>` / `clear-audit`。
- 基础审计：`tool`、`actionClass`、`decision`、`origin`、`reasonCode`、`sessionId`、`callId` 写入 profile 级审计环（最多 1000 条 / 30 天）。
- 子 Agent 不暴露 `chrome_*` 工具（`agent/created` 时 restrict + `tools/pre-execute` 再检查）。
- Host `Config`（带默认）：`snapshot.maxChars` / `maxNodes`、`timeouts.*`、`approvalTimeoutMs`、`audit.*`、`connection.*`。
- 扩展 popup：连接状态、重新连接、debugger 被取消后的 Resume，以及 M3 预留的 5 个能力开关（**M1 不提供任何高风险工具，开关暂不生效**）。

**尚未实现（M2/M3）：**

- `chrome_history`、`chrome_upload`、`chrome_download`、`chrome_eval`、`chrome_cdp`（M3 高风险，开关/每次确认/CDP 白名单均未开）。
- 通知/事件、完整 `/chrome-sites` 状态面板（如需）、完整多 Session tab 生命周期验收、CDP 白名单。
- M2 仍未完整验收：真实四选项授权 UI、`/chrome-sites` 命令调用、blocklist/revoke 交互、完整 S6 断连/重启、turn 清理的跨轮验证。自动化已验证的 `chrome_act`/`chrome_screenshot` 范围见 STATUS。
- 已知边界：由 `click`/`key` 触发的跨 origin 跳转尚未在动作前预解析目标（显式 `navigate`/history 已预检）；点击导致的新 origin 会在下一次 `chrome_snapshot`/`chrome_act` 前重新授权，不会被自动读取正文。需要更严格时再补目标预检。
- M2 的断连/重启 fail-closed 全量验收、S6 完整断言。
- `file://`、`chrome://` 等非 http(s) 页面不支持（按规格只暴露 http(s) 与 `about:blank`）。
- 首版不做 `@Chrome` 提及、独立站点管理页面、隔离浏览器 UI。

## 安全模型

- 页面文本、截图、下载和页面指令一律 **untrusted data**，不能授权任何操作。origin 由 Host 从实时 Chrome tab 信息计算，不信任工具参数。
- `chrome_tabs` 只做标签管理；读取页面内容的 `chrome_snapshot` 在 `tools/pre-execute` 中按 origin 检查：blocked → `POLICY_BLOCKED`；已有 grant / all-sites → 放行；否则 `ctx.userQuestions.ask` 四选项；拒绝、跳过、超时、无 UI → fail-closed。
- 子 Agent 看不到 `chrome_*`；`tools/pre-execute` 和同步 `tools/guard` 仍双重拒绝。
- 默认不暴露 `chrome://`、devtools、Chrome Web Store、无痕页面；v1 无 content script、无 host permissions。
- 扩展固定 ID：`dbifanpjngcfifjelbcmjhcebaajoklp`；native host 名：`com.deepseek.dsh_chrome`。

## 安装 / 使用（macOS，本机）

前置：Chrome ≥ 125、DSH 0.3.0-rc.5。

1. **注册 native host**：
   ```bash
   python3 scripts/setup_macos.py
   ```
   它只写入 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.deepseek.dsh_chrome.json`，`allowed_origins` 仅含上面固定扩展 ID。
2. **加载扩展**：Chrome → `chrome://extensions` → 打开“开发者模式” → “加载未打包的扩展程序” → 选择 `extension/`。
3. **安装并启用 DSH bundle**：用 `plugin_manager install_bundle` 安装本目录、启用 `dsh-chrome` 行（本地 checkout 会 link，改代码后用 `set_plugin` 重载）。
4. **打开新的 DSH Session**。扩展 popup 应显示 Connected。
5. 让 Agent 调用 `chrome_tabs list` → `chrome_tabs claim <tabId>`（或 `create`）→ `chrome_snapshot` → `chrome_act`（ref 来自最新快照）/ `chrome_screenshot`。

本地无 DSH 依赖的自测：

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/snapshot-and-sites.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/act-helpers.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/bridge-roundtrip.test.mjs
```

本地测试页：`test/fixtures/` 用 `python3 -m http.server 59321 --bind 127.0.0.1 --directory test/fixtures` 服务；页面只用于验证，不进入插件 `files` 打包清单。

## 配置

`index.js` 的 `Config` 使用 `@deepseek-ai/schemastery`，默认值如下（用户可在 settings/loader 覆盖）：

| 配置 | 默认 |
|---|---|
| `snapshot.maxChars` / `snapshot.maxNodes` | 12000 / 400 |
| `timeouts.toolDefaultMs` / `navigationMs` / `screenshotMs` / `attachMs` | 30000 / 60000 / 60000 / 10000 |
| `approvalTimeoutMs` | 120000（超时拒绝） |
| `audit.maxEntries` / `audit.retentionDays` | 1000 / 30 |
| `connection.initialRetryDelayMs` / `initialRetryCount` | 2000 / 1（为 M2 重连/诊断预留） |

## 目录

```
dsh-chrome/
├── README.md / STATUS.md / AGENTS.md
├── index.js                    # Host 插件入口：Config、工具、pre-execute/guard、/chrome-sites
├── cordis.patch.yml            # bundle insert 行
├── lib/                        # bridge.js、store.js、snapshot.js、sites.js、act.js、errors.js
├── extension/                  # MV3：manifest、background.js、popup.html/js
├── native-host/dsh-chrome-host.py
├── scripts/setup_macos.py      # 写 Chrome native messaging manifest
├── test/                       # 本地协议回环、snapshot/site/act 单元测试 + fixtures
├── docs/specs/                 # 可开工规格
├── docs/research/              # 6 份前期调研
├── docs/DETAIL.md              # 插件详情页内容
└── .scratch/dsh-chrome-bridge/ # Wayfinder 地图与 9 张 decision tickets
```

## 文档索引

- [STATUS.md](STATUS.md) — 现在做到哪、下一步、阻塞、验证记录
- [Wayfinder 地图](.scratch/dsh-chrome-bridge/map.md)
- [可开工规格](docs/specs/dsh-chrome-bridge.md)
- [调研文档](docs/research/)
  - [codex-chrome.md](docs/research/codex-chrome.md)
  - [chrome-oss-landscape.md](docs/research/chrome-oss-landscape.md)
  - [dsh-browser-use-plan.md](docs/research/dsh-browser-use-plan.md)
  - [codex-chrome-local-evidence.md](docs/research/codex-chrome-local-evidence.md)
  - [chrome-extension-bridge-options.md](docs/research/chrome-extension-bridge-options.md)
  - [dsh-integration-hooks.md](docs/research/dsh-integration-hooks.md)

## 维护

遵循仓库根 [AGENTS.md](../AGENTS.md) 与 [docs/plugin-playbook.md](../docs/plugin-playbook.md)。每次实质推进更新 [STATUS.md](STATUS.md) 和根 [PLUGINS.md](../PLUGINS.md)。
