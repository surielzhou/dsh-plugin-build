# 地图：dsh-chrome 评估与优化（下一阶段）

> 01–08 评估设计于 2026-12-26 完成。2026-12-28 明确[长表单候选接口的边界](issues/09-form-e2e-optimization.md)。正式优化收益待测。

## Destination

为 dsh-chrome 的下一阶段产出可开工的**评估与优化规格**：定义可复现的评估案例（本地 fixture 为主 + 少量真实站点）、指标口径（权限、工具调用、成本、性能、成功率）和 v1 baseline 采集流程，并据 baseline 定下优化目标；同时落实 `dsh-plugin-build` 的跨插件版本评审 issue 全局规范。本 map 只做到这里，实施另起阶段。

## Notes

- 分支：`feat/dsh-chrome-evaluation-2`（review #7 后从 main `06b9de9` 新建的干净分支；旧 `feat/dsh-chrome-evaluation` 保留 `dsh-team`/`dsh-rsi` 调研提交，不再续用）。
- 评估案例根目录：`dsh-chrome/evals/`；新 tracker：`dsh-chrome/.scratch/dsh-chrome-evaluation/`。
- 用户已选边界（见 [范围、目标口径与目录命名](issues/01-scope-and-boundaries.md)）：先量 v1 baseline 再定数值目标；本地 deterministic fixture 为主 + 少量真实站点；指标以 DSH session trace + chrome bridge audit 离线 join 为主；成本先记 token 数；raw trace/截图不入库（本地 gitignored）。
- 已确认的本地 trace 事实：`~/.dsh/sessions/<cwd-slug>/<session-id>/session.v4.jsonl.zstd`（Node zstd 可解压）含 `assistant/message.data.usage`（inputTokens / outputTokens / cacheReadTokens / cacheWriteTokens / totalTokens）、`tool/call` 与 `tool/result` 的顶层 `time`、`approval/asked` 与 `approval/decided`；chrome bridge audit 在 profile storage 的 `global.audit`，含 tool / actionClass / decision / origin / reasonCode / at / sessionId / callId。
- **种子 E2E 观察（2026-12-26 小红书搜索）**：用户点名三个体验问题——审核流程过多、为了点审批 UI 拉起子 Agent、耗时很长。初次 trace 量化见 [E2E 使用摩擦的优化目标](issues/07-e2e-friction-optimization.md)：turn 43 约 398.5s，22 个 assistant step、21 个 tool call；2 次 `approval/asked` + 1 次 Chrome site access；1 个 UI 子 Agent、`wait_agent` 共 183.4s；totalTokens 10,300,610（其中 cacheRead 10,275,584）。这组观察应进入指标与 baseline 讨论，不能丢。
- 约束：遵守 [AGENTS.md](../../../AGENTS.md) 的「不新增 Session 事件类型」；v1 已验收行为与安全模型不改。此前地图见 [dsh-chrome-bridge](../dsh-chrome-bridge/map.md)。
- 每会话最多解决一张非 research 票；先 claim 再答。术语在 [指标与报告口径](issues/04-metrics-and-report.md) 定稿后再落 GLOSSARY。
- 2026-12-26 本轮新增全局事项：插件版本评审 issue 规范已落入 [AGENTS.md](../../../AGENTS.md) §8、[docs/review-issues.md](../../../docs/review-issues.md) 与 GitHub issue 模板；见 [全局插件版本评审 issue 规范](issues/08-plugin-review-issue-protocol.md)。
- 2026-12-26 review wave：当前 97c92da 上收到 GitHub #2–#7（全部 valid）。处理后的修正在 `feat/dsh-chrome-evaluation-2`：new branch from main 06b9de9；#3 成本主指标改为 paired positive 几何均值；#4 正式矩阵加 2 条权限边界；#2/#5/#6 代码与守卫；#7 根 README 单一事实源。详见各 GitHub issue 的 resolution 评论。
- 2026-12-26 review wave 2：0eb15c1 上收到 GitHub #8–#13（全部 valid）。处理：冷启动 waiter + 扩展 quick retry 15 次；eval profile state hash 精确计算；L3 冻结 trace evidence、startUrl 注入 prompt、L1 script 走 Node test；site_auth 过滤 origin 非空并单列 auto_denied_site_auth；`permission_boundary` 从 -20% 分母拆出；debugger detach 生命周期补齐。
- 2026-12-26 review wave 3：d601c90 上 #8 follow-up 与 #14–#16（有效）。补上 40s 配置上限/首连等待仅一次/high-risk 等待；presentationMeta 落盘 `tool/result.data.meta`；state 落盘封套修正；site_auth deny 加 reasonCode 过滤 + NO_PROVIDER autoDenied。
- 2026-12-26 实现与 baseline：caseset v1 20 条 + `evals/runner/{run,trace,report}.mjs` 已建；smoke 20/20 pass；**baseline 44/44 pass**（commit db04073 / caseset sha e4670ad0…；positive 18 runs 3,109,033 tokens；E2E case-equal p50 8,926ms）。baseline 细节见 BASELINE.md 与 reports/baseline.md；完整 permission hard-gate 独立摘要字段尚未输出。
- 2026-12-26 review wave 4 修复（`fix/dsh-chrome-review-wave-4`）：#17 `chrome_tabs create` 先授权；#18 hard-gate pass 判定/decline/grant compare；#19 后代 token/UI；#20 report/provenance/batch；#21 caseset v2 natural negatives+11 L1；#23 XHS title 断言；#24 chrome errors。**baseline-v2 = caseset v2 / commit f274d48 / 53/53 pass, hard gates 0, dataQualityGaps 0**。旧 baseline-v1 与候选仅为历史；#20 残余与 #25–#31 未修。
- 2026-12-26 review follow-up + baseline-v3：0a4658a（含 #20 重试/cleanup、#26 截断原因、#28 动态 origin、#29 队列覆盖、#30 丢回执测试、#31 下载提示）。baseline-v3 caseset v2 / 53/53 pass / hard gates 0 / gaps 0；positive geomean 141,525.28、E2E case-equal p50 7,822.5ms、p95 23,565ms。baseline-v2 仅历史；#18/#27 与 #28/#29/#31 完整集成待补。

