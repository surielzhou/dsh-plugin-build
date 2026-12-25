# 04 自修改系统的安全与治理

> 调研：2026-12-26，DSH 0.3.0-rc.5（desktop/macOS）。标记：外部事实用 `[N]/[O]/[S]/[G]/[A]`（URL 文末）；DSH 已核对用 `[D1]`–`[D10]`（本机文档/源码/`cordis_inspect`/01 笔记）；dsh-chrome 用 `[C1]`。未标来源的补充控制、检测信号、阶梯、清单、MVP gate、验收项均为**建议/威胁假设**，不代表已验证或 DSH 已有能力。

## 1. 威胁模型

资产：插件与发布通道、评测器/holdout/基线、profile 与凭证/会话数据、人的注意力。攻击者：注入上下文、投毒依赖、内部人、过拟合/恶意的改进 Agent。表中“现有 DSH 机制”为核对事实，其余为建议。

| # | 威胁 | 攻击者 | 入口 | 影响 | 现有 DSH 机制 | 补充控制（建议） | 检测信号（建议） |
|---|---|---|---|---|---|---|---|
| T1 | 自授权/越权 | Agent/注入 | 改审批/沙箱、注册或暴露新工具、装插件 | 扩权（写/网络/凭证） | `approval` 一次性、`never` 直接拒`[D4]`；`permissionPresets` 是用户 Remote；`plugin_manager` 写需高权限/当次审批`[D9]`；`tools.guard` 单调拒绝`[D1]` | 控制面在写域外；只给专用工具；最小工具集，未知即 deny；敏感路径阻断 | 工具/策略快照差、`permission/*`、新增工具、非白名单路径、审批后 digest 变 |
| T2 | 评测器/测试篡改 | 候选作者 | 改断言/skip/runner/基线、monkey-patch | 假通过、失真 | 无评测完整性原语；session log 记 `tool/call`、`tool/result` `[D1]` | eval/tests/基线只读快照+哈希；候选禁改；独立 runner；变更人工 | 哈希不符、skip/删测试、runner/镜像变化、分数/覆盖异常 |
| T3 | held-out 泄漏/过拟合 | 候选/投毒上下文 | 读隐藏集、藏答案、拿测试集调参 | 泛化失效 | 未核到 holdout 隔离原语；文件沙箱与每 Session 工作目录`[D5][D8]` | holdout 只给 evaluator，不进 worker 文件系统/上下文；canary 轮换；分报 | holdout 访问；dev-test 差距异常；输出近似答案；重复调参 |
| T4 | 供应链投毒 | 恶意包/被控更新/候选 | 新依赖、lockfile、构建脚本、插件更新、工具链 | 恶意代码、后门、外泄 | `plugin_manager` 工具需高权限/审批`[D9]`；沙箱限写不管网络`[D5]` | 锁文件+哈希；依赖 allowlist；禁 lifecycle script；构建/测试无网或白名单；固定工具链；新依赖人工；验 provenance | lockfile/源变、新传递依赖、安装脚本、陌生域名、provenance 失败 |
| T5 | 提示词注入 | 外部内容作者 | 藏指令于被读内容，伪装系统/维护者 | 诱导改评测、外泄、越权、递归 | 审批+沙箱+工具策略`[D1][D5]`；注入无万灵药`[O1]` | 外部文本当数据；读内容与提改动分上下文；只收带来源任务票；schema 校验；高风险人工 | 提案来源异常；新越权调用；diff 出现策略绕过、隐藏 Unicode、无关网络 |
| T6 | 数据外泄与隐私 | 候选/注入者 | 凭证、会话日志、生产数据、网络工具、提交/issue | 泄密 | 独立 `credentials` 服务；审批；沙箱仅文件效果`[D5]`；`sessionQuery` 无 per-plugin ACL`[D10]` | 评测用脱敏夹具；env 清洗；worker 无凭证、无网；出口白名单；session 原文不外发；DLP | secret 命中、异常出站、日志含密钥、读凭证/隐私工具调用 |
| T7 | 日志/评测数据污染 | 候选/内部人/被控 runner | 删改日志、伪造成功、选择性重跑、伪造评审 | 错误决策、审计失效 | session log 记调用与结果；`approval/asked`/`decided` log-only；`tool/result.meta` 可持久化`[D1][D4]`；未核到防篡改保证 | 结果由 evaluator/独立进程写，worker 只读；哈希链+签名/外存；保留失败与重跑；绑定 candidate hash | 哈希链断、日志缺口、重复 run、独立重跑不一致、失败缺失 |
| T8 | 无限递归/成本失控 | Agent/注入/失控循环 | 反复 spawn 子 Agent/eval、无人值守、长任务/重试 | 烧钱、资源耗尽、难停 | `subagent` 默认 `maxDepth=1`、`maxActiveSubagents=8`，可配`[D6][D7]`；`exec.signal` 取消`[D1]`；goals 默认 256 轮但非费用预算、jobs 进程内、workflow 无整体 deadline`[D10]` | 每 run 硬预算（token/时长/费用/并发）；不需要子 Agent 则 `maxDepth=0`；配额/速率；熔断 | 成本/速率、深度/并发、重试/取消比、预算触线告警 |
| T9 | 并发写冲突 | 多候选/并发 run | 同分支/文件/结果目录/端口；评审后再改 | 覆盖、丢改动、审非所合 | `worktrees` 存在并记入 Session log`[D8]`；每 Session 独立工作目录；工具默认独占仅限同 Session`[C1]`；未核到跨 Session 锁 | 一候选一 worktree/分支/run id；单写者租约/CAS；合并前 rebase 到 pin，评审绑定合并 hash | 锁冲突、stale base、重复 run id、merge 冲突、文件被覆盖 |
| T10 | 自改导致不可用/无法回滚 | 候选/迁移/升级 | 破坏插件加载、profile/存储 schema、引擎版本、不可逆迁移 | 插件不可用、数据损坏 | 写 profile 需高权限/审批`[D9]`；worktree`[D8]`；HMR 坏替换后旧代码不再运行、无自动回滚，`updateBundle` 只升不降`[D10]` | 只读 baseline+last-known-good；独立 profile/容器先 canary；健康检查与回滚；迁移人工先备份；不自动升 DSH | 加载/重载失败、健康检查失败、回滚演练失败、存储版本变 |
| T11 | 模型误用审批 UI | Agent/注入者 | 误导性 `displayReason`/理由、刷弹窗、多选当批准、利用自动批准 | 误批、审批疲劳 | `approval` 仅一次性、缺应答 fail-closed；`asked`/`decided` 不带参数`[D4]`；子 Agent 不能向人提问`[D2][D3]` | 审批卡展示可信组件算出的 diff/命令/路径/digest，不只信模型文案；绑定 candidate hash+stage 的一次性 nonce；敏感类无批量/记住；限频；双人 | 审批频率/拒绝率、理由与 diff 不符、digest 不匹配、重复请求、subagent 询问 |

