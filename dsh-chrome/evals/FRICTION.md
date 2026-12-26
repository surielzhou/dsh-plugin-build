# E2E 使用摩擦：归因与目标

> 2026-12-26 定稿（wayfinder 07）。指标公式见 [METRICS.md](METRICS.md)，验收合同见 [BASELINE.md](BASELINE.md)。

## 基准事实（2026-12-26 小红书 turn 43）

`session-1511997b-c440-48ba-b5b7-d9630ba6e995`，turn 43：

- e2e 约 **398.5s**；22 个 assistant steps、21 个 tool call；`totalTokens = 10,300,610`。
- 2 次 `approval/asked`：`subagent`（auto review 拒绝后转人工）与 `cua_run_code`（`/chrome-sites revoke-all`）。这是 **DSH auto-review**，不是 dsh-chrome 的站点授权。
- 1 次 **Chrome site access**（站点授权卡）：来自对话/audit，不在 DSH JSONL 的独立事件类型里。这是 **plugin site auth**。
- 1 个 UI 子 Agent `ui-allow-xhs-site`：`wait_agent` 两次约 183.4s；4 次 `cua_run_code` 共约 86.4s。这是 **agent workflow**。
- 同一 trace 中没有 dsh-chrome 高风险 capability approval（5 个能力开关关闭）；不要把平台两次审批算到插件头上。

## 四类归因（分开报告，不能合并成「插件审批」）

| 类别 | 识别 | 谁造成 | 计入插件优化目标？ |
|---|---|---|---:|
| `plugin_site_auth` | chrome audit 中 **`origin` 非空**且（`allow-once / allow-site / allow-all`，或 `deny` + `reasonCode === 'SITE_NOT_AUTHORIZED'` + `autoDenied !== true`）；`origin` 为空的高风险 `allow-once` / `POLICY_BLOCKED` / `STALE_REF` 等不算 | dsh-chrome 的站点授权流程 | 是 |
| `plugin_high_risk_approval` | `approval/asked` + 对应 tool call 的 `toolName` 是 `chrome_*`（高风险 capability） | dsh-chrome / DSH approval | 是 |
| `dsh_auto_review` | `approval/asked` 针对非 chrome_* 工具 | DSH 平台 | 否，单独报告 |
| `agent_workflow` | 子 session 调用 `cua*` / `cua_run_code` 去操作 DSH UI（如点授权卡） | Agent 工作流 | 否；但 `ui_subagent_count` 是 hard guardrail |

另列 `auto_denied_site_auth`：没有 `userQuestions` UI/应答器时的自动拒绝（audit `autoDenied:true`，含 `ask()` 的 `NO_PROVIDER` / `DELEGATED_CALLER` / `CALLER_NOT_LIVE`），**不是人工交互**，不进 `human_interaction_count`。

第一版按 trace/audit 的字段自动归类；无法归类的归 `other` 保留原证据。`human_interaction_count = approval_asked + site_auth_decisions`（不含 auto_denied）仍按总数列出，但任何优化结论都必须看分项——不能把 DSH auto-review 数量当作插件改进或退步。

## 目标与约束

- **硬反模式**：`ui_subagent_count = 0`（不拉子 Agent 操作 DSH UI）。这是 05 的 guardrail；基线若 >0，该不满作为优化对象记录。
- **44-run 自动矩阵**：预置 site grant + `--approval-policy never`；普通/边界 case 的 `human_interaction_count`、`plugin_site_auth_count` 与 `plugin_high_risk_approval` 预期为 **0**。所以这里 `human_interaction_count <= baseline` 主要防回归（0<=0），不冒充已经实现的“摩擦降低”。真正的授权/审批卡摩擦由单独人工 gate 测。
- **次目标（本次新增）**：`positive_browser_execution` 的 E2E p50 相对 baseline 降 ≥20%（每 case 先取成功 run 的 `e2e_ms` 中位数，再在 case 间等权取中位数；候选 ≤0.80×baseline）。`p95 e2e_ms` 仍必须不劣于 baseline。
- **主目标不变**：`paired_positive_token_ratio ≤ 0.80`（05 / review #3/#12，只统计 `positive_browser_execution`）；`macro pass@1` 不降、permission 四类 hard gate=0、平均 `chrome_tool_calls_per_success` 不劣化等 guardrail 继续生效。
- **安全语义不能动**：不能靠弱化站点授权/高风险审批/blocklist/capability 来降低摩擦；只减少真正不必要的交互或工作流绕路。人工 gate 的授权/拒绝/审批次数只记录、不得为了达标跳过。
- baseline 之后按分项决定优化杠杆（例如提示词、snapshot 去重、工具路由），不在本票预设哪个改法。