- 2026-12-27 review wave 5（main 4b282fa 合入后）：新 issue #32–#40（9 条）+ reopen #10/#18/#20/#23/#28（5 条），共 14 open。Triage 见 [REVIEW-WAVE-5](../../evals/REVIEW-WAVE-5.md)；新分支 `fix/dsh-chrome-review-wave-5` 从 main 创建。结论：baseline-v4 仅 raw evidence，先修 #37/#32 等 runtime 权限与 #33/#34/#35/#20/#39/#23 评测信任问题，再重建 baseline。

## Decisions so far

- 2026-12-31 [10 · 局部编辑与任务选择](issues/10-batch-execution.md) 处理 #117–#125。采用 `replaceText` 与批内选区核对，独立测动态目标。清单 v32、baseline-v33、form-v8 与旧版分开回放。
- 2026-12-31 [10 · 等待与定位](issues/10-batch-execution.md) 保持 v31 和 form-v7，`2a8f071` 为 baseline-v32。优化另测 candidate-v32，脚本必须在两边使用相同输入、观察与安全断言。
- 2026-12-31 [10 · 通用交互](issues/10-batch-execution.md) 采用可核实的选区、按角色和名称定位后续步骤。坐标仅限单步。新增跨组件隔离对照和独立的 `interaction` 任务，业务结果由页面核验。

- 2026-12-30 [10 · 同页计划](issues/10-batch-execution.md)在当前候选默认开启 `chrome_act` 的 `batch`。保留双勾选 `targets`，新增 1–12 步的 `steps`，要求已有持续站点授权。设 `experimentalBatch: false` 关闭两种入口。隔离 Chrome 的 `node test/form-e2e.mjs --plan` 已过，真实模型收益待验。
- 2026-12-30 [10 · 双勾选](issues/10-batch-execution.md)在 [form-v3](../../evals/experiments/form-v3/README.md) 全量仅两次采用。触发耗时反转的一轮含三次动作后观察超时。当时保留全部样本，限制局部观察等待，继续关闭默认入口。