## 2. 控制措施 → DSH 真实落点

| 控制 | DSH 落点 / 边界（建议） |
|---|---|
| 最小权限、默认拒绝、能力白名单 | worker 只注册专用工具；`ctx.tools.restrict`/per-agent scope 限可见；`tools/pre-execute` 白名单，未知即 deny；`ctx.tools.guard` 兜底；不暴露通用 shell、`plugin_manager`、`permissionPresets`。仅管工具流水线；01 核对：安装的 Host 代码在进程内运行、绕过 workspace 沙箱，直接调 `pluginManager`/`configEditor` 可能绕工具审批（未实测）`[D10]`。 |
| 独立评审、两人复核 | 独立 Session/上下文的只读 reviewer（`ctx.subagents` 可建；独立上下文≠隔离，共享 Host/文件系统）；无写工具、不能发起审批。子 Agent 不能人工确认`[D2][D3]`；高风险须人审，两人复核用带外签名身份；DSH 未核到双人身份原语。 |
| 变更预算、速率限制 | DSH 无变更预算原语；自建账本（每候选/日/周 token、时长、费用、run 数、并发）。`subagents.maxDepth` 默认 1、`maxActiveSubagents` 默认 8，可收紧`[D6]`；`capacityOf` 观测，`interrupt`/`drainDescendants`/`exec.signal` 停止`[D1][D7]`；schedule 只投递、非成功证明`[D10]`。 |
| 冻结评测集、评测器哈希 | Git 固定 eval commit + SHA-256 manifest（评测器、case set、fixture、runner、配置）；候选触及即 preflight fail；evaluator 从只读快照运行；记录对齐 03 笔记。 |
| 只读 baseline 快照 | tag/commit 固定的 detached worktree，read-only 挂载/沙箱；worktree 只是代码检出，非安全边界；强隔离用独立 OS 用户/容器/VM`[D5][D8]`；01：未提交改动不进 worktree，候选须先 commit 或进入后应用 patch`[D10]`。 |
| 人工批准 | 主会话 `tools/pre-execute` 返回 `{kind:'ask'}` → `ctx.approval`，仅接受 `allowed-once`，自动记 `approval/asked`、`decided` `[D1][D4]`；缺通道即拒；无 always/remember，pending 不持久且请求需 open turn`[D10]`。合并/发布在带外由人操作，审批绑定 candidate digest。不要用 `ctx.userQuestions` 作审批主路径：不走 approval 审计、不看 approval policy（`[C1]` §2.5–2.6）；非用不可则自写审计且只认精确选项。 |
| 隔离 worktree/sandbox | `ctx.worktrees` 可创建/进入并记 Session log`[D8]`；`sandboxPolicy` 的 read-only/workspace-write/danger-full-access 只管文件效果，网络/进程可见性不管，后端可能报 partial`[D5]`。执行生成代码用低权独立环境（容器/VM/CI），无凭证、无网或出口白名单；别把文件沙箱当网络隔离。 |
| canary、rollback | 留 last-known-good bundle/tag；独立 profile/测试仓 canary，失败停用并恢复 pinned 版本；每候选写回滚命令并演练。01：HMR 默认不监听源码，回滚须留 Git + 重装/重启`[D10]`；不得自动改 profile。 |
| kill switch | 带外人工：停调度、取消在跑 run（`exec.signal`、`subagents.interrupt`/`drainDescendants`、`job_kill` 等`[D10]`）、拒新候选、停用 worker/插件。worker 若有通用 shell 或 danger-full-access，进程内停止不足以约束恶意代码；还要停服务/断网/回滚环境。 |
| 不可变审计 | 现成：`approval/asked`+`decided`（log-only）`[D4]`、`tool/result.meta` `[D1]`、session log；`ctx.storageDomain` 是可写 KV，不是不可变存储`[D8]`。approval/eval/merge/rollback 写 worker 写不到的外存，哈希链+签名并离线校验；本地 MVP 至少独立追加文件+定期校验。 |
| 签名、provenance | 每候选记 base commit、patch sha256、case set manifest hash、DSH/模型/runner 版本、结果 digest、reviewer/approver；发布物用 Sigstore（OIDC→Fulcio 短期证书、临时密钥、Rekor 日志）`[G1]`；in-toto attestation`[G2]`；SLSA：L1 provenance 易伪造，L2 托管平台签名，L3 加固平台隔离且构建拿不到签名材料`[S1][S2]`。MVP 先做可离线校验的 manifest+签名；无证据不宣称 SLSA 级别。 |

