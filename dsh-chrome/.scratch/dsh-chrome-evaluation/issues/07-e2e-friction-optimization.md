# E2E 使用摩擦的优化目标

Type: grilling
Status: resolved
Blocked by: 02, 04

## Question

用户对 2026-12-26 小红书搜索 e2e 提出三个优化点：

1. **过多审核流程**
2. **拉起子 Agent 尝试操作 DSH（点审批 UI）**
3. **耗时很长**

初看当前 session turn 43 的 trace（`session-1511997b…`，后续应复算）：

- 从 `turn/start` 到 `turn/end` 约 **398.5s**；到搜「新中式」Enter 成功约 **263.5s**（4m23s）；22 个 assistant step、21 个 tool call。
- `approval/asked` **2 次**：`subagent`（auto review 拒绝后转人工）和 `cua_run_code`（`/chrome-sites revoke-all`）；另有 1 次 `Chrome site access` 站点授权（来自对话，未在 JSONL 类型里单列）。
- 1 个 UI 子 Agent（`ui-allow-xhs-site`）；`wait_agent` 两次共 **183.4s**；4 次 `cua_run_code` 共 **86.4s**。
- token：input 13,904 / output 11,122 / cacheRead 10,275,584 / total 10,300,610。

需要决定：

- 这些摩擦如何归因到 plugin（站点授权、工具/快照设计、提示词）、DSH auto-review/审批策略、Agent 工作流（自选 UI 子 Agent、重复 snapshot）？不能把平台 auto-review 和插件审批混为一谈。
- 哪些进目标：per-task 人工确认次数、等待/交互时长、UI 子 Agent 数、端到端耗时、steps、tool calls、tokens？是否把「为操作 DSH UI 而拉起子 Agent」定为反模式并设 target=0？
- 哪些不能动：站点授权/高风险审批的安全语义不能弱化；只减少不必要的摩擦（例如避免为授权再起 UI 子 Agent、避免重复提示、优化交互提示），不能绕过权限。
- baseline 之后，这三点各自怎样算「已优化」。

## Answer

用户 2026-12-26 确认，完整归因与目标写入 [dsh-chrome/evals/FRICTION.md](../../../evals/FRICTION.md)：

- **四类归因**：`plugin_site_auth`、`plugin_high_risk_approval`、`dsh_auto_review`（非 chrome_* 工具的 approval/asked）、`agent_workflow`（为操作 DSH UI 拉起、调用 cua* 的子 Agent）；只有前两类中可归到 dsh-chrome 的计入插件优化目标，四类都必须分别报告。seed trace：2 次 approval 是 DSH auto-review，1 次 site auth 是插件，1 个 UI 子 Agent 是 workflow。
- **E2E 次目标**：成功正向任务的 `e2e_ms` p50 相对 baseline 降 ≥20%（每 case 先取成功 run 的中位数，再跨 case 等权取中位数；candidate ≤0.80×baseline）；p95 仍必须不劣于 baseline。主要 `paired_positive_token_ratio ≤0.80` 不变。
- **自动矩阵**：44-run 预置 grant + `--approval-policy never`，所以普通/边界 case 的 `human_interaction_count`、plugin site-auth prompts、plugin 高风险 approval 预期为 0；`human_interaction_count <= baseline` 只是防回归（0<=0），不冒充降低摩擦。真实授权/审批卡摩擦只看单独人工 gate。
- **不改安全语义**：不能靠弱化站点授权/blocklist/capability/高风险审批来达标；`ui_subagent_count=0` 继续是 hard guardrail。baseline 之后再选具体优化杠杆。

## Review follow-up 2 — #11 / #12（2026-12-26）

- `plugin_site_auth` 只统计 audit 中 `origin` 非空的 site-auth decision；高风险 `allow-once`（origin 空）不重复计；无 UI 的 `autoDenied:true` 拒绝单列 `auto_denied_site_auth`，不算人工交互。
- E2E p50 -20% 次目标只统计 `positive_browser_execution`（6 条），`permission_boundary` 不进分母。详见 FRICTION/METRICS/BASELINE。
