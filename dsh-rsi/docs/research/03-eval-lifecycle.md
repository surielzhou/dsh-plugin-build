# 03 评测、实验与版本生命周期

- 调研票：[03-eval-lifecycle.md](../../.scratch/dsh-rsi-research/issues/03-eval-lifecycle.md)；状态：待 lead 回收
- 来源访问日期：2026-12-26
- 口径：未标「建议/推断」的来自官方文档、论文或本仓库规范；「建议」是本报告的设计提议，未在 DSH 实测；「推断」是由证据引出的判断。

## 1. Agent/工具评测基准

通用基准测「模型+脚手架+环境」整体，涨分不能直接归因给插件；更适合做外部效度抽查与口径参考。

| 基准 | 测什么、怎么评分 | 已知局限 |
| --- | --- | --- |
| SWE-bench / Verified / Pro | 真实 GitHub issue 改代码，以仓库测试是否通过判 resolved。原版 2,294 题、12 个 Python 仓库[1]；Verified 500 题，由 1,699 题经 3 位专家逐题审核而来[2]；Pro 1,865 题、41 个仓库，分 731 公开 / 858 held-out / 276 商业集[3]。 | OpenAI 2026-02 称 Verified 已污染并不再评估；对模型常失败的 27.6% 子集（138 题）审计，发现其中 59.4% 含测试/题目缺陷，会拒绝功能正确的提交[2]。Pro 以隐藏/商业集缓解污染，但隐藏集不可被社区独立复跑（推断）。 |
| Terminal-Bench | 终端任务，每题独立环境、人工解、综合测试，指标为 resolution rate；论文的 2.0 版为 89 题并报告 95% CI[4]。官网 2026-12-26 显示 4.1，版本演进快[4]。 | 论文称全量一次约 1–100 美元；单题可到约 2 小时、近 1 亿 token；允许联网故可能读到 oracle 解；无私有测试集；硬件/外部 API 仍不稳定[4]。 |
| τ-bench | 模拟用户+政策+数据库 API 的多轮工具对话（retail/airline）；奖励要求最终数据库与目标一致且回答含必要信息；提出 pass^k 测 k 次试验全成功的可靠性[5]。 | 模拟用户可能有歧义/不完整；多轮模拟推高成本与方差；域固定、题量有限[5]。 |
| AgentBench | 8 个交互环境评测 LLM-as-agent；失败常源于长期推理、决策与指令遵循[6]。 | 更偏模型能力榜，对插件级小幅改动不敏感；换脚手架/提示即改变结果（推断）[6]。 |
| OSWorld | 369 个跨 OS 真实电脑任务，以执行型脚本判分；OSWorld-Verified 修复社区报告的问题；8 个 Google Drive 题依赖网络，官方允许排除（361 题）[7]。 | GUI 环境重、慢、贵；依赖漂移需固定镜像/版本（推断）[7]。 |
| WebArena | 自托管真实网站（电商、论坛、协作开发、CMS），812 题，按功能正确性自动评估[8]。 | 环境部署与站点漂移成本高；对插件级噪声大（推断）。 |

共性教训：题目质量决定分数上限（Verified 的缺陷测试说明官方验收也会错）；公开题集会被污染，隐藏集与轮换是必要成本；环境、模型与脚手架都会混淆归因；成本、时长与方差必须和成功率同报，否则只有激励刷高分。对 dsh-rsi：优先用插件自有小 case set + 外部可执行断言 + 轨迹；公共基准只在里程碑上做外部效度抽查，不作每版回归集。

## 2. 优化方法：DSPy/MIPROv2 与 GEPA

**证据**：DSPy 优化器以程序、metric、训练样本为输入，自动改提示词/示例或权重[9]。MIPROv2 先在 trainset 上 bootstrap 成功轨迹，再用数据摘要、程序代码与轨迹生成指令候选，最后以贝叶斯优化在 valset/minibatch 上选组合，返回在全量 valset 上最好者[10][11]。`auto=light|medium|heavy` 是预算档；访问日 main 分支源码在未传 valset 时会从 trainset 切出 80% 作 val、只留 20% 训练，所以应显式切分并锁定 DSPy 版本[10]。

