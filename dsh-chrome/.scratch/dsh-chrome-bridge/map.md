# 地图：DSH 的 Codex @Chrome 式浏览器能力（自研扩展 + 本机桥）

> 状态：Wayfinder 已完成（2026-12-25）；01–09 全部 resolved，规格已定稿。

## Destination

一份可开工的规格：在 DSH 0.3.0-rc.5（macOS desktop）里，用自研 Chrome 扩展 + 本机桥实现与 Codex @Chrome 体验相近的浏览器能力。日常 Chrome（现有登录态/已开标签）优先，隔离浏览器作后备；本机自用；能力全开；审批按 Codex 式站点 + 动作模型；首版不做 @ 提及/管理 UI。地图完成时，实现者无需再做产品决定即可开工。

## Notes

- **范围偏好（用户已定）**：本机自用；日常 Chrome 优先 + 隔离模式后备；**自研扩展 + 本机桥**（不把 Playwright Extension / Chrome DevTools MCP 直接当产品主线，只作参考）；**能力全开**（含上传/下载/历史/JS 求值/完整 CDP）；审批用 **Codex 式站点 origin + 动作模型**；第一版**不做** `@Chrome` 提及、Connected 状态与站点权限管理页面。
- **环境事实**：DSH 0.3.0-rc.5 desktop（macOS）；本机 Google Chrome 159.0.8154.113；npm 上有与当前 DSH 同版本的 `@deepseek-ai/dsh-experimental-browser-use-*` 可参考；当前 profile 未挂载 browser-use；本机装有 Codex Chrome 插件 26.1218.51550（仅作架构参考，Proprietary）。详见 [dsh-browser-use-plan.md](../../docs/research/dsh-browser-use-plan.md)。
- **已有研究**：
  - [codex-chrome.md](../../docs/research/codex-chrome.md)：Codex `@Chrome` 的官方能力与安全模型
  - [codex-chrome-local-evidence.md](../../docs/research/codex-chrome-local-evidence.md)：Codex 本机 native messaging host + UDS 的只读证据（回答 04 的依据）
  - [chrome-oss-landscape.md](../../docs/research/chrome-oss-landscape.md)：开源组件、协议、权限与许可
  - [dsh-browser-use-plan.md](../../docs/research/dsh-browser-use-plan.md)：DSH 的 browser-use 扩展点与实施路线
- **每个会话先读**：`wayfinder`；DSH 事实用 `dsh-doc` + `cordis_inspect`；研究用 `research`；grilling 用 `grilling` + `domain-modeling`。
- **跟踪方式**：本地 Markdown tracker，`dsh-chrome/.scratch/dsh-chrome-bridge/`（`map.md` + `issues/NN-slug.md`）。未配置 issue tracker。
- **约定**：提到票据时用标题，不只写编号；票据是待做的决策/调研，不是实现切片。

## Decisions so far

<!-- 每个 resolved 的 ticket 一行：标题链接 + 一句结论；细节只在 ticket 的 Answer 里 -->

- [自研 Chrome 扩展与本地桥方案调研](issues/02-chrome-extension-bridge-options.md)：控制面默认 `chrome.debugger`/CDP 为主干 + 扩展 API 管浏览器状态；Chrome ≥125；站点/动作审批必须由 DSH/桥强制（其“默认 WS 传输”建议已被 04 的 Codex 式 native messaging 决定取代）。
- [本地桥传输、配对与安全](issues/04-transport-pairing-security.md)：按 Codex 改为 native messaging host + user-only UDS（无 TCP 端口、无 6 位配对码）；`allowed_origins` + 固定扩展 ID + 0700/0600 socket；每个 profile 一个 browserId；首调失败 2s 重试一次→诊断→新绑定，不重放写操作。
- [DSH 接入与审批钩子调研](issues/01-dsh-integration-hooks.md)：一个 Host-only bundle 用 `ctx.tools.register` 原生 `chrome_*` 工具（不走 browserUse/MCP）；审批 choke point 是 `tools/pre-execute` + `guard` 兜底；四选项走 `ctx.userQuestions.ask`、高风险每次走 `ctx.approval`；v1 不对 subagent 暴露；状态用 `storageDomain` + `tool/result.meta`。
- [DSH 接入形态与工具生命周期](issues/03-dsh-integration-shape.md)：主 Session 自动可见 `chrome_*`、子 Agent 不可见；共享 bridge，多 Session 各自拥有 tab（同 tab 写串行）；重启/恢复 fail-closed，激活即生效；站点 grant 用 DSH profile 级持久化，Allow once 仅当次。
- [扩展控制面与能力开关](issues/05-control-surface-capabilities.md)：CDP 主干 + 扩展 API，v1 无 content script；核心读/交互默认开，history/上传/下载/JS/完整 CDP 各自默认关；高风险开关在扩展 popup（profile 级）+ 每次仍确认；可 claim/新建 tab，turn 结束清未标记的自建 tab；严格站点默认。
- [站点授权与动作审批矩阵](issues/06-site-action-approval-model.md)：站点=标准 origin（scheme+host+port）；四选项语义 + profile 级持久 grant；高风险每次确认不记站点；动作分级按 Codex Confirmations；`/chrome-sites` slash 命令管理；最小结构化审计 1000 条/30 天。
- [Agent 工具面与输出契约](issues/07-agent-tool-surface.md)：9 个固定语义组 `chrome_*`（tabs/snapshot/screenshot/act + 5 高风险）；a11y 快照 + 短 ref 失效语义；一次一个动作；高风险始终注册但硬拒绝；结构化错误、写不自动重试。
- [验收场景与首个里程碑切分](issues/08-acceptance-milestones.md)：6 个端到端验收场景（只读授权/交互+ref/拒绝+blocklist/多 Session/高风险/断连重启）；3 里程碑（M1 骨架+只读 → M2 日常交互+生命周期/恢复 → M3 高风险全开）；自动化为主 + 手工 UI 证据。
- [汇编并评审可开工规格](issues/09-assemble-review-spec.md)：规格 [dsh-chrome-bridge.md](../../docs/specs/dsh-chrome-bridge.md) 已获用户评审通过（commit `f87acba`）；01–09 全部 resolved，Wayfinder 完成。

## Not yet specified

（暂无。剩余待决事项都在 open tickets 中。）

## Out of scope

- 发布到 Chrome Web Store / 对外分发 / 自动更新（本机自用，先加载 unpacked 扩展即可）
- 团队、企业管理员策略、多用户、多设备同步
- Windows / Linux / Firefox / Safari / 非 Chromium 浏览器
- 云端浏览器或远程浏览器
- 第一版的 `@Chrome` 提及菜单、Connected 状态面板、站点权限管理页面（用户明确后置）
- 向 DSH 上游贡献/合并通用 provider
- 通用爬虫、大规模抓取、绕过网站防机器人
