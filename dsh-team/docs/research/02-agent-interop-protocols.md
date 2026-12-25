# Agent 互操作协议调研：MCP、A2A、ACP、AG-UI

> 调研日期：2026-12-26（Asia/Shanghai）。本文只做协议边界调研，不替 `dsh-team` 选定主拓扑。外链均于 2026-12-26 访问；优先固定版本/官方规范，并区分“规范规定”与“实现选配”。

## 摘要

**四者解决不同边界，不存在一个可以直接当“团队协作总线”的协议。** MCP 是 Host 到能力服务器的工具/上下文接入；A2A 是 Agent 之间（尤其跨团队、跨框架）的任务委派；ACP 是 Client 驱动一个编码 Agent 的交互会话；AG-UI 是 Agent 把一次运行的状态和内容流式呈递给用户侧应用（[MCP 与 A2A 的分层](https://a2a-protocol.org/latest/topics/a2a-and-mcp/)、[ACP 的协议关系](https://agentclientprotocol.com/get-started/related-protocols.md)、[AG-UI 1.0 规范](https://docs.ag-ui.com/spec/1.0.md)，访问 2026-12-26）。

**它们各自叫“task/任务”的东西也不是同一对象**：MCP Tasks 是某次长耗时请求的异步句柄；A2A Task 是对远端 Agent 的一次状态化工作；ACP 的 `session/prompt` 是一轮受监督的对话；AG-UI 的 run 是一段 UI 事件流。团队成员、负责人、租约/接管、评审与审批记录、产物与 Git 提交的关系，都不由这四种协议定义。

**对 `dsh-team` 的判断**：内部 Team API 应做唯一协作事实源；MCP、A2A 只做 Hub 边界上的适配器；ACP 只用于编辑器/宿主驱动编码 Agent，AG-UI 只做前端投影。不要把外部协议的枚举值直接当内部状态机。

## 1. MCP：把能力接进 Host，而非让 Agent 彼此协作

**当前版本为 `2026-07-28`**（2026-07-28 发布，旧文常见的 `2025-11-25` 已非当前版）。核心改为无状态：取消 `initialize` 握手与协议级 session，每个请求在 `_meta` 中携带协议版本、客户端信息与能力；`server/discover` 可预查单个 Server 的版本、能力和自报身份，旧握手版本有回退路径（[版本说明](https://modelcontextprotocol.io/docs/2026-07-28/learn/versioning)、[发布说明](https://blog.modelcontextprotocol.io/posts/2026-07-28/)，访问 2026-12-26）。

Host 创建多个 Client，每个 Client 只连一个 Server；Host 管权限、用户同意、编排与完整上下文，Server 只拿到必要信息且看不到其他 Server（[架构](https://modelcontextprotocol.io/specification/2026-07-28/architecture.md)，访问 2026-12-26）。当前规范中 Server 不发起 JSON-RPC 请求；需补充信息时，在回复中返回 `InputRequiredResult`，由 Client 重试（[传输](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports.md)、[发布说明](https://blog.modelcontextprotocol.io/posts/2026-07-28/)，访问 2026-12-26）。

Server 原语：**Prompts**（用户选择的模板）、**Resources**（应用控制的上下文）、**Tools**（模型调用的动作）。传输为 **stdio**（子进程按行 JSON-RPC）与 **Streamable HTTP**（单端点 POST，响应 JSON 或请求级 SSE）；允许自定义传输（[原语](https://modelcontextprotocol.io/specification/2026-07-28/server.md)、[传输](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports.md)，访问 2026-12-26）。授权可选：HTTP 实现 SHOULD 遵循基于 OAuth 2.1 子集的流程（受保护资源元数据、受众绑定、PKCE 等），stdio 则应从环境取凭据；`serverInfo` 自报，不能作安全依据（[授权](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization.md)、[发现](https://modelcontextprotocol.io/specification/2026-07-28/server/discover.md)，访问 2026-12-26）。

**长期任务：MCP Tasks 已从实验性核心迁到官方扩展 `io.modelcontextprotocol/tasks`，列为 Beta、目标并入 Core。** 扩展默认关闭、逐请求声明；Server 可对长耗时请求返回持久 `taskId`，客户端以 `tasks/get` 轮询、`tasks/update` 补充 `input_required` 所需输入、`tasks/cancel` 协作取消，可选订阅通知（[Tasks](https://modelcontextprotocol.io/extensions/tasks/overview.md)、[扩展](https://modelcontextprotocol.io/extensions/overview.md)，访问 2026-12-26）。它只覆盖一次请求，不定义负责人、接管或验收。

**边界**：MCP 不定义团队名册与角色、任务领取与租约、评审/审批记录、并发合并，也没有跨 Server 的 Agent 对话网络；`server/discover` 仅限单个 Server。把任务板包装成 Tools 是自定义适配，不是 MCP 内生协作语义。

## 2. A2A：最接近横向任务委派，但仍不是团队工作流

**当前稳定版 v1.0（2026-03-12 发布）**，以统一 Protobuf 语义模型定义三种等价绑定：JSON-RPC 2.0、gRPC、HTTP+JSON/REST（[发布](https://a2a-protocol.org/latest/blog/2026/03/12/a2a-protocol-ships-v10-production-ready-standard-for-agent-to-agent-communication/)、[v1.0 变更](https://a2a-protocol.org/latest/whats-new-v1/)，访问 2026-12-26）。2026-08-27 起成为 Linux Foundation 旗下 **AAIF Growth Stage** 项目，与 MCP 同一基金会（[治理公告](https://a2a-protocol.org/latest/blog/2026/08/27/a-new-chapter-for-a2a-joining-the-agentic-ai-foundation/)，访问 2026-12-26）。

用户发起请求，**A2A Client（Client Agent）** 调用 **A2A Server（Remote Agent）**，后者对 Client 不透明。**Agent Card** 描述身份、接口、能力、技能与安全要求；公开发现推荐 `https://{domain}/.well-known/agent-card.json`（RFC 8615），也支持注册中心或直接配置，但**规范未标准化注册中心 API**；Card 可带 JWS 签名（[发现](https://a2a-protocol.org/latest/topics/agent-discovery/)、[定义](https://a2a-protocol.org/latest/definitions/)，访问 2026-12-26）。

**任务模型**：Agent 可立即回 `Message`，或创建有唯一 ID 的 `Task`；`contextId` 聚合多轮与多个 Task。v1.0 状态含 `SUBMITTED`、`WORKING`、`INPUT_REQUIRED`、`AUTH_REQUIRED`、`COMPLETED`、`FAILED`、`CANCELED`、`REJECTED`；`COMPLETED/FAILED/CANCELED/REJECTED` 为终态，不可重启，追问需开新 Task。Message 有 user/agent 角色，Part 承载文本、文件或结构化数据；**Artifact** 是具体交付物，有独立 `artifactId`，可增量流式传输（[概念](https://a2a-protocol.org/latest/topics/key-concepts/)、[定义](https://a2a-protocol.org/latest/definitions/)，访问 2026-12-26）。

更新可轮询；若 Card 声明 `streaming`，用 SSE `SendStreamingMessage`/`SubscribeToTask` 接收状态与 Artifact 增量；若声明 `pushNotifications`，可配置 webhook 推送（[流式与异步](https://a2a-protocol.org/latest/topics/streaming-and-async/)，访问 2026-12-26）。**两者均为选配。** 安全上，Card 的 `securitySchemes` 声明 API Key、OAuth 2.0/OIDC、mTLS 等方式；凭据带外取得并经传输层（如 HTTP 头）携带，载荷不含用户身份；授权按技能/数据/动作由 Server 实现，需每请求认证、最小权限、任务按调用者隔离；二次凭据转 `AUTH_REQUIRED`，推送须认证并考虑防重放（[企业特性](https://a2a-protocol.org/latest/topics/enterprise-ready/)，访问 2026-12-26）。**它不提供成员目录、团队角色或 RBAC 引擎。**

**边界**：A2A Task 是远端 Agent 的一次工作，不是跨多人、多 Agent 的团队任务记录；不规定认领/租约/接管、合并或评审签核。产物新版本的关联明确由 Client 维护，**Artifact 版本谱系不在规范内**（[Task 生命周期](https://a2a-protocol.org/latest/topics/life-of-a-task/)，访问 2026-12-26）。`INPUT_REQUIRED` 只是待输入态，不等于可审计的团队审批。

## 3. ACP：Client 驱动的编码 Agent 会话

指 Zed 系 **Agent Client Protocol**。稳定线为 **v1**；**v2 自 2026-11-20 起为 Preview**，尚不冻结，远程传输也未进 v2 Preview（[公告](https://agentclientprotocol.com/announcements/acp-v2-preview.md)，访问 2026-12-26）。v1 唯一标准传输是 **stdio 上换行分隔的 JSON-RPC 2.0**：Client 启动 Agent 子进程，经 stdin/stdout 双向请求与通知；HTTP/WebSocket 远程传输仍为 RFD（[传输](https://agentclientprotocol.com/protocol/v1/transports.md)，访问 2026-12-26）。

Client 通常是编辑器/IDE，也可以是别的 UI 或另一 Agent；Agent 是自主改代码的程序，通常作为 Client 子进程。Client 管用户交互、环境与授权，Agent 管模型推理和工具执行。流程为 `initialize` → `session/new`（或 load/resume）→ `session/prompt` → 多条 `session/update` 通知（消息块、工具调用、计划等）→ 带 stop reason 结束；Client 可 `session/cancel`（[v1 概览](https://agentclientprotocol.com/protocol/v1/overview.md)、[Prompt Turn](https://agentclientprotocol.com/protocol/v1/prompt-turn.md)，访问 2026-12-26）。

Agent 可在工具执行前发 `session/request_permission`，Client 按用户设置返回选择；另有可选 `fs/read_text_file`、`fs/write_text_file` 和终端方法。但**权限请求只是信任约定**：文件/终端由 Client 执行并检查路径，协议本身不沙箱 Agent（[工具调用](https://agentclientprotocol.com/protocol/v1/tool-calls.md)、[文件系统](https://agentclientprotocol.com/protocol/v1/file-system.md)、[安全](https://agentclientprotocol.com/protocol/v1/security.md)，访问 2026-12-26）。

**为何不是团队总线**：它由单个 Client 驱动受监督的编码会话，不是可被任意同事发现的服务，也没有 Agent Card 式目录或异步任务认领/租约。即便 v1 支持子 Agent 子会话与 `session_message`，那也是同一 Client 监督树内的父子会话；规范明确 Client **不得转发**消息，双视图也不证明对端已处理完成（[Prompt Turn](https://agentclientprotocol.com/protocol/v1/prompt-turn.md)，访问 2026-12-26）。官方划界：程序需逐轮驱动 Agent 用 ACP；把任务交给独立 Agent 自行处理用 A2A（[协议关系](https://agentclientprotocol.com/get-started/related-protocols.md)，访问 2026-12-26）。IBM/BeeAI 的 Agent Communication Protocol 也曾简称 ACP，已并入 A2A、仓库于 2025-08 归档，与本文无关（同上，访问 2026-12-26）。

## 4. AG-UI：面向用户的 Run 事件流

**当前 release 为 1.0**（官方 2026-09-17 发布）；1.0 首次把 schema 与行为规则都写成规范（[1.0 发布](https://github.com/ag-ui-protocol/ag-ui/releases/tag/release%2F2026-09-17)，访问 2026-12-26）。角色只有 **producer**（Agent/代理/桥）与 **consumer**（UI/客户端 SDK/记录器/另一代理）。consumer 发一次 `RunAgentInput` 开启交换，producer 回一条**有序的带类型事件流**；thread 由多个 run 串起。方向固定：运行中 consumer 不再发消息；需外部输入时 run 以 interrupt 结束，答案放入下一次 run 继续（[架构](https://docs.ag-ui.com/spec/1.0/architecture.md)、[模式](https://docs.ag-ui.com/spec/1.0/basic/patterns.md)，访问 2026-12-26）。

事件共八族：运行/步骤生命周期、文本、工具调用、推理、状态（快照/JSON Patch delta）、活动、子 Agent、直通（RAW/CUSTOM）；仅 run 生命周期是 producer 必发（[事件族](https://docs.ag-ui.com/spec/1.0/events.md)，访问 2026-12-26）。标准传输为 **HTTP+SSE** 与可选 **HTTP+Protobuf**，也允许自定义传输（如 WebSocket），但语义不变；**规范不定义认证/授权**，归绑定与应用（[传输](https://docs.ag-ui.com/spec/1.0/basic/transports.md)，访问 2026-12-26）。故它适合把文字、工具进度、状态和交互等待呈递给用户，不适合做后端插件间的持久总线：换传输仍无成员/发现、任务所有权、租约或可审计审批。

## 5. 邻近方案（不进入对比表）

AGNTCY **SLIM** 是 Agent 协议的数据面与会话层，支持名字路由、点对点/群组会话及可选 MLS 端到端加密；其规范为个人 IETF 草案 `draft-mpsb-agntcy-slim-03`（2026-11-02），不是标准，也不定义团队任务语义（[IETF](https://datatracker.ietf.org/doc/draft-mpsb-agntcy-slim/)、[文档](https://slim.agntcy.org/latest/slim/slim-overview/)，访问 2026-12-26）。**ANP 1.2** 是最新规范集，含 `did:wba` 身份、描述/发现与即时消息 Profile，但 ANP-06 仍为草案、群组端到端加密 P6 仍为候选，生态较小（[索引](https://agent-network-protocol.com/specs/)、[白皮书](https://agent-network-protocol.com/zh/specs/1.2/white-paper)，访问 2026-12-26）。前者可留作跨网安全群组消息的传输候选，后者值得跟踪，均不进本轮对比表或 v0 基线。

## 6. 对比表

| 协议 | 发现/寻址 | “任务”语义 | 消息与交付 | 流式/异步 | 身份/授权 | 传输 | 典型边界 |
|---|---|---|---|---|---|---|---|
| **MCP 2026-07-28** | Host 配置；`server/discover` 仅查单个 Server，身份自报 | 可选 Tasks 扩展：一次长调用的持久句柄、轮询，Beta | tools/resources/prompts；无对等消息或团队交付模型 | 请求级 SSE；Tasks 可轮询/通知；Server 不发起请求 | HTTP OAuth 可选；stdio 环境凭据；无团队 RBAC | stdio、Streamable HTTP | Host→工具/上下文；Host 做编排 |
| **A2A v1.0** | Agent Card、注册中心或直接配置；注册 API 未标准化 | 状态机：SUBMITTED/WORKING/INPUT_REQUIRED/AUTH_REQUIRED/COMPLETED/FAILED/CANCELED/REJECTED；终态不可重启 | Message(role, Part)、Artifact；`contextId` 聚合；Artifact 版本谱系由 Client 管 | 轮询；SSE 与 webhook 推送均为能力选配 | Card 声明 OAuth/OIDC/mTLS 等；凭据带外；授权由 Server 实现 | HTTP(S)：JSON-RPC、gRPC、REST | 独立 Agent 间任务委派；不是团队记录 |
| **ACP v1（v2 Preview）** | 无跨组织运行时发现；Client 启动已配置的 Agent | 无任务看板；`session/prompt` 是一轮受监督会话，可取消 | `session/update`、双向权限/FS 请求；无持久任务队列 | 会话内通知流；stdio 本地连接；远程传输未进 v2 Preview | 本地进程信任 + Client 用户授权；权限是约定、非沙箱 | v1 标准仅 stdio JSON-RPC | 编辑器/宿主驱动编码 Agent |
| **AG-UI 1.0** | 无发现的 App→Agent 端点约定 | 无任务记录；run、step、interrupt/resume 是交互单元 | 31 种类型事件；一次输入→一条事件流 | HTTP+SSE 或 HTTP+Protobuf；可中断后新 run 续跑 | 协议不定义；绑定/应用负责 | HTTP 为主；可自定义绑定 | Agent 到用户界面/客户端的实时呈现 |

表内依据：MCP [规范](https://modelcontextprotocol.io/specification/2026-07-28)与 [Tasks](https://modelcontextprotocol.io/extensions/tasks/overview.md)；A2A [核心概念](https://a2a-protocol.org/latest/topics/key-concepts/)、[Task 生命周期](https://a2a-protocol.org/latest/topics/life-of-a-task/)与 [v1.0 变更](https://a2a-protocol.org/latest/whats-new-v1/)；ACP [v1 概览](https://agentclientprotocol.com/protocol/v1/overview.md)与 [v2 Preview](https://agentclientprotocol.com/announcements/acp-v2-preview.md)；AG-UI [1.0 规范](https://docs.ag-ui.com/spec/1.0.md)与 [事件族](https://docs.ag-ui.com/spec/1.0/events.md)（均访问 2026-12-26）。

## 7. 对 DSH 团队插件：分层判断

以下是调研判断，不是已定架构：

1. **Team API 掌握协作事实。** 成员与角色、任务 DAG 与领取/租约（epoch/fencing）、消息线程、幂等键、审批单及策略依据、审计、产物清单及其 Git commit/tree 引用，都只有一个权威写入方。Git 仍是代码与评审事实源，Team API 存引用而不复制“最新代码”。同一 Host 内插件互通直接走该 API，不必绕外部协议。
2. **MCP 适配器适合“把团队能力提供给 Agent”。** 在 Hub 上暴露受控 Team MCP Server：Resources 给任务/审批/团队说明，Tools 提供薄命令（读任务、领取、评论、交付、申请审批），每次按调用者身份调 Team API 并执行内部授权，不直接暴露可写数据库。长耗时适配调用可选 MCP Tasks，但它是 Beta、逐请求协商，**不能取代内部台账**。
3. **A2A 适配器适合“和外部 Agent 委派工作”。** Team Hub 发布受控 Agent Card，把入站 A2A Task 映射为“外部委托”子记录，保存 `taskId/contextId` 到内部任务的映射；把 `input_required`/`auth_required` 当待输入/凭据，不直接当审批通过；把 Team 事件转为 SSE 或认证后的推送。对外部 Agent 的授权、可见范围和幂等收敛在网关，内部 Team API 仍是事实源；默认不把每位成员的本机会话直接暴露为公网 Agent。
4. **ACP 与 AG-UI 是端侧/界面适配，不是团队总线。** DSH 的 ACP server 供编辑器/IDE 驱动编码 Agent；若提供 AG-UI，应把 Team API 的运行进度和待交互状态投影为 run 事件。`request_permission`、interrupt、MCP tool 调用都不等于“团队已批准”的持久记录。

**采用成本（判断）**：MCP 适配增量最小（DSH 已有 client），主要成本是版本/能力对齐；A2A 成本最高（Card、外部身份与授权、入站映射、SSE/webhook、多绑定），确有外部 Agent 委派需求再做；DSH 已有 ACP server 时其新增协议成本低，但只服务编辑器场景；AG-UI 仅在有实时前端需求时引入。

一句话：**让协议做翻译、鉴权与呈现，让 Team API 做状态机和治理。**

## 8. 仍需实测

- **DSH 0.3.0-rc.5 实际协商到哪版 MCP/ACP**、是否支持 2026-07-28 无握手与 Tasks 扩展，本次未查本机；不能由“最新规范”推定已支持，接入前须按双方版本/capability 实测。
- A2A v1.0 三种绑定、Card 签名/多租户的 SDK/网关覆盖，以及 ACP v2 Preview、远程传输（RFD）和 AG-UI 1.1 Draft，均非本轮可依赖的稳定能力。