GEPA（Genetic-Pareto）每轮先在 minibatch 上运行候选，用 reflection_lm 阅读完整轨迹、错误与带反馈的 metric（ASI），再做自然语言诊断并改写候选；它按样例/目标维护 Pareto 前沿，保留互补候选并可合并[12][13]。DSPy 的 metric 可返回 `score+feedback`，`feedback` 只给 GEPA 用[15]。论文摘要称在 6 个任务上比 GRPO 平均高 6%、最高 20%，rollout 最多省 35 倍，并比 MIPROv2 高 10% 以上；这是其任务上的结果，不能直接外推为 DSH 插件收益[12]。

**切分与 held-out（证据+建议）**：

- DSPy 指南示例按 75%/12.5%/12.5% 切 train/val/test[15]；GEPA FAQ 建议总样本 >200 时 80/20 切 train/val、<200 时 50/50，val 小但要代表分布，并建议至少留 15–30×|valset| 的 metric-call 预算[13]。
- 建议：train 供优化、val 供选候选/早停、test 加密封存；每个候选只在 test 上评一次，看过 test 结果后不得改同一候选，反复迭代必须换新 test。把 optimizer 生成的所有候选与 parent/反馈摘要都记下来，但绝不把 test 文本交给优化器。

**成本**：优化调用（bootstrap/提议/反射）与评测调用要分开记账；GEPA 用 `max_metric_calls`、超时、无改进停止与 `max_reflection_cost` 封顶，其 LM 追踪 token/费用[14]。只算推理成本会低估优化代价（推断）。优化器会放大它被给的 metric：若反馈把「更长」「更讨好 LLM judge」当成功，候选也会朝那里演化；因此反馈 metric 要独立评审并保留人工抽检（推断）。

## 3. 生命周期与实验治理

**基线/A-B/canary/flag（证据）**：baseline 是当前 version+commit 在同一 case set、同一环境下重复测量的分布。Canary 是把少量用户/流量路由到新版，监控回归、发现问题就切回旧版；A/B 是为假设做对照，二者目的不同，Fowler 明确提醒不要混用；canary 常在分钟至小时级完成，A/B 可能要数天[16]。Feature flag 把部署与发布解耦，分 release/experiment/ops/permission 等；静态配置更可复现，但要测 on/off 两条路径[17]。

**锁定变量（建议）**：一个实验只改一个因素（插件代码，或提示词/工具描述，或模型配置）。必须钉住：DSH 版本、插件 version/commit/artifact sha256、模型 id 与服务版本及采样参数、提示词与工具 schema 的 sha256、配置/flag 状态、case set manifest sha256、runner 版本、OS/浏览器/profile/夹具、seed、并发与预算。无法单变量时，记录交互项并用同案例配对比较；模型升级的收益不能记在插件上。

**Provenance/attestation**：SLSA provenance 描述 artifact 的构建者、构建定义/参数、依赖与产出摘要；in-toto 是签名的供应链 attestation 框架[18]。初期不必追求 SLSA 等级，至少把 version+commit+build/runner 身份+输入依赖+artifact sha256+产物 URI/摘要写进记录并可校验（建议）。

**统计与重复试验（证据+建议）**：

- pass@k 是 n 次独立采样中 c 次成功时，「k 次中至少一次成功」的无偏估计为 1−C(n−c,k)/C(n,k)[19]；pass^k 是 C(c,k)/C(n,k)，即 k 次全成功[5]。pass@k 奖励多试，不能单独反映可靠性。
- 报告多次 run 的均值、标准差、95% CI，不只报最好一次；两版本比较时对同一题做配对差值，题目有分组时用聚类标准误，事前做功效分析决定重复数/题数[20]。
- 建议插件验收主指标为 pass@1、pass^k（k=2–3）与跨 run 均值/CI；基础设施错误单列，不能当功能失败或静默丢弃（沿 dsh-chrome 约定）。具体 n、k、阈值须用 baseline 方差定。
- 只看准确率会催生更贵更复杂的 agent，许多基准缺 holdout 导致捷径与过拟合[21]；因此权限零违规、成本、延迟应作护栏或否决项，不能只加权求和；holdout 要轮换或保留私有集。

