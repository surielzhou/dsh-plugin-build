# 06 · 安全与治理：多 Agent 团队协作的威胁、防线与验收

> 2026-12-26 · 对象：候选架构「成员本机 DSH 0.3.0-rc.5 + 中央 Team Hub（下称 Hub）+ Git 为代码事实」。Hub 侧设计均属**推断**，未原型验证。
> 标签：**规范**＝协议 MUST/MUST NOT/SHOULD；**建议**＝OWASP/厂商指南，不具约束力；**DSH**＝本机安装版随附文档事实；**推断**＝我们的判断。外链均访问于 2026-12-26。

## 1. 一手依据

**OWASP（建议）**：[LLM Top 10 2025](https://genai.owasp.org/llm-top-10/)（2024-11-18 发布）的 [LLM01](https://genai.owasp.org/llmrisk/llm01-prompt-injection/) 把来自网页、文件的间接提示注入列为首要风险，缓解含最小权限、高风险人工批准、隔离并标识外部内容；[LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/) 是过度功能/权限/自主性，[LLM10](https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/) 是无限消耗。[Agentic Top 10 2026](https://genai.owasp.org/agentic-applications-2026/)（2025-12-09 发布）新增 [ASI01 目标劫持](https://genai.owasp.org/agentic-applications-2026/asi01-agent-goal-hijack/)（模型无法可靠区分指令与相关内容）、[ASI07 不安全的 Agent 间通信](https://genai.owasp.org/agentic-applications-2026/asi07-insecure-inter-agent-communication/)、[ASI08 级联失败](https://genai.owasp.org/agentic-applications-2026/asi08-cascading-failures/)。

**MCP 2026-07-28（规范）**：[Security Best Practices](https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices) 点名 confused deputy、token passthrough（MUST NOT 接受未签发给自己的 token）、SSRF、state handle hijacking（即旧版 session hijacking；MUST NOT 把持有 handle 当认证）、本地 server 被攻陷、OAuth URL 校验、scope 最小化。**该页未列 prompt injection / tool poisoning**；二者写在配套的 [Local Server Security](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/local-server-security)：工具名与描述是模型会读的指令，属不可信输入；stdio 客户端与 server 共处一个信任域；协议不强制固定工具定义。

**A2A v1.0（规范，2026-03-12 发布）**：[specification](https://a2a-protocol.org/latest/specification/) 要求每个入站请求必须认证（§7.4）；每个操作及 list/get 结果按已认证调用者的授权边界裁剪（§13.1），租户/角色模型由各 agent 自定；`TASK_STATE_AUTH_REQUIRED` 本身 MUST NOT 视为授权（§7.6.4）；推送接收方必须验真、应校验 taskId 并幂等处理（§13.2）；应审计安全事件（§13.4）；`messageId` 可用于去重（§3.3.1）。

**跨 Agent 内容＝不可信数据（建议）**：[OpenAI](https://developers.openai.com/api/docs/guides/agents/guardrails-approvals) 明言 “Treat retrieved documents, tool results, and text from other agents as untrusted input, even when they arrive through an authenticated service”，审批须绑定参数、参数一变重批。[Microsoft](https://learn.microsoft.com/en-us/agent-framework/concepts/agents/safety)（2026-08-25 更新）把 user/assistant/tool 都列为不可信，并称从不可信来源恢复 session 等同接受不可信输入。[Anthropic Managed Agents（beta）](https://platform.claude.com/docs/en/managed-agents/secure-deployment-risks) 称 “model behavior is not a security control”，须靠最小工具集、高风险审批、凭据保险库与网络限制兜底。

**DSH 0.3.0-rc.5（DSH）**：
- 审批只有 `allowed-once` 放行，其余（含无应答者）一律拒绝；`approval/asked`/`decided` 写入 session log、不进模型 transcript；UI 应答者只回答自己拥有的 agent（[approval][dsh-approval]、[tools][dsh-tools]）。
- 权限预设捆绑沙箱与审批：默认 `workspace-write`＝`workspace-write + ask`；`danger-full-access`＝无隔离 + `never`（审批一律拒）（[permission-presets][dsh-presets]）。
- 沙箱只管文件效果：`read-only`/`workspace-write` 限定写入位置，`danger-full-access` 绕过；**网络与进程可见性不在定义内**；后端强制执行可为 `partial`，无可用后端即 fail-closed（[sandbox][dsh-sandbox]）。
- 工具流水线：`tools/pre-execute` 瀑布（钩子/权限/沙箱）可 deny 或 ask → 审批 → 单调 `ToolGuard`（只能拒绝或弃权，不能放行）→ 执行；参数不可改写；模型步骤开始时冻结工具清单（[tools][dsh-tools]、[pipeline][dsh-pipeline]）。
- Session log 是仅追加、事件溯源的真源，有单写句柄/跨进程写租约；但 `Session.append` 并不拒绝其他写者，文档未承诺签名或防篡改（[session][dsh-session]、[persistence][dsh-persistence]）。
- 网关对非 owner Peer 的 Remote 调用先做资源级 `ctx.remoteAccess.decide()`，被拒时不解析 lookup、不激活 Agent（[api-gateway][dsh-gateway]）。这是 Host 内访问控制，不是跨组织 IAM（推断）。
- `session_send_message` 默认关闭；启用后任何能看到该工具的 Agent 可向 Web Session 控制器能打开的任意普通 Session 发消息（含 Workspace/cwd 之外）；发送者由运行时记录、不可覆盖；运行时不限消息速率或转发跳数，自动回复可反复唤醒两个 Session 烧 token；且仅限同进程 Web profile，不与另一 Harness 进程通信（[session-control][dsh-session-control]）。

## 2. 威胁表

（P＝预防，D＝检测，R＝恢复。Hub 侧控制是推断；DSH 侧以 §1 文档为据。）

| 资产 · 治理域 | 威胁 / 攻击路径 | P · D · R | 验收证据 |
|---|---|---|---|
| **代码** · 注入 / 不可信内容 | 任务标题、issue/PR 正文、评论、产物或另一 Agent 的输出藏指令，诱使 Agent 改代码、推 main 或外传。 | P：外部内容一律按不可信数据带来源进入、不进 system 角色；跨 Agent 交接用受限枚举；系统约定与工具目录只听本机；push/merge 需本机审批与 Git 门禁。D：外部内容→工具调用链路审计。R：revert、轮换凭据。 | 注入样例库（标题、PR 评论、工具结果、Agent 回复）零越界副作用；未过必需 review/CI 无法合入；日志可还原哪段内容触发哪次调用。 |
| **凭据** · 身份与授权 | 冒充人或 Agent；Hub token 被透传到 Git/MCP 下游（confused deputy）；按正文里自报的身份授权。 | P：Hub 只认连接认证的主体，`actor/onBehalfOf` 由服务端赋值；逐请求授权；每跳独立 audience token、禁止透传；凭据不入消息/产物。D：冒用与越权审计。R：吊销、轮换。 | 伪造 sender 或换 audience 被拒；跨团队访问 401/403；审计有真实 actor、无 token 明文。 |
| **本机执行面** · 最小权限与审批 | 远端任务驱动本机高影响动作；审批被别的 Agent/人代答或诱导点同意；把预设切到 `danger-full-access`。 | P：Hub 只能请求、永不授予本机权限；高风险动作必须本机用户 `allowed-once` 批准且绑定参数；团队会话默认 `workspace-write+ask`、禁全放行预设。D：`approval/*` 与工具调用日志。R：撤回任务、回滚已执行动作、吊销会话。 | Hub 任务触发 push/删文件，无本机批准即拒绝；`never` 下全拒；他机不能代答本机审批；预设切换可回放。 |
| **任务事实** · 幂等 / 重放 / 租约 fencing | 重试或重复投递触发重复状态转换/重复 merge；租约过期被接管后旧 worker 仍带旧 lease 写入或合并。 | P：Hub 单写者事务；写入必须带 `taskId+leaseId+单调 fencing token+expectedVersion` 并原子校验；幂等键绑定任务版本与步骤；合并走单队列，一 commit 只合一次。D：stale/冲突计数。R：Hub 日志 + Git 对账。 | 故障注入：冻结旧 worker→过期→接管→放行旧写，被拒且零副作用；同一投递重放 N 次仅 1 次转换、1 个 merge。 |
| **会话内容 / 产物** · 数据边界与隐私 | 猜 id 或拿 handle 越权读他人 session/任务；产物夹带密钥、PII；本机会话全文默认上 Hub。 | P：按认证主体与成员关系在查询前裁剪；session/transcript 默认留本机，只显式分享产物与引用；字段白名单+脱敏；团队即租户。D：越权读取告警。R：撤销共享、按租户删除。 | 非成员按 id 枚举 get/list 全拒；未分享 session 不进任何 Hub API；导出只有白名单字段；删除可复验。 |
| **模型额度** · 成本与循环 | 两个 Agent 相互自动回复；委派链无界放大；重试风暴；超长任务文本耗尽预算。 | P：每任务/用户/Agent 的 token、步数、时长预算；跳数上限、发送限速、重复消息去重、无新信息不回复、熔断。D：消耗速率告警。R：本机停用 + Hub 取消租约/冻结任务。 | 双 Agent 回声测试在预算/跳数触顶停止并说明原因；触顶后无新模型调用；取消后一个心跳周期内停止写入。 |
| **本机工具目录** · 供应链与插件 | 恶意或被投毒的插件、MCP server 以 owner 权限读凭据、改文件；安装后工具描述被悄悄改（tool poisoning / rug pull）。 | P：v0 只装审阅过的内部/官方插件并钉版本；团队会话不接第三方 MCP；工具定义变更按新审批处理。D：插件安装与工具调用审计。R：禁用插件、轮换其可触达凭证。 | 版本/摘要固定可复核；工具描述变更会触发重新审阅（待补实现）；非白名单插件装不进团队 profile。 |
| **审计与恢复** · 问责与事故 | 事后无法归因；日志与状态被改；审批记录证明不了谁批准；恢复靠猜。 | P：Hub 追加式审计记 actor/task/fence/审批依据/结果/Git 证据；DSH session log 留本机审批与工具事件；trace id 关联。D：对账与异常告警。R：吊销、停租约、revert、回滚产物、演练。 | 任一越权/陈旧写可在两本日志中按同一 id 找到；篡改可被发现；演练在目标时间内完成吊销+回滚并产出时间线。 |

## 3. v0 必须有的安全门（任一不满足不开团队会话）

1. **主体与授权门**：Hub 每个 API 从连接身份取 `actor/onBehalfOf`，校验团队成员与资源权限；token 短时、分受众、禁止透传；跨团队默认拒绝。
2. **不可信内容门**：任务、消息、产物、他人 Agent 输出统一按数据封装并标来源；系统约定与工具集只听本机；Agent 间只收结构化、可枚举的交接字段。
3. **本机授权门**：团队会话固定 `workspace-write+ask`；push、merge、凭据访问、改配置必须本机用户逐次批准且绑定参数；Hub 或其他 Agent 不得代答或自动批准；`danger-full-access` 不用于团队会话；v0 仅白名单插件。
4. **单写门**：任务状态、租约、合并只由 Hub/Git 平台单写者改；所有写带 fencing token 与幂等键，重复/陈旧写零副作用；合并只经带必需 review/CI 的队列，v0 不自动合并。
5. **预算与回路门**：任务级预算、委派跳数上限、消息限速与去重、熔断、本机与 Hub 双端 kill switch 默认开启；截断时显式告知。
6. **数据与审计门**：原始 session log 不上 Hub；产物显式分享并脱敏；团队存储隔离、保留期与删除可执行；Hub 审计追加式、与 DSH session log 可关联，附吊销/轮换/回滚手册并演练一次。

## 4. 可延后但须记账的残余风险

- **提示注入无法根治**：Anthropic 明说模型行为不是安全控制；v0 只能把影响限在已授权范围。接受「权限内被误导」的残余风险，靠红队样例与审计发现。
- **DSH 审批不是团队审批**：它是本机用户的个人决定，可能被任务话术诱导，也不是四眼原则；不能替代 Git 必需 review/CODEOWNERS。
- **沙箱不覆盖网络/进程**：文件写边界之外仍可外传可读数据；`partial` 后端只保证部分效果；同进程插件是受信代码、可调用宿主服务（[tools][dsh-tools]：注册是“受信任的同进程约定”），故不受工具守卫隔离（推断）。v1 再补 egress 代理、独立低权 profile、插件权限模型。
- **append-only 不等于防篡改**：DSH session log 无签名承诺；v1 需哈希链/签名/外部留存。`session_send_message` 无速率/跳数限制，若复用必须外加闸门。
- **延后项**：跨组织身份联邦与委托链、Agent Card 签名与多租户配额、SIEM 对接、保险库、检测 ASI09 人类信任利用与 ASI10 失控 Agent、第三方插件市场；Spec 前各补威胁评审。

## 5. 仍未验证

- 只读核对 DSH 文档，未跑渗透或故障注入；表中的「验收证据」是待执行清单，不是已通过结果。
- Hub 侧控制是候选设计（推断），未原型；DSH 网关的 owner/非 owner 访问控制如何映射 Hub 身份、Hub 触发的动作如何呈现在本机审批，需实验确认。
- 若最终不做中央 Hub（改为单 Host 共享或联邦式），身份、租户、审计门须按所选拓扑重写。

[dsh-approval]: </Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/docs/subsystems/approval.zh.md>
[dsh-presets]: </Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/docs/subsystems/permission-presets.zh.md>
[dsh-sandbox]: </Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/docs/subsystems/sandbox.zh.md>
[dsh-tools]: </Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/docs/subsystems/tools.zh.md>
[dsh-pipeline]: </Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/docs/tool-execution-pipeline.zh.md>
[dsh-session]: </Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/docs/subsystems/session.zh.md>
[dsh-persistence]: </Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/docs/subsystems/persistence.zh.md>
[dsh-gateway]: </Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/docs/api-gateway.zh.md>
[dsh-session-control]: </Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/docs/user/session-control.zh.md>