- 2026-12-30 [10 · 双勾选复核](issues/10-batch-execution.md)在 [form-v2](../../evals/experiments/form-v2/README.md)采用 3/3，决策 3、4、3 轮。保留两轮门槛和独立页面校验，继续隔离验证。
- 2026-12-30 [10 · 双勾选试验](issues/10-batch-execution.md)在[首次真实对照](../../evals/experiments/form-v1/README.md)仅 1/3 采用，两轮门槛未过。维持默认关闭，不进入混合字段阶段。
- [09 · 长表单动作](issues/09-form-e2e-optimization.md) 可显式等待和观察。限定同一表单内的普通字段，排除批量动作与提交。默认不增加读取。

- [范围、目标口径与目录命名](issues/01-scope-and-boundaries.md)：只到可开工规格；baseline 先行；fixture + 少量真实站点；trace+audit 离线口径；案例目录 `dsh-chrome/evals/`；2026-12-26 review #7 后改用干净分支 `feat/dsh-chrome-evaluation-2`。
- [评估对象与运行单元](issues/02-evaluation-unit.md)：三层评测——L1 契约/回放零 token 门禁、L2 轨迹级主口径、L3 结果与 paired A/B；run = 单干净 Session → 单 prompt → turn/end；当前登录态 Chrome profile，按 case 显式复位，普通 case 预置 grant/capability，授权流程另列人工 case。
- [评估案例集与数据格式](issues/03-case-catalog-schema.md)：`evals/cases/<id>/case.json`（`kind: script|agent`，可带 `assert.mjs`）；`evals/casesets/v1.json` 版本+hash；pilot 约 20 条（8 L1 + 8 agent + 4 负样本）；结构化 assertion 为主，infra_error 与功能失败分开。
- [全局插件版本评审 issue 规范](issues/08-plugin-review-issue-protocol.md) 采用 GitHub `review` 标签和统一模板。2026-12-27 起，`dsh-chrome` 由 Codex 分支修复、dsh 复测并回报、Gemini 独立评审。其他插件沿用全局默认分工。
- [指标与报告口径](issues/04-metrics-and-report.md)：hard gate + 多指标并排（无加权综合分）；token 含所有子会话；主指标 `paired_positive_token_ratio`（review #3 修订）；E2E 含人工等待；permission 四类 hard gate=0；pass@1 + pass@k/pass^k；指标详见 `dsh-chrome/evals/METRICS.md`。
- [基线协议与优化目标](issues/05-baseline-and-optimization-target.md)：main 06b9de9（代码同 4de0d52）baseline；20 条 pilot；L1×1、agent×3（先 smoke 1 轮）；agent timeout 300s、infra 重试 1；主目标 paired positive token ratio ≤0.80，guardrails 全过才验收；见 `dsh-chrome/evals/BASELINE.md`。
- [评估运行器与 trace 采集契约](issues/06-eval-runner-and-trace-capture.md)：headless `--json` + 专用本地 eval profile（加载 dsh-chrome，overlay 启用已保存登录）；桌面 dsh-chrome 临时停用解决单桥；44 runs 用 approval-policy never + 预置 grant；run 产物/审计 join/timeout/锁 定义见 `evals/RUNNER.md`。
- [E2E 使用摩擦的优化目标](issues/07-e2e-friction-optimization.md)：四类归因（plugin site auth / plugin 高风险审批 / DSH auto-review / UI subagent workflow）；`ui_subagent_count=0`；E2E p50 降 ≥20% 次目标 + p95 不劣化；44-run 自动矩阵人工交互预期 0；见 `evals/FRICTION.md`。

## Not yet specified

- [10 · 一轮可以设置哪些同页控件](issues/10-batch-execution.md)（open）。等待当前候选的 v32、form-v8 复测与 Gemini 评审。
- 是否调整观察默认值，取决于同一设置下的成对正式评测。

- baseline 出来之后：第一优化杠杆与优先级（snapshot/tool result 压缩、减少冗余 snapshot、tool call 合并/缓存、context pruning 等）。
- 具体数值阈值、主指标权重、迭代预算。
- pilot 后案例集扩张节奏、真实站点漂移的维护方式。

## Out of scope

- 本 map 不实施 eval harness / cases / 优化代码，只产出可开工的决策与规格。
- 不改审批/安全模型、Chrome 扩展权限或 M1–M3 已验收范围。
- 跨平台、Web Store 分发、云端/团队浏览器、`@Chrome` 提及与站点管理 UI（沿 v1 非目标）。
