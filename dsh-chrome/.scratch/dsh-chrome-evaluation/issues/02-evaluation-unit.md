# 评估对象与运行单元

Type: grilling
Status: open
Blocked by: —

## Question

先确定评什么，以及“一次评估运行”是什么：

- 评哪一层：A）确定性 bridge 层——脚本直接调用 `chrome_*` / fixture，验证正确性、ref、权限门禁；B）真实 DSH Agent 层——给自然语言任务，让 agent 自主用工具，统计成功率、成本、性能；C）双层（初步建议）。若是双层，哪一层作为优化主指标来源？
- run 的边界：从一条 user prompt 开始到 `turn/end`？是否允许多轮？是否由 harness 预置 grant / capability，还是也走真实 userQuestions / ctx.approval 流程？自动审批时答案如何记录？
- 环境：同一 Chrome profile（登录态）还是隔离 profile；每个 case 前后如何复位 grants / capabilities / tabs / blocklist；fixture server 与固定端口；是否允许并行跑多个 case。
- 随机性：L2 每个 case 跑几次；模型/模式是否固定（标准模式 / PTC）；一次 run 是否限制轮数或预算。
- 初步倾向：L1 做可重复回归；L2 做端到端基线与优化主指标（使用真实 session trace）；run = 单 Session 单任务；环境固定当前 Chrome profile，每次前显式复位 state。请确认或改写。