## 4. 本仓库已有闭环

**已定约定（证据，[22]）**：

- `AGENTS.md §8`：自 2026-12-26 起，所有插件实质迭代都要有「优化+评测」闭环；必须建 baseline，指标覆盖权限、工具调用、成本、性能、成功率，改前改后同口径；无 baseline/结果不得宣称优化。每个待评审版本=`package.json` version + commit，由其他 Agent 评审；问题用 GitHub Issue，label `review`，标题 `review(<plugin>@<version>): [<dimension>] …`；reviewer 只提 issue，插件主会话负责修复、验证、关闭。
- `docs/review-issues.md`：必填 plugin/version（含短 SHA）/surface/dimension/severity（blocker|high|medium|low）/问题（现象与原因假设分开）/复现/证据/acceptance；无问题的版本也要在记录里写「该版本 review 无 issue」；review issue ≠ Wayfinder 票；证据不得含密钥或未脱敏个人内容。
- `dsh-chrome/evals/README.md`：`cases/<id>/case.json`（script 或 agent，可带 fixture/assert，case 有 version）；`casesets/v1.json` 存 id+内容 sha256，改内容就升版本；`reports/` 存可入库摘要，`runs/` 原始 trace/截图仅本地并存 gitignore；pilot 约 20 条（8 L1 + 8 L2/L3 + 4 负样本）；JSON 断言为主、`assert.mjs` 备用；infra_error 与功能失败分开；成本先记 token；baseline 先行。
- dsh-chrome evaluation 地图：三层——L1 契约/回放零 token 门禁、L2 轨迹级主口径、L3 结果与 paired A/B；run = 单干净 Session → 单 prompt → turn/end；常规 case 预置 grant，授权流程单列人工 case；session trace + audit 离线 join 出 token、审批、工具调用等。其评估票 04 仍是 claimed：pass@1 还是多次取最优、阈值、hard gate 尚未定稿。

**缺口（建议补齐）**：

1. dsh-chrome 的 evals 是单插件局部状态，不是共享 harness/schema；dsh-rsi 仍无自己的 case 集、运行器、报告目录。
2. 没有跨插件的实验记录：假设、变量锁、baseline、决策、回滚、provenance 无统一字段；review issue 只绑 version+commit，未关联候选/基线/决策。
3. 无 train/val/test 隔离与 holdout 轮换规则，也无重复 run、方差/CI 与功效分析协议。
4. 缺灰度启用、回滚触发条件与演练记录；DSH 内如何实现按会话/项目灰度仍需机制调研（见票 01）。
5. 无构建/评测来源证明；原始 trace 的留存、脱敏与跨机复现规则未定义。

## 5. 评估记录 schema 草案（YAML）

以下为建议草案：一个候选一份记录，占位值仅示意，`runs` 指向本地不可入库的原始 trace。

