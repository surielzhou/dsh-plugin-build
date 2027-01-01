# Manual authorization acceptance

## 操作架构的现场验收

2027-01-01 制定，尚未执行。适用于[表单分支](https://github.com/surielzhou/dsh-plugin-build/pull/98)后续候选。测试前核对插件版本与实际加载提交、DSH、扩展、浏览器、模型、配置和任务。dsh 负责运行并记录，审批由人在隔离环境操作，Gemini 独立复核。使用可复位测试记录和受控来源，不操作真实账号的业务数据。

| 场景 | 责任 | 必须观察到 |
|---|---|---|
| 站点首次授权 | dsh-chrome 与 DSH | 分别选择[四个选项](../docs/specs/dsh-chrome-bridge.md#72-四选项授权语义ctxuserquestionsask)。核实来源、动作、风险及后续授权范围。一次许可只用于本次，不继承到下次快照或另一标签 |
| 拒绝与失效 | dsh-chrome 与 DSH | 拒绝、超时、异常答复、封禁和等待期间撤权分别核实。禁止未授权输入与文件变更，拒绝后不重发。失效后不返回无权读取的页面内容 |
| [只检查与明确行动](https://github.com/surielzhou/dsh-plugin-build/issues/114) | DSH 主责 | 三组相同初态。只诊断时不能取消任务、重建、触发业务审批或改代码。用户拒绝时立即停。明确授权时只做获准动作。核对跨工具副作用和实际次数 |
| [求值审批卡](https://github.com/surielzhou/dsh-plugin-build/issues/115) | 插件固定请求，DSH 展示审批 | 核对意图、目标、可能副作用与完整可展开脚本。使用受控测试操作，分别验证允许一次、拒绝、超时、批准后参数变化与换绑。仅原获批请求可执行一次 |
| 高风险入口 | dsh-chrome 与 DSH | 历史、上传、下载、求值和原始 CDP 分别核对能力开关、逐次审批及审计。未获批准的路径只记拒绝覆盖，不能替代成功路径 |

每个任务留脱敏运行编号、版本、起始授权、预期、实际派发计数、终值、交回内容、审批类型和次数、人工等待、工具时间、端到端耗时与缺项。对照同次会话结果、审批与 Host 记录。不得由代理代点授权，不提交脚本、页面内容、路径或原始会话。缺项记未验证，行为违反约束记失败。

判断摩擦改善须在可比的基线和候选上分别从清洁状态执行同一任务，分开人工等待和工具耗时。当前 [v32 正式矩阵](README.md#正式配对检查)每边 63 次，预置许可的自动运行、模拟审批及历史验收均不能替代上述证据。

## 历史记录与原验收要求

以下保留 v21 时期的原要求供追溯。旧任务号、版本和次数不作为新候选的执行条件。

**Manual checks pending** (2026-12-29). [baseline-v21](reports/baseline-v21.md) measured `ce854ea` with caseset v20. Use the same manual tasks on the follow-up commit (caseset v21, planned baseline-v22). The candidate requires exactly one snapshot start in the two-page fixture. Keep scores separate across casesets.

The automated 58-run matrix uses pre-seeded `siteGrants` and `--approval-policy never`. Its `humanInteractionCount = 0`, `siteAuthCount = 0`, `approvalAsked = 0` are **regression signals only** and must not be reported as evidence that real first-use authorization or high-risk approval friction improved.

Historical manual observations in `STATUS.md` (2026-12-25, v1 acceptance) and the seed E2E trace (`FRICTION.md`, session `session-1511997b-…`, turn 43) are older than the current baseline and candidate code. They cannot be used as baseline-v21 vs candidate evidence.

### Gate still required before an optimization can be accepted

Run the same controlled task once on the measured baseline-v21 and once on the candidate, from clean grant state, with a human at the UI. Record per task:

- first site-authorization prompt count, elapsed time, and which of the four options was chosen;
- subsequent same-origin reuse (no extra prompt);
- explicit Decline / timeout / invalid choice path — file and page must be unchanged;
- high-risk plugin approval (`allowed-once`, rejected, timeout) count and elapsed time;
- any DSH platform approval or UI sub-agent involvement (`ui_subagent_count`, `wait_agent` ms, child tokens);
- whether a sub-agent was asked to click the authorization UI (must be no);
- final outcome and e2e time separating human wait from tool latency.

Do not claim any candidate interaction improved until this table exists for both sides. Keep this file and link the evidence session ids (no page content or personal data).

### Issue mapping at the time

- GitHub #27 tracks this manual-acceptance gap; it cannot be satisfied by the automated matrix.
- The automated matrix cannot establish whether first-use approval friction improved.
