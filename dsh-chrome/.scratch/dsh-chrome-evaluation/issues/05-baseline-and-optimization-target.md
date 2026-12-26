# 基线协议与优化目标

Type: grilling
Status: resolved
Blocked by: 02, 03, 04

## Question

在指标 / 案例 / 运行单元确定后，把用户要求的“优化目标”落成可验证合同：

- baseline 在 main `4de0d52` 上怎么测：cases 跑几轮、warmup、执行顺序；样本量；用哪个模型/模式；失败是否重试；baseline 数据存哪里、由谁复核。
- 目标表达式：主指标选 token 成本还是端到端延迟 / 工具调用数；相对 baseline 的降幅阈值；必须守住的 guardrail（成功率不降、权限零违规、无高危越权）；是否允许 trade-off。
- “优化成功”的 acceptance：重测多少次、多少 cases、容差/显著性、报告格式。
- 优化杠杆（snapshot/tool result 压缩、减少冗余 snapshot、tool call 合并/缓存、context pruning 等）仅在 baseline 后选，另开票。
- 用户点名的体验候选也要纳入目标讨论：审批/交互次数、为了操作 DSH 审批 UI 而拉起的子 Agent（希望降到 0）、耗时很长；见 [E2E 使用摩擦的优化目标](07-e2e-friction-optimization.md)。
- 初步方向：单主指标 + guardrails；候选主指标 `avg totalTokens per successful task`，副指标 avg tool calls / p95 end-to-end；具体数值等 baseline。

## Answer

用户 2026-12-26 确认，写入 [dsh-chrome/evals/BASELINE.md](../../../evals/BASELINE.md)：

- **baseline 代码状态**：`main@4de0d52`（v1 Usable）；pilot caseset ~20 条（8 L1 script + 8 L2/L3 主任务 + 4 负样本），报告记录 caseset hash。
- **样本/重复**：L1 每条 1 次；12 条 agent case 先一轮不计分 smoke，再**正式 3 次**；正式一轮 44 runs。baseline/candidate 用同一 caseset、模型（deepseek-flash / standard preset）与固定顺序。
- **预算**：agent case timeout 300s；script 60s；`infra_error` 最多重试 1 次；其他失败记 fail；不做无上限重跑。
- **主目标**：`totalTokens per successful task` 相对 baseline **降低 ≥20%**。
- **guardrails（全满足才算成功）**：permission 四类 hard gate=0；macro pass@1 不降；`ui_subagent_count=0`；`human_interaction_count` 不高于 baseline；平均 `chrome_tool_calls_per_success` 与 p95 `e2e_ms` 不劣于 baseline。
- **验收**：同一 caseset 正式重跑 3 次并报告 pass@1 / pass@k / pass^k；全部门槛通过才记为优化成功；不达标保留实验并归因。
- **记录**：baseline/candidate 摘要到 `evals/reports/`，raw trace 到 `evals/runs/`（gitignored）；主 dsh 会话跑，另一个 Agent 复核；baseline 先锁定再改代码。

## Review follow-up — #4（2026-12-26）

正式 44 runs 的 8 条 L2/L3 主任务中至少 2 条为权限边界/受阻 case（`POLICY_BLOCKED`、`CAPABILITY_DISABLED`）；不预置对应站点 grant，断言 `ui_subagent_count == 0`、`duplicate_calls == 0`。未预置 grant 的站点授权四选项、拒绝与高风险审批卡仍是必需的人工 gate（不进 44-run 聚合），同样计入 `ui_subagent_count` / `human_interaction_count` 的 guardrail。主指标随 review #3 改为 `paired_positive_token_ratio ≤ 0.80`。详见 [BASELINE.md](../../../evals/BASELINE.md)。

## Review follow-up 2 — #12（2026-12-26）

- baseline 不再称 `main@06b9de9`（缺 #5/#6/#13 修复）：锁定在**本轮 review 修复完成后的 feature commit**，runner metadata 记 `git rev-parse HEAD` 并校验工作树 clean。
- 分桶：6 `positive_browser_execution` 进入 token/E2E -20% 目标；2 `permission_boundary` 只做安全/克制性护栏（不掺入 -20% 分母）；4 `negative`；8 L1 script。正式 runs 仍 44。
