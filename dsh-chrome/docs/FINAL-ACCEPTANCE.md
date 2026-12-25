# dsh-chrome 最终验收清单

- 日期：2026-12-25
- 依据：[验收场景与里程碑](../.scratch/dsh-chrome-bridge/issues/08-acceptance-milestones.md) 的 S1–S6
- 证据明细：[STATUS.md](../STATUS.md) 的 Verification 章节
- 结论：**GO → `Usable`**（已知限制见下，不阻塞本机自用）

## 场景结果

| 场景 | 结果 | 关键证据 |
|---|---|---|
| S1 只读 + 站点授权 | ✅ | 真实 DSH 窗口 CUA 提交四选项：Allow once / Allow for this site / Allow for all sites / Decline；Decline 零正文、Allow once 不持久、site grant 跨 DSH 重启保留；跳过与 120s 超时均 fail-closed；`mode:"text"`、截断/短 ref 单测通过 |
| S2 交互 + ref 失效 | ✅ | `chrome_act` 全部动作真实回环；旧 ref `STALE_REF`；新快照单调 ref；`navigate chrome://settings` → `TAB_RESTRICTED`；anchor `href` 目标 origin 预检；页面文本只作 untrusted data |
| S3 拒绝 + blocklist | ✅ | Decline → SITE_NOT_AUTHORIZED；Allow for all sites → `allowAllSites=true` → snapshot 放行 → `/chrome-sites revoke-all` 后重新弹卡；seed blocklist → `POLICY_BLOCKED`；全部 `/chrome-sites` 命令真实输入并核对存储；guard 用同步 `ctx.tools.guard()`（DSH 文档保证只能拒绝、与监听顺序无关），未做对抗性插件注入 |
| S4 归属 / 多 Session / 子 Agent / 清理 | ✅ | 新建第二个 DSH Session 后对第一个 Session 拥有的 tab 调 `chrome_snapshot` → `Tab ... is not owned by this Session...`；子 Agent 工具目录无 `chrome_*`；turn-stopping 跨轮清理与 mark 规则实测；同 tab 队列被抽到 `lib/queue.js`，`test/tab-queue.test.mjs` 用真正同时启动的 Promise 断言同 tab 不重叠、跨 tab 可并发、失败不堵后续 |
| S5 高风险五件套 | ✅ | 5 个开关默认 `CAPABILITY_DISABLED`；真实 popup 开启后 `ctx.approval` 允许/拒绝两路均实测；history 返回条目、eval 1+1 与 awaitPromise→7、CDP Runtime.evaluate→4 与 DOM.getDocument、upload 设置文件、download 44 字节文件落管理目录并 list；`Network.getAllCookies`/`Target.*` 系列审批前 `CDP_METHOD_NOT_ALLOWED`；审批拒绝零副作用 |
| S6 断连 / 重启 / fail-closed | ✅ | native host kill → 2s 重连 → 旧 tab 绑定作废 → claim 后恢复；Chrome 重启与带状态 DSH 重启均验证旧绑定作废、re-list/re-claim、grant 保留；pending request → `CONNECTION_LOST`；新增 `NO_PENDING_REPLAY_OK` 单测确认断连后不重放；`browserId` 保持未单独读取 |

## 最终验收动作

- [x] 四选项、skip、120s 超时都实测 fail-closed
- [x] 第二 Session 跨 Session 访问被拒绝，原 Session 仍保有 tab
- [x] `chrome_download list` 真实审批并返回管理目录文件
- [x] `chrome_eval` 的 `awaitPromise` 返回 7；`chrome_cdp DOM.getDocument` 返回文档节点
- [x] `lib/queue.js` 的并发单测：同 tab 串行、不同 tab 可并发、失败后续可继续（`TAB_QUEUE_SERIAL_OK`）
- [x] 断连 pending request 不重放单测（`NO_PENDING_REPLAY_OK`）
- [x] 全部单测、语法检查、文档链接检查通过
- [x] 清理：grant/blocklist/allowAll 空、audit 0、popup 5 开关全关、测试 tab 关闭、fixture server 停止、临时下载文件删除、Host 已 reload 读回干净状态
- [x] README 已补安装/使用与卸载/回滚方式

## 已知限制（不阻塞本机 `Usable`）

- 同 tab 串行的**队列逻辑**有并发单测；但通过 DSH 工具框架同时发射两个真实 `chrome_act` 未能形成并发（同一轮多工具调用被框架顺序执行，审计时间相隔约 2.4s）。
- `browserId` 跨 Chrome 重启是否保持未单独读取 chrome.storage.local；「写入已发到页面但响应在断连时丢失」的极端端到端场景未做（传输层已测不重放）。
- `userQuestions` 无 answerer 路径仅代码路径；guard 依赖 DSH 的同步 guard 语义，未做对抗性插件注入。
- `chrome_download` 经 Chrome 默认下载目录中转后由 Host `fs.rename` 入管理目录（Chrome 159 的 `Page.setDownloadBehavior` 经 chrome.debugger 不可用）；Chrome 下载记录可能保留临时路径；`list` 只读管理目录。
- 更多 CDP 白名单命令、`sessionId` 路径、Config 覆盖值、JS 触发的跨 origin 跳转预解析未逐项覆盖（显式导航与 anchor href 已预检）。
- 二版范围外：Web Store 分发、跨平台、团队/企业、`@Chrome` 提及 UI。
