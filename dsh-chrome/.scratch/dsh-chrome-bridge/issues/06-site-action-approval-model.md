# 站点授权与动作审批矩阵

Type: grilling
Status: claimed
Blocked by: 01, 05

## Question

结合 [DSH 接入与审批钩子调研](01-dsh-integration-hooks.md) 与 [扩展控制面与能力开关](05-control-surface-capabilities.md)，确定可开工的权限模型：

- **站点怎么定义**：scheme+host？是否含端口、eTLD+1、子域、localhost、file://？一次授权覆盖哪些标签/请求？
- **授权选项**：Allow once / Allow for this site / Allow for all sites / Decline 的准确语义、存储位置与生命周期、allowlist/blocklist 怎么维护；没有权限管理页面时，最小可用的查看/撤销入口是什么（配置文件、命令、DSH 设置页等）。
- **动作分级矩阵**：哪些只读操作免确认；哪些动作（点击/输入/提交/导航）默认逐次确认；哪些永远交还用户（密码/验证码/支付/删除/对外发送/权限变更/可疑上传下载等）；history、JS eval、完整 CDP 各自规则。
- **强制点与防伪造**：审批在 DSH 哪个钩子执行、如何从非模型层确定真实 origin 与动作类型（不靠模型自报）、审批上下文如何绑定到具体工具调用；超时/拒绝/中断后如何继续。
- **审计**：记录哪些字段（时间、Session、origin、工具名/动作、允许/拒绝）、脱敏规则、保存位置/保留期、如何清除。

给出推荐的权限状态机与动作矩阵，并请用户确认。
