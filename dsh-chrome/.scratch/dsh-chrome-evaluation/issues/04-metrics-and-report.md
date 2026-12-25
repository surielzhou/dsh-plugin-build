# 指标与报告口径

Type: grilling
Status: open
Blocked by: 02, 03

## Question

结合已核对的 trace/audit 事实，把指标口径写死：

- **权限**：未授权读/写次数、越权尝试与被拒次数、授权提示数、四选项选择分布、all-sites/blocklist 事件、每次高风险审批是否独立、拒绝是否零副作用——哪些是 hard gate，哪些只观察？
- **工具调用**：总调用数、失败数与错误码、重复调用/重试、每次成功任务的调用数、snapshot 次数与大小、`STALE_REF` 次数；按 `chrome_*` 工具与 act action 区分。
- **成本**：`usage` 的 inputTokens / outputTokens / cacheReadTokens / cacheWriteTokens / totalTokens 如何聚合；分母用 per-task 还是 per-successful-task；是否计入子 Agent 会话；是否要折算美元（当前先不依赖价格表）。
- **性能**：`tool/call`→`tool/result` 的每工具延迟、从 `user/message`→`turn/end` 的端到端耗时、p50/p95、timeout；快照大小是否算性能成本。
- **成功率**：每 case 外部 assertion 怎么判 pass/fail；pass@1 还是多次取最优；部分完成怎么计；不靠 LLM judge。
- **综合分**：是否不用任意加权总分，改为 hard gate + 多指标并排？报告的机器可读 JSON schema 与 Markdown 摘要、baseline 对比方式。
- 初步倾向：permission 零违规与 case assertions 为硬门；报告 token / 耗时 / 调用数的分布；baseline 与候选使用同一 case 集与同一口径。
