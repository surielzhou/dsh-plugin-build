# 跨 Agent 安全与治理

Type: research
Status: resolved
Blocked by:

## Question

当任务说明、消息和产物可以来自其他 Agent 或人，并且插件能以用户权限执行工具时，主要有哪类安全/治理风险？对照 OWASP、MCP、A2A 与 DSH 自身权限/沙箱/审批机制，给出威胁→控制→验收证据的映射；明确 v0 必须有的安全门与可延后但需记录的残余风险。

产出：`dsh-team/docs/research/06-security-and-governance.md`。

## Answer

跨 Agent 的任务、消息、产物与工具结果一律按不可信内容处理（OpenAI/Microsoft/Anthropic 与 OWASP、MCP/A2A 一手资料均支持）；身份由 Hub 按连接认证与成员表赋值，禁止 token passthrough；审批要绑定参数并保持本机逐次 `allowed-once`，Hub 不能授予或代答本机权限；租约/幂等/合并只由 Hub 与 Git 平台单写者处理，旧 fencing token 写入零副作用；v0 需有任务级预算、跳数/限速/回路熔断、双端 kill switch；原始 Session 日志与密钥不上 Hub，Hub 审计与 DSH 本机日志可按同一 ID 关联。残余风险：模型层提示注入不可根治、DSH 审批不是团队审批、沙箱不覆盖网络/进程、append-only 不等于防篡改。详见 [安全与治理](../../../docs/research/06-security-and-governance.md)。
