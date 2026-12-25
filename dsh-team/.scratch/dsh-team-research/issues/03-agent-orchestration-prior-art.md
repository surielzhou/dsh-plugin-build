# 多 Agent 协作与编排先例

Type: research
Status: resolved
Blocked by:

## Question

对照至少 4 个有官方一手资料的 Agent 协作/编排系统或产品（如 Claude Code Agent Teams、OpenAI Agents SDK、Microsoft Agent Framework/AutoGen、LangGraph、CrewAI、Google ADK 等，择有代表性者），它们如何表达委派、共享任务、消息、状态、人工审批、持久化恢复、并行写入隔离与成本/失败控制？哪些模式值得被 DSH 团队插件借鉴，哪些只是单进程编排、不能直接当多人协作层？

产出：`dsh-team/docs/research/03-agent-orchestration-prior-art.md`。

## Answer

对照 Claude Code Agent Teams（实验性、单会话本机）、OpenAI Agents SDK（handoff/agent-as-tool 编排，Session 只是记忆且 `session_id` 不认证）、Microsoft Agent Framework（图工作流 + superstep checkpoint + RequestInfo/Durable Extension）、LangGraph（图状态 + checkpointer + interrupt/resume，重放需幂等）与 CrewAI（角色化 Crew/Flow + 任务验收 + human feedback），五者核心均是单应用/单 run 或单图编排，团队身份、成员、租户授权留给宿主，恢复也不保证外部副作用恰好一次。可借：共享任务账本与依赖、显式交接信封、durable checkpoint、独立审批门禁、隔离工作区+产物引用、身份/租户独立层、预算与回路控制。详见 [多 Agent 协作与编排先例](../../../docs/research/03-agent-orchestration-prior-art.md)。