```yaml
schema_version: 1
experiment_id: exp-20261226-001
candidate:
  id: cand-007
  parent_id: base-0
  changes: [plugin_code]   # plugin_code|prompt|tool_schema|model_config|flag
plugin: {name: dsh-chrome, version: 0.2.0, commit: "<full-sha>", artifact_sha256: "<sha256>"}
dsh_version: 0.3.0-rc.5
baseline: {candidate_id: base-0, version: 0.1.0, commit: "<full-sha>"}
hypothesis:
  statement: "压缩冗余 snapshot 能在成功率不降的前提下减少调用与 token"
  primary_metric: pass_at_1
  expected: {pass_at_1: non_inferior, tool_calls: decrease}
  min_effect: "<由 baseline 方差定>"
  registered_at: 2026-12-26
locks:
  model: {id: "<model-id>", revision: "<serving-revision>", temperature: 0, seed: 42}
  prompt_sha256: "<sha256>"
  tool_schema_sha256: "<sha256>"
  config_sha256: "<sha256>"
  case_set: {id: "dsh-chrome/v1", sha256: "<manifest sha256>", split_policy: "test sealed"}
  environment: {os: "<os>", runner_sha256: "<sha256>", fixtures_sha256: "<sha256>"}
runs:
  - {run_id: r-001, candidate_id: cand-007, case_id: c-001, split: test, seed: 42,
     status: pass, latency_ms: 0, tool_calls: 0,
     tokens: {in: 0, out: 0, cache_read: 0, cache_write: 0},
     permissions: {violations: 0, approvals: 0}, trace_ref: "runs/r-001"}
  # status: pass|fail|infra_error|timeout；所有 run（含失败）都保留
metrics:
  success: {pass_at_1: 0.0, pass_hat_k: {k: 3, value: 0.0}, runs_per_case: 0, ci95: [0.0, 0.0]}
  permissions: {violations: 0, hard_gate: fail}
  tool_calls: {mean: 0, p50: 0, p95: 0}
  latency_ms: {p50: 0, p95: 0}
  infrastructure_errors: 0
cost: {optimization_usd: 0.0, evaluation_usd: 0.0, canary_usd: 0.0, source: usage}
review: {reviewer: "<other-agent>", independent: true, issue_ids: [], verdict: pending, reviewed_commit: "<sha>"}
decision: {status: hold, rationale: "<...>", approver: "<...>", scope: isolated, date: 2026-12-26}
rollback: {to_version: 0.1.0, to_commit: "<sha>", triggers: ["permission_violation>0", "success_drop>pre-registered"], tested: false, owner: "<...>"}
provenance: {source_uri: "<git-uri@commit>", build_uri: "<ci-run>", attestation_uri: "<uri>", attestation_sha256: "<sha256>"}
```

**字段如何防 Goodhart/泄漏**：先登记 `hypothesis` 的主指标、方向与阈值，防事后挪目标；`baseline` 强制同口径对照；`locks.case_set.sha256` 与 `runs.split` 防题目被悄悄改/泄漏，test 只许在决策时打开；`runs` 保留全部尝试与 seed、trace，防只报最好一次与幸存者偏差；`metrics` 同时报 pass@1、pass^k 与 CI，防用 pass@N 掩盖不稳定；`permissions` 硬门、`cost/latency/tool_calls` 防为提成功率不择代价；`review` 要求独立 reviewer 与 issue 链接；`decision/rollback/provenance` 留下可追责、可回滚、可验证未被篡改的证据。

## 6. dsh-rsi 评测与发布闭环（设计建议）

1. **观察**：从 DSH session trace、插件评估结果、用户反馈与 review issue 收集失败/成本异常，绑定 trace id 或 issue；假设、预期改善、风险齐全才建 candidate。
2. **候选**：固定 version/commit/artifact sha256；写明改动面与预期影响；预注册主指标、护栏（权限、成本、延迟）、最小效果阈值、预算和停止条件（包括接受负结果）。
3. **隔离评测**：先过 L1 契约/回放零 token 门禁，再在隔离环境用锁文件跑 test 集；优化器只看 train/val；test 在提交决策时解锁。每候选重复多次、与 baseline 同案配对；infra_error 单列并重跑。
4. **独立评审**：非 owner 的 Agent 读报告、diff 与原始 trace，按 §8 维度提 issue；reviewer 不改代码；blocker 或权限违规直接阻断。
5. **决策**：对照预注册阈值与 CI；证据不足记 `hold` 并补测，不用「看起来更好」代替；记录 decision、理由、审批者、剩余风险。
6. **灰度**：用 flag 或指定会话启用候选，限定用户/项目/场景与时长，监控成功率、审批次数、工具调用、成本、延迟、越权；预设回滚阈值与负责人。DSH 内的路由机制需按票 01 的机制调研另行设计验证。
7. **回滚**：触发即关 flag 或重装上一版 pinned bundle，验证恢复；记录耗时与原因，把触发场景加入回归 case 并升 case set 版本。回滚路径要在灰度前实测一次，否则 schema 里的 rollback 只是声明。
8. **复盘与刷新**：统计候选接受率、优化成本与灰度结果；定期轮换 holdout、补新 fixture；原始 trace 按仓库约定留在本地、脱敏、不入库。评测闭环本身也要被审计，否则同样会 Goodhart。