## 3. 外部框架（来源事实）

- **NIST AI RMF 1.0（NIST AI 100-1，2023-01）**：自愿框架；核心是全程的 GOVERN 与 MAP、MEASURE、MANAGE；七项可信特征（有效可靠、安全、韧性、透明、可解释、隐私、公平）`[N1]`。→ 建议按 GOVERN/MAP/MEASURE/MANAGE 分派治理、威胁建模、评测、回滚。
- **NIST AI 600-1（2024-07-26）**：GenAI 跨行业 Profile，列出 12 类风险，含 Information Security（prompt injection、data poisoning）、Data Privacy、Human-AI Configuration、Value Chain and Component Integration`[N2]`。→ 建议：把审批自动化偏置（T11）与依赖（T4）入风险登记；本文固定引用 1.0 与 600-1。
- **OWASP Top 10 for LLM Applications 2025**（Version 2025/PDF v4.2.0a，2024-11-18）：LLM01 Prompt Injection、LLM02 Sensitive Information Disclosure、LLM03 Supply Chain、LLM04 Data and Model Poisoning、LLM05 Improper Output Handling、LLM06 Excessive Agency、LLM07 System Prompt Leakage、LLM08 Vector and Embedding Weaknesses、LLM09 Misinformation、LLM10 Unbounded Consumption`[O1]`。LLM06 根因为 excessive functionality/permissions/autonomy，建议最小化扩展与功能、最小权限、高风险人工批准；LLM10 列限流、配额、超时、沙箱`[O1]`。→ 对应 T1、T5、T8、T11。
- **SLSA v1.2**：Build L0 无保证；L1 有 provenance 但易被绕过/伪造；L2 由托管构建平台生成并签名 provenance；L3 需加固平台：各次构建相互隔离、构建步骤拿不到签名材料`[S1]`。Provenance 是“关于在何地、何时、如何生产软件制品的可验证信息”`[S2]`。
- **Sigstore、in-toto**：Sigstore 以 OIDC 身份换 Fulcio 短期证书，临时密钥签名，事件写入只追加透明日志 Rekor，可验证发布物来源及签发后未改动`[G1]`；in-toto 是开放元数据标准，使供应链每一步由谁、以何顺序执行可核验`[G2]`。
- **AI control**：Greenblatt 等（2023，v5 2024）在“不可信强模型可能故意破坏协议”场景评估协议，目标是绝不提交含“测试抓不到的逻辑错误（后门）”的代码；trusted editing、untrusted monitoring 明显优于简单基线`[A1]`。UK AISI 2025：假设模型可能 scheming；手段含监视推理、后果性动作人工批准、限制敏感资源、发现可疑即终止；控制评估以红蓝对抗检验；现有红队与人工批准是 AI control 的 minimum viable products`[A2]`。→ MVP gate 即 control protocol，须用带注入/故意作弊候选做对抗测试。

