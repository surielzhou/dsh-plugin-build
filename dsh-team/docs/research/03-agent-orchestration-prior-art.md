# 多 Agent 协作与编排先例

> 访问日期：2026-12-26。范围：只调研外部一手资料，不决定 DSH 拓扑，也不改 DSH 配置。正文的“事实”来自官方文档、仓库或包索引；“分析”是对多人、多 DSH 实例的推论。

## 资料口径与总判断

截至访问日，PyPI 查询到 [`openai-agents`](https://pypi.org/project/openai-agents/) 0.30.0、[`agent-framework`](https://pypi.org/project/agent-framework/) 1.29.0、[`langgraph`](https://pypi.org/project/langgraph/) 1.3.6、[`crewai`](https://pypi.org/project/crewai/) 1.15.54。Claude Code 文档没有整页版本号，Agent Teams 页明确其为实验性、默认关闭，并提到 v2.1.317 起的行为；所读 MS Learn 页尾更新时间介于 2026-08-25 与 2026-12-18，Go SDK 仍在 public preview。这些是文档/包版本口径，本次没有安装或压测任何一个系统。

**总判断（分析）：** 五者本质都是“一个应用内的一次或一组 run”的编排器；即使支持跨进程、分布式 worker，也未把成员目录、自然人身份、授权和租户治理作为核心原语。值得借的是状态机、恢复、交接、审批与隔离语义，不是直接拿来做跨组织团队服务。

## 1. Claude Code Agent Teams（实验性）

**事实。** 官方 [Agent Teams](https://code.claude.com/docs/en/agent-teams) 是会话内协作：lead 会话创建 teammates，各自拥有独立上下文，可按名字直接互发消息。共享任务表只对带 Task 工具的 agent 生效，状态为 `pending`/`in_progress`/`completed`，可声明依赖并由完成事件解锁；lead 可指派，teammate 可自领。团队配置、任务与每人 JSON mailbox 存在 `~/.claude/teams/{team}/`、`~/.claude/tasks/{team}/` 和 inbox 文件中，消息写入成功才算发送。

权限提示回到 lead；agent 之间通过 `SendMessage` 发的消息不能代替用户批准权限。`TaskCreated`、`TaskCompleted`、`TeammateIdle` 钩子可用退出码 2 阻止建/完成任务或要求继续。文档明确：每会话只有一个团队、无嵌套团队、lead 固定；退出再 resume 会使 in-process teammates 停止，任务状态也可能滞后。没有自动 worktree：官方建议拆清文件所有权，避免同文件覆盖；扩员使 token 线性增长，建议通常从 3–5 人起步。

**分析。** 这是最接近 DSH 现有 Agent Teams 的先例，但仍是本机、单会话、实验性的编排：任务表和 mailbox 是本地协调文件，不是跨机/跨组织任务服务。可借任务状态、依赖解锁、消息与审批分离；其自领不等于多人并发下的安全抢占，team 配置也不是身份系统。

**来源（官方，访问 2026-12-26）：** [Orchestrate teams of Claude Code sessions](https://code.claude.com/docs/en/agent-teams)。

## 2. OpenAI Agents SDK

**事实。** [Agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/) 把控制流交给 LLM（handoffs、agents as tools）或代码（顺序、循环、并行）。`Handoff` 把当前对话控制权转给专业 agent，默认不会自动回到原 agent；`Agent.as_tool()` 则由 manager 保留控制并汇总结果。官方核心原语中没有共享任务板，运行单位是 `Runner.run` 的一次 run，内容为 Responses 风格 messages/items。

[`Session`](https://openai.github.io/openai-agents-python/sessions/) 按 `session_id` 自动存取对话历史，支持 SQLite、Redis、SQLAlchemy 等后端；它只是记忆层。审批暂停另由 [`RunState`](https://openai.github.io/openai-agents-python/human_in_the_loop/) 保存和继续；长期跨进程编排可接 Temporal、Dapr、DBOS 等外部集成。官方明确：`session_id` 只用于选历史，不认证用户、不授权访问；应用负责授权，并可在自定义 Session 中按调用上下文做租户路由。

人工审批用工具的 `needs_approval` 或回调；暂停后 `RunResult.interruptions` 给出 `ToolApprovalItem`，经 `result.to_state()`、`state.approve/reject()`，再 `Runner.run(agent, state)`。审批面覆盖 handoff 与嵌套 `Agent.as_tool()` 的外层 run，可按 call ID 单次决定或 sticky 决定；后者对共享同名 shell/patch 工具可能跨 agent 生效，权限不同时应逐次批准。Guardrails 用输入/输出/工具校验和 tripwire；Tracing 记录 generation、tool、handoff、guardrail 等 span，可用 `group_id` 串联多个 run，且默认可能含敏感输入输出，需配置。它们是质量与可观测机制，不是授权。

文件隔离由 `SandboxAgent`、`Manifest`、`SandboxRunConfig`、session state/snapshot 提供；隔离强度取决于后端。Unix-local 在 Linux 不提供 OS 级隔离，macOS 无网络隔离；不可信命令应改用 Docker 或托管后端。并行由代码或工具调用表达，`max_turns` 限制轮数，`ToolExecutionConfig.max_function_tool_concurrency` 限制本地函数并发；有 Usage/Tracing 可做计量，但未见跨团队预算或配额原语。

**分析。** 最值得借的是“交接控制权”与“保留控制权”的区别、绑定 call ID 的审批，以及会话/暂停运行状态分离。它不解决共享任务 DAG、成员或跨组织身份；跨 worker 只是存储后端或外部 durable 集成，不能把 Session ID 当权限。

**来源（官方，访问 2026-12-26）：** [Agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/) · [Sessions](https://openai.github.io/openai-agents-python/sessions/) · [Human-in-the-loop](https://openai.github.io/openai-agents-python/human_in_the_loop/) · [Guardrails](https://openai.github.io/openai-agents-python/guardrails/) · [Tracing](https://openai.github.io/openai-agents-python/tracing/) · [Sandbox agents](https://openai.github.io/openai-agents-python/sandbox/guide/) · [Running agents](https://openai.github.io/openai-agents-python/running_agents/)。

## 3. Microsoft Agent Framework

**事实。** 官方称其为 AutoGen 与 Semantic Kernel 的直接后继。[Overview](https://learn.microsoft.com/en-us/agent-framework/overview/) 列出 Agents、Harness、Workflows；核心同时覆盖 .NET/Python（Go 为 preview）。[Workflow concepts](https://learn.microsoft.com/en-us/agent-framework/concepts/workflows/) 以 `WorkflowBuilder`、类型化 executor、edge 和 superstep 为图式模型，内置 Sequential、Concurrent、Handoff、Group Chat、Magentic 模式；Python 另有实验性 functional API。任务以类型化消息/事件表示，共享状态用工作流作用域下的 scoped state（如 `QueueStateUpdateAsync`/`ReadStateAsync`）；其他 executor 在下一 superstep 才看见更新。官方提醒：复用含可变状态的工作流/executor 会泄漏数据；应按请求新建，或实现 `IResettableExecutor`。

[`CheckpointManager`/`CheckpointStorage`](https://learn.microsoft.com/en-us/agent-framework/workflows/checkpoints) 在 superstep 末尾保存 executor 状态、待处理消息、请求/响应及共享状态；提供 InMemory、File、Cosmos 存储，并支持从 checkpoint 新建 run。人工输入走 `RequestInfoExecutor` 或 Python `ctx.request_info()`，发出 `RequestInfoEvent`，外部提交带类型的响应；checkpoint 会保存待处理请求，恢复时重新发出。checkpoint 存储必须视为受信任的私有基础设施，不能加载不可信来源。

[`Durable Extension`](https://learn.microsoft.com/en-us/agent-framework/hosting/durable-extension) 把 agent、orchestration 与图工作流接到 Durable Task Scheduler/Azure Functions 或自托管 worker 上，可跨 stateless worker 恢复长期运行与等待；它说明已完成的 agent 调用不会重跑，但外部写入可能重复，工具与 activity 必须幂等。等待人工输入不消耗计算或模型 token；session TTL、历史保留与容量需单独配置。并发由 Concurrent 编排或 fan-out/fan-in 边表达，成本计量依托宿主/可观测集成，未见内置跨团队 token 预算。

**分析。** 这是五者中分布式持久化叙事最强的一个，但仍以“一个应用的工作流”为单位，不是组织身份或成员系统；自托管宿主自行负责 API、认证与网络。工作流核心也没有通用 worktree/OS 沙箱原语，审批不等于隔离，checkpoint 回滚不等于撤销文件或外部副作用。

**来源（官方，访问 2026-12-26）：** [Overview](https://learn.microsoft.com/en-us/agent-framework/overview/) · [Workflow concepts](https://learn.microsoft.com/en-us/agent-framework/concepts/workflows/) · [Workflow state](https://learn.microsoft.com/en-us/agent-framework/concepts/workflows/state) · [Checkpoints](https://learn.microsoft.com/en-us/agent-framework/workflows/checkpoints) · [Human-in-the-loop](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop) · [Durable Extension](https://learn.microsoft.com/en-us/agent-framework/hosting/durable-extension)。

## 4. LangGraph

**事实。** [Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api) 把工作流定义为共享 state channels、nodes 与 edges；节点返回部分更新，由 reducer 合并，父子图可共享或隔离状态。`Send` 动态 fan-out 同一种 worker，`Command(update=..., goto=...)` 同时更新与路由，`Command(resume=...)` 用于恢复；消息通道通常用 `add_messages` reducer。

[`Checkpointers`](https://docs.langchain.com/oss/python/langgraph/checkpointers) 在每个 superstep 边界保存 `StateSnapshot`，以 config 中的 `thread_id` 为主键，并可进一步用 `checkpoint_id` 取历史；同时保存 node/task 级 writes，使同一 superstep 中已成功节点无需重跑。`BaseCheckpointSaver` 可接 SQLite/Postgres 等后端，`durability="exit"|"async"|"sync"` 在性能与崩溃恢复间取舍；`Store` 另存跨 thread 的长期数据。生产持久化必须用外部数据库，`MemorySaver` 重启即失。

[`Interrupts`](https://docs.langchain.com/oss/python/langgraph/interrupts) 用 `interrupt(JSON payload)` 暂停并依赖 checkpointer；同一 `thread_id` 以 `Command(resume=value)` 继续，可校验 `response_schema`，多个并行中断可按 ID 映射恢复。关键是节点会从头重放，`interrupt()` 前的代码与副作用会再执行，因此须幂等，最好把副作用放在审批之后或独立节点。图运行时本身不提供 worktree/OS 沙箱，隔离只是逻辑状态；节点与工具仍在宿主进程中执行。并行节点在同一 superstep 运行，`recursion_limit` 限制 superstep 数而非 token 预算；有节点缓存可选。

**分析。** 它最适合借“显式状态机、每步可查、可恢复、可时间旅行/分叉”，但属于单个 thread/图的运行语义；没有成员、团队或租户身份。`thread_id` 是状态查找键，不是 ACL 主体。把图部署成服务只增加运行托管，不自动变成多团队协作系统。

**来源（官方，访问 2026-12-26）：** [Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api) · [Checkpointers](https://docs.langchain.com/oss/python/langgraph/checkpointers) · [Interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts) · [Persistence](https://docs.langchain.com/oss/python/langgraph/persistence) · [Workflows and agents](https://docs.langchain.com/oss/python/langgraph/workflows-agents)。

## 5. CrewAI v1.15.54

**事实。** [Crews](https://docs.crewai.com/v1.15.54/en/concepts/crews) 是由角色化 agents 与 Tasks 组成的团队，默认 sequential；`Process.hierarchical` 由 manager agent 分派与验收。`allow_delegation=True` 会自动给 agent “Delegate work to coworker”和“Ask question to coworker”工具。[Flows](https://docs.crewai.com/v1.15.54/en/concepts/flows) 则用 `@start`、`@listen`、`@router` 和共享 `self.state` 做事件驱动编排，也可把多个 Crew 串起来。

[Tasks](https://docs.crewai.com/v1.15.54/en/concepts/tasks) 用 `description`、`expected_output`、`agent`、`context`（依赖前序任务）、`output_file`、`output_json`/`output_pydantic`、`guardrails` 与 `guardrail_max_retries` 表示工作与验收；结果封装为 `TaskOutput`。`async_execution` 让任务异步，`Crew.max_rpm` 限全队请求速率，`usage_metrics` 汇总 token。Flow 的 `@human_feedback` 可暂停收集反馈并按 `emit` 分支；Task 的 `human_input=True` 让人类审阅该任务最终答案。

状态可放 `Flow.state`，用 `@persist` 或 `CheckpointConfig` 保存；`Crew`、`Flow`、`Agent` 都支持 `checkpoint=True`、`CheckpointConfig` 与 `from_checkpoint()`，后端有 `JsonProvider`、`SqliteProvider`。官方警告：自动 checkpoint 写入是 best-effort，失败只记日志、运行继续；恢复不会还原 lambda/闭包或可调用 guardrail。默认不提供 worktree/OS 沙箱，文件写入是宿主文件；隔离需借助外部工具或执行器。

**分析。** CrewAI 的任务字段与“角色分工 + 人工反馈”值得借；它仍是单个应用的 Crew/Flow，默认本地 JSON/SQLite，不是多人、多节点共享事实源。其自动 checkpoint 偏“容错便利”，不足以充当强一致任务账本或审计记录。

**来源（官方，访问 2026-12-26）：** [Crews](https://docs.crewai.com/v1.15.54/en/concepts/crews) · [Tasks](https://docs.crewai.com/v1.15.54/en/concepts/tasks) · [Flows](https://docs.crewai.com/v1.15.54/en/concepts/flows) · [Collaboration](https://docs.crewai.com/v1.15.54/en/concepts/collaboration) · [Checkpointing](https://docs.crewai.com/v1.15.54/en/concepts/checkpointing)。

## 可借鉴模式（分析）

1. **共享任务账本，带依赖、验收与领取租约。** 借任务状态/依赖和 `expected_output` 验收，但把“自领”改为服务端 `claim`：`task_id + owner + lease_until + version`，用 CAS/lease 授权写；agent 自报完成不等于验收通过。适用条件：有唯一权威任务库；跨 DSH 写入都经它，租约接管后用 fencing token 拒绝旧 worker。
2. **显式交接信封。** 交接要写清目的、输入、验收标准、接收者、截止期，以及“转移控制权”还是“请求协助并返回控制权”；handoff 不自动回原 agent。适用条件：人/DSH 实例间都能校验消息 schema 与相关性；一次只有一个责任人。
3. **durable checkpoint + resume，但把副作用另算。** 在确定性边界保存状态、版本与等待中的审批；恢复令牌要带版本，重放前先查副作用是否已发生。适用条件：任务状态有稳定 ID 与 schema，写入有单写者或乐观并发；外部写用幂等键/去重表。
4. **审批是独立门禁对象，不是聊天消息。** 绑定操作指纹/参数哈希、审批人身份、项目范围、有效期；区分单次与长期授权，执行前重新校验权限。适用条件：有可信身份与 ACL；agent 消息不能充当批准，审批也要有持久记录与过期。
5. **隔离工作区，用产物引用交接。** 每个任务/分支独立 worktree 或容器，交接的是 commit、patch、测试报告、产物摘要，而非整段 transcript。适用条件：Git/CI 是代码事实源，对象存储可鉴权；接收者能验证来源，避免“复制对话当交付”。
6. **身份、项目与租户是独立层。** 任务、消息、checkpoint 都以 `org/project/actor` 为访问控制维度；`thread_id`/`session_id` 只用于寻址，不能认证。适用条件：有共享 Hub/DB 时由服务端统一鉴权，跨组织共享须显式授权和保留策略。
7. **预算、重试与并发是一等控制。** 参考 `max_turns`、`max_rpm`、`recursion_limit`、`guardrail_max_retries` 与 token usage，按任务、attempt、团队配额执行；审批等待不应计 token，但重试会叠加。适用条件：调用方能计量到人/团队，配额在派发前检查，耗尽后转人工或排队，而非无限重试。

## 不能直接移植的原因（分析）

1. **缺少团队身份与授权。** 五个核心都把身份、成员、租户、API 鉴权留给宿主；OpenAI 文档甚至明说 `session_id` 不认证用户，LangGraph 的 `thread_id` 只是主键。DSH 跨人、跨机必须先建身份、项目成员与读写授权。
2. **检查点/共享任务不是多写者协调协议。** 它们保障一次 run/thread 的恢复，不保证多个 DSH 同时修改任务与仓库时不会互相覆盖；需要唯一权威、CAS/租约、版本冲突与审计，并配合 Git 的分支/PR 约束。
3. **恢复不等于副作用恰好一次。** 节点/工具重放、checkpoint 后外部写重复，是这些文档自己指出的风险；直接移植会把重复提交、重复消息或重复文件写带入真实团队流程。
4. **“人类同事”不能按 agent 建模。** 这些系统没有面对多人的成员目录、在线状态、已读回执、升级路径与委托授权；把人也做成 teammate/tool 会丢失责任归属与可执行权限边界。
5. **运行假设不同。** Claude 的团队是实验性且绑定单会话，其他是面向单应用的 run/flow；DSH 的多实例离线、长时租约、审批挂起与跨机恢复需要独立服务与保留策略。即使商业托管层可能补足部分治理，本次核对的框架核心仍未提供，不能据此假设可用。

**仍不确定：** 以上是文档研究，未安装验证五个系统的故障恢复、并发写入或性能；Claude Agent Teams 仍是实验特性，存储/行为可能变；各框架的商业托管版本（如 Foundry、CrewAI AMP）可能另有组织治理，本笔记只覆盖所引官方核心文档；明确“没有某原语”仅指本次所读文档未提供，不等于产品整体绝对不存在。