待 lead 决策：独立 reviewer 的来源与形式；记录权威载体（Git 文件或 profile 存储）；是否允许自动提候选/自动灰度；首个 MVP 插件、预算与统计阈值。

## 来源

（所有 URL 访问日期：2026-12-26）

1. SWE-bench（Jimenez et al., ICLR 2024），arXiv:2310.06770 — https://arxiv.org/abs/2310.06770
2. OpenAI, "Why SWE-bench Verified no longer measures frontier coding capabilities", 2026-02-23 — https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/
3. SWE-Bench Pro（Deng et al.），arXiv:2509.16941 — https://arxiv.org/abs/2509.16941；Scale AI blog, 2025-09-19 — https://scale.com/blog/swe-bench-pro
4. Terminal-Bench 2.0，arXiv:2601.11868 — https://arxiv.org/abs/2601.11868；官网（访问时显示 4.1）— https://www.tbench.ai/
5. τ-bench，arXiv:2406.12045 — https://arxiv.org/abs/2406.12045
6. AgentBench，arXiv:2308.03688 — https://arxiv.org/abs/2308.03688
7. OSWorld 官网（含 OSWorld-Verified 说明；论文 arXiv:2404.07972）— http://osworld-v1.xlang.ai/
8. WebArena，arXiv:2307.13854 — https://arxiv.org/abs/2307.13854；官方 README（812 题）— https://github.com/web-arena-x/webarena
9. DSPy Optimizers — https://github.com/stanfordnlp/dspy/blob/main/docs/docs/learn/optimization/optimizers.md
10. DSPy MIPROv2 文档 — https://github.com/stanfordnlp/dspy/blob/main/docs/docs/api/optimizers/MIPROv2.md；源码（valset 切分逻辑）— https://github.com/stanfordnlp/dspy/blob/main/dspy/teleprompt/mipro_optimizer_v2.py
11. MIPRO，arXiv:2406.11695 — https://arxiv.org/abs/2406.11695
12. GEPA，arXiv:2507.19457 — https://arxiv.org/abs/2507.19457
13. GEPA Guides / FAQ — https://gepa.dev/guides/ ; https://gepa.dev/guides/faq/
14. GEPA Cost & Token Tracking — https://gepa.dev/guides/cost-tracking/
15. DSPy Metrics and Evaluation / GEPA Optimization 指南 — https://github.com/stanfordnlp/dspy/blob/main/docs/docs/getting-started/metrics.md ; https://github.com/stanfordnlp/dspy/blob/main/docs/docs/getting-started/gepa-optimization.md
16. Danilo Sato / Martin Fowler, Canary Release (2014) — https://martinfowler.com/bliki/CanaryRelease.html
17. Pete Hodgson, Feature Toggles (2017) — https://martinfowler.com/articles/feature-toggles.html
18. SLSA Provenance v1.0 — https://slsa.dev/spec/v1.0/provenance；in-toto — https://in-toto.io/
19. Chen et al., Evaluating Large Language Models Trained on Code（pass@k），arXiv:2107.03374 — https://arxiv.org/abs/2107.03374
20. Evan Miller, Adding Error Bars to Evals，arXiv:2411.00640 — https://arxiv.org/abs/2411.00640
21. Kapoor et al., AI Agents That Matter，arXiv:2407.01502 — https://arxiv.org/abs/2407.01502
22. 本仓库：AGENTS.md §8；docs/review-issues.md；dsh-chrome/evals/README.md；dsh-chrome/.scratch/dsh-chrome-evaluation/map.md 与 issues/03-case-catalog-schema.md、issues/04-metrics-and-report.md。