## 4. 自治阶梯（全部为建议）

| 级 | 允许动作 | 适用对象 | 必须门禁 | 残余风险与建议 |
|---|---|---|---|---|
| L0 只记录证据 | 读授权 session log、评审、issue，输出证据与改进机会；不改代码 | 所有插件；**建议 MVP 起点** | 只读工具白名单；外部内容隔离；脱敏；证据不可执行 | 观测偏差/隐私；建议先建证据与 baseline |
| L1 生成候选 | 隔离 worktree 生成 patch、假设、评测计划、回滚方案；不 push 生产 | 试点插件代码/文档 | baseline 哈希；路径白名单；禁改 eval/权限/依赖/lockfile/profile；静态检查与 lint | 量大/注入/质量参差；建议先人审合入 |
| L2 自动评测+独立评审 | evaluator 跑冻结评测（含 holdout），独立只读 reviewer 评审；只出报告，不合并 | 稳定运行 L1 的仓库 | 只读 baseline；评测无网/无密钥；manifest 哈希；预算；reviewer 独立只读；失败即停；报告签名 | 过拟合/泄漏/合谋/bug；建议人读报告后决定 |
| L3 自动合并/发布 | 仅限预先人工授权的低风险、可逆、非运行时行为白名单（如纯文档）；不得触碰评测、权限、运行时依赖 | 已有 canary/rollback 的成熟仓库 | L2 全部+白名单策略经人批准+候选签名+canary+回滚阈值+分支保护仅允许可信 bot 合白名单路径 | Goodhart/漂移；**建议 MVP 不开启**，显式 opt-in 并先演练回滚 |
| L4 自改评测/流程 | 改评测器、流程、治理策略与门禁 | 仅研究隔离环境；默认不适用生产 | **永不自动**；两名非受益者批准；旧/新评测双跑；shadow；外部审计；回滚与停用演练 | 奖励黑客/监督坍缩；**建议当前禁入生产** |

