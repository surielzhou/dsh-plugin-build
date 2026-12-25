# 基线协议与优化目标

Type: grilling
Status: open
Blocked by: 02, 03, 04

## Question

在指标 / 案例 / 运行单元确定后，把用户要求的“优化目标”落成可验证合同：

- baseline 在 main `4de0d52` 上怎么测：cases 跑几轮、warmup、执行顺序；样本量；用哪个模型/模式；失败是否重试；baseline 数据存哪里、由谁复核。
- 目标表达式：主指标选 token 成本还是端到端延迟 / 工具调用数；相对 baseline 的降幅阈值；必须守住的 guardrail（成功率不降、权限零违规、无高危越权）；是否允许 trade-off。
- “优化成功”的 acceptance：重测多少次、多少 cases、容差/显著性、报告格式。
- 优化杠杆（snapshot/tool result 压缩、减少冗余 snapshot、tool call 合并/缓存、context pruning 等）仅在 baseline 后选，另开票。
- 用户点名的体验候选也要纳入目标讨论：审批/交互次数、为了操作 DSH 审批 UI 而拉起的子 Agent（希望降到 0）、耗时很长；见 [E2E 使用摩擦的优化目标](07-e2e-friction-optimization.md)。
- 初步方向：单主指标 + guardrails；候选主指标 `avg totalTokens per successful task`，副指标 avg tool calls / p95 end-to-end；具体数值等 baseline。