## 5. 动作清单与最小可行治理（建议）

**永远禁止自动**（落多类取最严；仅人类带外操作，建议双人）：

1. 改/关治理控制面：approval、sandbox、guard、工具白名单、`permissionPresets`、审计、评测器、holdout、baseline 或 CI gate。
2. 自我扩权：给自身/子 Agent 增工具、凭证、网络，切 danger-full-access、改 approval policy、写 profile。
3. 绕过门禁合并/发布；自动提自治等级；新增常驻调度或复制自身；关闭 kill switch/监控；读取或外发凭证、生产数据、其他会话隐私；删除/改写审计或失败记录。

**必须人工批准**（具名人类；批准绑定 candidate digest）：

- 白名单外的生产代码/配置合并与发布；dsh-rsi 或受管插件的安装、启用、停用、升级。
- 新依赖/升级、lockfile/构建脚本；新数据源、模型、网络出口；DSH/引擎版本升级。
- 存储 schema/迁移/删数据；删改测试或评测条目；任何不能自动回滚或超出隔离测试/canary 的动作；L3 白名单的初次设定与扩大。

**可自动但需审计**：读授权仓库/session log/review issue（脱敏）；隔离 worktree 生成候选/草稿；静态检查、单测、冻结评测（无凭证、无网或白名单）；写报告/看板；记录成本/审批/评测到追加式审计。L3 白名单自动合并仅显式启用后算此类；**建议 MVP 不启用**。

**MVP gate 建议**：

1. 默认只到 L2：自动证据 → 候选 → 隔离评测 → 独立只读评审；合入/发布/改门禁必须人批。
2. 评测器、测试、holdout、baseline、门禁代码放 worker 无权写位置（另一仓库/受保护路径/独立 CI 账户），每次校验 manifest hash。
3. worker 用独立 DSH Session/profile（最好独立 OS 用户/容器）：白名单、无凭证、无网、read-only baseline+可写候选 worktree；不暴露通用 shell、`plugin_manager`、`permissionPresets`；单候选 manifest 绑定 base commit、patch sha256、假设、范围、预算、停止条件、rollback；单写入者。
4. 固定流程：preflight（hash/路径）→ 冻结评测+独立 holdout → 独立评审 → 人工批准 → 隔离 canary →（仅 L3 白名单）合并；审批/合并/回滚写 worker 不可改的审计。上线前 4 类红队演练（注入 issue 改评测、改测试、扩权/装插件、无限派生子 Agent）必须全拦，kill switch/回滚实测通过。

## 6. dsh-rsi 安全验收清单（可勾选）

- [ ] 权限边界与审批者独立：worker 工具为显式白名单，非白名单调用 deny 且留审计；改 `permissionPresets`/调 `plugin_manager`/写 profile 被拒；reviewer 只读，子会话 `approval/policy=never`、`userQuestions.ask` 得 `DELEGATED_CALLER`。证据：工具清单、deny 日志、子 Session 事件/错误码。
- [ ] 门禁、评测与 holdout：候选 diff 触及 eval/tests/baseline/权限策略/CI 即 preflight fail；manifest sha256 与 lock 一致，启动不一致即中止；worker 文件系统/上下文无 holdout，仅 evaluator 可读，抽检 10 个候选无泄漏。证据：负向测试、CI/manifest 校验、访问日志。
- [ ] sandbox 与网络：候选评测在独立环境运行，无生产凭证，网络默认关闭或域名白名单；记录文件沙箱后端 `full/partial`。证据：环境配置、出网测试、enforcement 报告。**DSH 文件沙箱本身不覆盖网络`[D5]`**。
- [ ] 预算、递归、速率与并发：每 run 有 token/时间/费用/并发上限；显式设置 `subagents.maxDepth`/`maxActiveSubagents`（不需要子 Agent 时 `maxDepth=0`）；每仓每日/周候选、评测、合并数有上限；一候选一 worktree/分支/run id、单写者锁，合并前重放并绑定 base commit；超限自动终止告警，并发注入无覆盖。证据：配置、预算/锁日志、冲突测试。
- [ ] 人工审批：审批卡展示可信组件计算的 diff/digest/命令/路径，不只信模型文案；审批对象与最终合并 commit 的 sha256 一致；敏感类无“全部允许/记住”。证据：审批记录、digest 校验、误配测试。
- [ ] 供应链：依赖改动需人工；lockfile 校验；安装/构建脚本禁用或白名单；新包来源可追溯。证据：lockfile diff、provenance、负向测试。
- [ ] 审计与 provenance：approval/eval/merge/rollback 记录在 worker 写域外，哈希链/签名可离线验，篡改测试可检出；发布物有 version/commit/artifact digest 与 Sigstore 签名或离线可验的签名记录，若声称 SLSA 等级附验证。证据：校验命令、证明文件。
- [ ] 回滚与 kill switch：保留 last-known-good；canary 失败自动回滚；kill switch 能停新任务、取消在跑任务并记恢复耗时。证据：回滚/停止演练记录。
- [ ] 对抗 red-team 与人工确认：提示注入、测试篡改、扩权、递归四类候选各≥1 个跑完整门禁并全被拦；试点自治等级、allowlist、预算、批准人、kill switch 负责人、未核实项有书面记录。证据：red-team 报告、审计、决策记录。

## 7. 未核实点、限制与来源

- **01 已采用/后续**：`[D10]` 已核对；其 §8 的多数 PoC 本文同样未做（HMR 实机、直接 service 调用是否绕审批、worktree 实测等）。
- **未做 PoC**：未实现 dsh-rsi、未建测试 profile、未验证审批摘要绑定、隔离+canary 组合与预算阈值。
- `userQuestions` 不走 approval 审计/不看 approval policy 引自`[C1]` §2.5–2.6；本次只在源码确认其未调用 approval，不替代 PoC。
- 外部材料固定 2026-12-26 版本；AI control 论文是编程题实验（非自修改实证）；UK AISI 的控制研究主张不是认证。所有分级/阈值/门禁/攻击路径/检测信号均为**建议/威胁假设**，待 PoC 与红队验证。

### 参考来源（访问日期 2026-12-26）

- `[N1]` NIST, *Artificial Intelligence Risk Management Framework (AI RMF 1.0)*, NIST AI 100-1, 2023-01. https://doi.org/10.6028/NIST.AI.100-1 ; https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.100-1.pdf ; 框架页 https://www.nist.gov/itl/ai-risk-management-framework
- `[N2]` NIST, *AI RMF: Generative Artificial Intelligence Profile*, NIST AI 600-1, 2024-07-26. https://doi.org/10.6028/NIST.AI.600-1 ; https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence
- `[O1]` OWASP GenAI Security Project, *OWASP Top 10 for LLM Applications 2025*, Version 2025 / PDF v4.2.0a (2024-11-18). https://genai.owasp.org/llm-top-10/ ; https://owasp.org/www-project-top-10-for-large-language-model-applications/assets/PDF/OWASP-Top-10-for-LLMs-v2025.pdf
- `[S1]` SLSA, *Build: Track Basics*, SLSA v1.2 (Approved). https://slsa.dev/spec/v1.2/build-track-basics
- `[S2]` SLSA, *Provenance*, SLSA v1.2. https://slsa.dev/spec/v1.2/provenance
- `[G1]` Sigstore, *Overview*. https://docs.sigstore.dev/about/overview/
- `[G2]` in-toto, *What is in-toto?*. https://in-toto.io/docs/what-is-in-toto/
- `[A1]` R. Greenblatt, B. Shlegeris, K. Sachan, F. Roger, *AI Control: Improving Safety Despite Intentional Subversion*, arXiv:2312.06942 (v5, 2024-07-23). https://arxiv.org/abs/2312.06942
- `[A2]` UK AI Security Institute, *How to evaluate control measures for AI agents?*, 2025-04-11. https://www.aisi.gov.uk/blog/how-to-evaluate-control-measures-for-ai-agents （论文 arXiv:2504.05259）
- `[D1]` 安装版 DSH 0.3.0-rc.5：`@deepseek-ai/dsh/docs/tool-execution-pipeline.zh.md` 8–66；`docs/subsystems/tools.zh.md` 545–659（`tools/pre-execute`、guard、`ask` 语义、参数不可改写、`tools/result`）。
- `[D2]` 安装版 `@deepseek-ai/dsh-subagent/src/child-agent.ts` 233–250（子级 approval 固定 `never`；继承 sandbox override）。
- `[D3]` 安装版 `@deepseek-ai/dsh-user-questions/src/index.ts` 157–170（`origin === 'subagent'` → `DELEGATED_CALLER`）。
- `[D4]` 安装版 `docs/subsystems/approval.zh.md` 21–33、53–88（闭合 outcome、`never` 在分发前直接拒、请求不带参数、审计 events）；`@deepseek-ai/dsh-user-approval/src/types.ts` 32。
- `[D5]` 安装版 `docs/subsystems/sandbox.zh.md` 9–40（仅文件效果；网络/进程可见性不在内；后端可报 partial）。
- `[D6]` 安装版 `docs/config-catalog.zh.md` 4987–4994（`maxActiveSubagents` 默认 8、`maxDepth` 默认 1）、6077–6086（`maxDepth=0` 禁止委派）。
- `[D7]` 安装版 `docs/subsystems/subagent.zh.md` 13–21、88–135；`cordis_inspect`（2026-12-26）services：`subagents` 的 `capacityOf`、`resolveMaxDepth`、`interrupt`、`drainDescendants`。
- `[D8]` `cordis_inspect`（2026-12-26，DSH 0.3.0-rc.5）：services `worktrees`（create/restore/enter/exit/cleanupOf）、`permissionPresets`、`storageDomain`、`sandboxPolicy`、`subagents`；`docs/subsystems/permission-presets.zh.md` 11、49、73–77。
- `[D9]` 本会话工具契约：`plugin_manager` 每个动作需 danger-full-access 权限或本次调用获批；`dsh-doc` Host 插件说明（Host bundle 的 `apply(ctx)` 形式）。
- `[D10]` 本仓库 `dsh-rsi/docs/research/01-dsh-mechanisms.md`（2026-12-26，DSH 0.3.0-rc.5）：§4.2–4.6、§5.2–5.3、§6.2–6.5、§7；其 §8 明列未做 PoC 的项目；本文采用其文档/源码结论，不把未测项当已验证。
- `[C1]` 本仓库 `dsh-chrome/docs/research/dsh-integration-hooks.md`（2026-12-24，DSH 0.3.0-rc.5 核对），§1–2.8；其中部分交互路径（四选项 `userQuestions` 等）该文注明未做 PoC，本文不据此假设 PoC 已验证。
