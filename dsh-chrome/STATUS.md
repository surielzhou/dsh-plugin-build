# dsh-chrome — Status

- Last updated: 2027-01-02
- Stage: `Usable`
- One-liner: 用自研 Chrome 扩展 + native messaging host + UDS + DSH Host-only bundle，为 DSH 做 Codex `@Chrome` 式浏览器能力；M1–M3 与 S1–S6 最终验收通过，已可本机使用。
- Iteration owner: Codex 负责分支修复，dsh 复测并给出结果，Gemini 独立评审。
- Wayfinder maps: [浏览器桥](.scratch/dsh-chrome-bridge/map.md) · [评测](.scratch/dsh-chrome-evaluation/map.md) · [操作架构](.scratch/dsh-chrome-architecture/map.md)

## Current

- PR #98 的六项能力回归已在当前分支实现。最新待测版本为本 PR 干净 HEAD。#138、#139、#140 新建，#111、#112 和 #124 在原单追加验收。保留全部待复测单。
- [PR #98](https://github.com/surielzhou/dsh-plugin-build/pull/98) 保持 Draft。分支已同步 main `af0d645`。本轮修复针对 `4e7206b` 的 [P1 #130](https://github.com/surielzhou/dsh-plugin-build/issues/130) 和 #132–#137。#124 动态目标和 #125 短任务还需同版盲测。
- [dsh 最新复测](https://github.com/surielzhou/dsh-plugin-build/pull/98#issuecomment-8297813093)的 candidate-v33 63/63，已关闭 #108、#119、#127、#128。[form-v9 复算](evals/experiments/form-v9/README.md)快检 70/72，D 11/36 次使用批次，8/15 个预标片段核实。操作决策总数 249→229，差值中位数 0。没有 Gemini 对最新提交的独立通过意见。

## 历史进展

- [PR #42](https://github.com/surielzhou/dsh-plugin-build/pull/42) 已合入 main（`8deb562`），合入后的插件目录与 `345eebd` 一致。[PR #98 第三轮](https://github.com/surielzhou/dsh-plugin-build/pull/98#issuecomment-8206468203) 在 `73fe786` 通过基线 63/63、表单 36/36，#105、#106 已关闭。双勾选 2/4/2 轮，未过每次两轮门槛。
- `4014582` 的 candidate-v32 通过 63/63，烟测仍复现 #117。六场景通过 36/36，keyboard、async 开启批次时多走决策轮次。混合操作 6/6。详见[验证记录](#verification)。
- **Review wave 5 修复 + baseline-v5（2026-12-27，branch `fix/dsh-chrome-review-wave-5`，commit `c87efec`）**：14 条 open 全部处理（#37/#32/#38/#28/#18 runtime；#33/#34/#35/#20/#39/#23/#10 eval；#36/#40 docs）。新增行为回归：queue epoch 失效、wait.for 未授权断读、cleanup_leak 同批停止、terminal 判定、usage 缺失不计 0、report comparability/脱敏。11/11 `test/*.test.mjs` 通过；`--validate --caseset v3` 通过。**baseline-v5 53/53 pass、0 gaps、hard gates 0**：positive totalTokens 2,928,218、mean 162,678.78、geomean 149,701.79、case-equal E2E p50 7,703.5ms、p95 21,324ms、calls/success 5.83。caseset v3 sha `cfb41410…`；报告 [baseline-v5.md](evals/reports/baseline-v5.md)。
- **Review wave 5 triage（2026-12-27，新分支 `fix/dsh-chrome-review-wave-5` 从 `main@4b282fa` 创建）**：reviewer 又提交 9 条新 issue **#32–#40** 并 reopen **#10/#18/#20/#23/#28**（当前 14 open）；全量阅读并写入 [evals/REVIEW-WAVE-5.md](evals/REVIEW-WAVE-5.md)。P0：**#37** chrome_download 目标 URL 未过 blocklist/授权；**#32** 断连后排队 chrome_act 仍在重连执行；**#33** 非零退出/缺 final 仍 pass；**#34** 缺 usage 被按 0 计；**#35** 断言实际内容泄露到可入库 reports；**#20** 模型/caseset 不同仍算 paired ratio。中/低：**#38/#28/#18** wait/scroll 跨 origin refs 与审计、**#39/#23** trace origin 提取/失效和 XHS 断言、**#10** cleanup_leak 同批继续、**#36/#40** 文档。随后已在同一分支完成修复并重建 baseline-v5（见下）；baseline-v4 保留历史。
- **#28/#29/#27 后续推进（2026-12-27）**：#28 动态跨 origin 判断提取为 `lib/sites.js:postActionOriginDecision()`（授权集合 / site grant / allowAll / blocked），加 5 类单元断言；#29 新增 `lib/queue.js:runTabActionSlot()`，把 action、ref 无效化、metadata refresh 放进同一个 per-tab slot；`test/tab-queue.test.mjs` 用延迟 fake 证明两个完整 slot 不交错、第一调用 refresh 时第二 action 不会开始。`evals/MANUAL-ACCEPTANCE.md` 记录 #27 必须补的人工四选项/高风险审批矩阵（自动矩阵仍未做人工验收，明确标 unverified，不把 0 次自动交互当体验结论）。
- **Review wave 4 全量闭环（截至 2026-12-27 早先；之后 reviewer 新评论 reopen #10/#18/#20/#23/#28，见 wave5）**。已关闭 #17/#19/#20/#21/#23/#24/#26/#30/#29/#18/#28；#22/#25 为已拒绝旧候选 not planned；#27/#31 以 unverified/limitation not planned 关闭（见 MANUAL-ACCEPTANCE.md 与 issue 评论）。baseline-v4 已重建；任何候选/正式验收仍需补真实双 origin/并发/人工/下载实测。
- **Review wave 4 修复（2026-12-26，branch `fix/dsh-chrome-review-wave-4`）**：#17 `chrome_tabs create {http(s) url}` 现在在 preExecute 先 `classifyNavigationTarget` + `authorizeOrigin`（blocklist/授权拒绝在打开标签前），加 `test/tabs-create-auth.test.mjs`；#18 hard gate 参与 run outcome、手工 decline 计数、permission audit join/grant state compare；#19 后代 session token/UI 计数、chrome-only errorCodes/chromeToolErrors；#20 报告主指标/provenance/commit/caseset/model/batch；#21 新 natural negative prompts + 全 11 个 L1 tests；#23 XHS 必须引用快照里实际 link title；#24 Chrome 错误过滤。初版修复的 `baseline-v2`（f274d48）已被 follow-up 的 `baseline-v3` 取代（历史保留）。
- **Review follow-up（2026-12-26，bd20baa + 0a4658a）**：#20 加 infra_error 最多 1 次重试（原 attempt 记 supersededBy）与 SIGTERM 超时自建 tab 清理/cleanup_leak preflight；#26 snapshot 截断分 `truncatedBy`（nodes/chars）并给出可用参数提示；#28 动态跨 origin 动作后若 origin 未授权则不返回该页 url/title（`originAuthorizationRequired`）；#29 `chrome_act` 的 action + ref 无效化 + metadata 刷新整体在 per-tab queue 内；#30 bridge 测试增加“写已生效但响应丢失→CONNECTION_LOST→重连不重放”；#31 download 返回 moved/browserRecordMayBeStale 与用户提示、失败保留 source path。新增/更新的测试仍在原 11 个 `test/*.test.mjs` 中，无新增 test 文件。
- **上一 baseline-v4（历史）**：caseset v2 / commit `669bcc6` / 53/53 pass、gaps 0、hard gates 0；被 wave5 修复后的 baseline-v5 取代，不再用于候选对比（[baseline-v4.md](evals/reports/baseline-v4.md)）。
- **验收限制（必须继续记住）**：#18 对“isError 前已副作用”无法仅由 trace+state 证明；#27 人工授权验收 unverified；#28/#29 仅有 unit/contract 测试，真实双 origin / 真实并发未验；#31 实际 Chrome 下载记录一致性未验；#22/#25 属旧候选路线已 not planned。旧 baseline-v1/v2/v3 与 5 个 context-tax candidates 仅历史。
- **下一阶段 Wayfinder（2026-12-26，找路完成）**：在干净分支 `feat/dsh-chrome-evaluation-2` 上完成评估与优化地图（从 main `06b9de9` 新建；旧 `feat/dsh-chrome-evaluation` 保留含 dsh-team/dsh-rsi 调研，不再续用）；**8 张票全部 resolved**，frontier 为空，可进入实现：`dsh-chrome/evals/` 下的 [METRICS.md](evals/METRICS.md)、[GLOSSARY.md](evals/GLOSSARY.md)、[BASELINE.md](evals/BASELINE.md)、[RUNNER.md](evals/RUNNER.md)、[FRICTION.md](evals/FRICTION.md)。**caseset v1 + runner 已建；正式 baseline 44/44 pass 已采集（commit db04073）。**
- **评估实现第一轮（2026-12-26）**：`evals/cases/` 20 条 + `evals/casesets/v1.json`（8 L1 / 6 `positive_browser_execution` / 2 `permission_boundary` / 4 negative），`evals/runner/` 的 `run.mjs` / `trace.mjs` / `report.mjs` / `eval-profile.patch.yml`；本机 `$DSH_HOME/profiles/dsh-chrome-eval` 已建（headless + dsh-chrome + 本地凭据 overlay）。**全量 smoke：20/20 pass**（[smoke-all.md](evals/reports/smoke-all.md)，repeat=1，不是 baseline），28 assertions 全过、0 dataQualityGaps、12 条 agent trace 中 0 NOT_CONNECTED。
- **全局评审 issue 规范已落地（2026-12-26）**：新增 [AGENTS.md §8](../AGENTS.md)、[docs/review-issues.md](../docs/review-issues.md)、[docs/plugin-playbook.md §8](../docs/plugin-playbook.md) 与 `.github/ISSUE_TEMPLATE/plugin-review.md`；GitHub label `review` 已创建。见 [全局插件版本评审 issue 规范](.scratch/dsh-chrome-evaluation/issues/08-plugin-review-issue-protocol.md)。
- **最终验收通过（2026-12-25）**：S1–S6 主路径均通过；完整清单与已知限制见 [docs/FINAL-ACCEPTANCE.md](docs/FINAL-ACCEPTANCE.md)，证据见本文件 Verification。阶段从 `Testing` 推进到 `Usable`（仅限已验收范围）。
- 本轮补齐：跳过 + 120s 超时 fail-closed、第二个 DSH Session 对 first-session tab 的 `TAB_NOT_OWNED`、`chrome_download list`、`chrome_eval` awaitPromise→7、`chrome_cdp DOM.getDocument`、同 tab 队列并发单测（`TAB_QUEUE_SERIAL_OK`）。
- 收尾：grant/blocklist/allowAll 全空、audit 0、5 个能力开关全关、测试 tab 与 fixture server 已清理、Host 已 reload 读回干净状态；README 已补最终验收与卸载/回滚。

## Done

- [x] 2027-01-02 · #138 统一主动、动作后和部分执行交回时的授权提示，#124 等待预定目标时复核前置状态，#112 优先保留结果证据及同名按钮的行标题。#111 可按唯一可见文本范围编辑带行内样式的陌生控件，#139 按步骤和子项记录实际终检范围，#140 首次输入前有界等待非交互加载遮罩。同步[六项隔离对照和 form-v11](evals/FORM-BENCHMARK.md)。

- [x] #130 人工站点审批独立计时，保留外层取消与已用预算。#132 全文替换在聚焦后复核前提，#133 多字段填表提前拒绝自相冲突的前提。#136 已核实的选择在附加观察超时时保留结果。#137 原触发器展开时可更改自身标签，仍须核对面板归属。
- [x] #134 框架参数拒绝的回放与预检计数统一。#135 支持选择后粘贴及中间只读等待，原步骤号不变。form-v10 覆盖五种高风险请求、截图人工举证和动作前 URL 异常。#124、#125 调整折叠控件提示、状态文字排序和成功填表回执。见[实测与待验项](#verification)。

- [x] T10 的本地候选检查。同版盲测、人工授权与独立评审待验收。`setValue`、`fill` 等编辑在聚焦后再次核对前提。单步和批次都使用原调用截止时间。隔离测试新增按下后的取消与重新认领。

- [x] T9 冻结 form-v9 业务片段与配对验收。[form-v9](evals/FORM-BENCHMARK.md) 预登记 12 个场景，分开核对页面、声明、整段合批与操作成本。原来的 form-v8 按采集提交回放。

- [x] T5–T8 计划预检、目标归属、联合终检与交回。`steps` 支持 `requires` 与 `locator.openedBy`。在首写前检查已知冲突，按字段保留最终目标，核对步骤前提和批末状态。写后异常只在原授权和预算内读回，允许时附上新观察，`none` 不附页面内容。回执区分子项、终检和读取耗时。

- [x] T3–T4 同标签串行与调用审计。同标签的动作、上传、求值和 CDP 串行。写入期间拍到的中间结果不能作为后续依据。许可审计不可用时拒绝执行。回执的 `delivery` 只统计已发送、已回应和释放的写入指令，不证明业务生效。

- [x] T1–T2 固定调用契约并修正异常释放。丢失按下回执或取消时，鼠标最多在目标外尝试释放一次。已送出的释放不重试。指针捕获仍可能触发点击和提交，先核实再决定后续操作。

- [x] 确认 Q7–Q12，将[终审问题](.scratch/dsh-chrome-architecture/issues/08-freeze.md#answer)对应到验收场景和开发任务，核对当前计划校验器的输入边界。

- [x] 归档[兼容与收益的十项决定](.scratch/dsh-chrome-architecture/issues/06-validation.md#answer)，完成[跨模块终审对照](evals/experiments/module-handoff/README.md)。核实同标签并发、失败释放与模型回执的区别。将 16 项开放评审对应到[十项开发任务](docs/action-implementation-plan.md)及[当前现场验收](evals/MANUAL-ACCEPTANCE.md)。

- [x] 归档结果裁决票。记录[旧调用的兼容要求](docs/specs/dsh-chrome-actions.md#45-旧调用如何验收)、[决策对照](docs/specs/dsh-chrome-actions.md#对照和决策轮次)、[耗时与用量门槛](docs/specs/dsh-chrome-actions.md#耗时和用量怎样验收)和[五批原件复算](evals/experiments/decision-benefit/README.md)。主组 12/18 对少了决策，其中 6 对没用批次。
- [x] 归档计划执行票，记录[业务目标怎样判定](docs/specs/dsh-chrome-actions.md#业务目标怎样判定)、[超时后谁来判断](docs/specs/dsh-chrome-actions.md#超时后谁来判断)及[19 组结果对照](evals/experiments/outcome-evidence/README.md)。
- [x] 归档观察票，整理[步骤依赖](docs/specs/dsh-chrome-actions.md#步骤依赖怎样表达)、预检与[部分完成后的恢复](docs/specs/dsh-chrome-actions.md#部分完成后如何恢复)。记录[19 组执行对照](evals/experiments/plan-execution/README.md)。
- [x] 记录两轮观察决策，补充[批内复核与交回模型](docs/specs/dsh-chrome-actions.md#批内复核与交回模型)和[当前 Host 的 13 组对照](evals/experiments/batch-observation/README.md)。归档控件能力票。
- [x] 撤去实验页的完整源码入口，分别核对局部修改、选区不完整、回滚和内部值偏差。归档[分组记录](evals/experiments/no-source-verification/results.json)及操作端与离线判定的差异。更新[陌生控件的核实方案](.scratch/dsh-chrome-architecture/issues/07-control-capabilities.md)。
- [x] 使用 Codex Chrome 扩展实际操作与上轮同版本的输入控件，增加隐藏接口、完整源码视图与配对反例。归档[分组结果](evals/experiments/codex-controls/results.json)，补充[全选、传递及核实条件](docs/specs/dsh-chrome-actions.md#全选传递和核实分别判断)。
- [x] 补齐跨组件交互的架构评审问题。完成[六类输入区的隔离对照](evals/experiments/control-capabilities/README.md)，记录通用输入可达和局部误报全文的条件。未增加组件适配或工具权限。
- [x] 复核五批 form-v8 原始记录，归档[同版结果](evals/experiments/form-v8/README.md)。完成[两项 Codex 对照调研](.scratch/dsh-chrome-architecture/map.md#decisions-so-far)，整理[术语](GLOSSARY.md)、现有动作、模块分工、失败与验收草案。未进行架构切换。
- [x] #117、#118 保留大页标题与小分区，扩展自动观察的同源恢复。#119–#121 校正授权审计、A/B 运行定义、合法收缩路径与[指标说明](evals/METRICS.md)。
- [x] #122–#125 增加 `replaceText` 和同批选区保护，拒绝选区后追加。优化单字段恢复与关联选项指引。新增独立动态场景、[组件对照](evals/INTERACTION-BENCHMARK.md)与场景级恢复计数。

- [x] 动态目标前取消多余导航等待，已验证的普通文本自动观察按需补等。保留显式等待、异步回滚检查和状态正文。增加[同接口耗时对照](evals/INTERACTION-BENCHMARK.md#同接口耗时对照)。
- [x] 统一单步和批次的文本验证、局部选区与粘贴。补齐局部遮挡、单步自动观察、批次内按角色和名称定位新目标、受限视口点按和拖动。更新[桥规格](docs/specs/dsh-chrome-bridge.md)、[设计决策](docs/research/chrome-interaction-review.md#通用交互与组件边界)、审计指标与评测。
- [x] 核对补充照片与候选的[通用交互边界](docs/research/chrome-interaction-review.md#通用交互与组件边界)，更正 README 中过时的批次默认值。当时的代码为 `4279b38`。
- [x] 补全嵌套组合控件与零按下回执、同源导航后只读恢复、编辑器整份替换与核验、焦点与浮层快照、有界等待及求值审批风险提示。新增[盲评隔离对照](evals/BLIND-BENCHMARK.md)及 [form-v6](evals/FORM-BENCHMARK.md) 采集和报告。
- [x] 完成 `batch.steps` 的 12 类单步动作和 `check`。逐项预检，固定目标和标签，操作前复核权限、文档和条件。逐步回执区分确认、仅执行和未知结果。新增混合控件、动态标签、编辑器、原生日期时间和安全拒绝场景。
- [x] 修复组合框内嵌输入命中、多选浮层卸载后的选中证明和零按下遮挡的原引用处理。更新 [form-v5](evals/FORM-BENCHMARK.md) 同版本开关对照、审计回放与逐步指标。

- [x] 复核 [baseline-v28](evals/reports/baseline-v28.md) 与 [form-v3](evals/experiments/form-v3/README.md)，核对慢操作、Chrome 调用和 32 张截图标注。新增全组耗时、超时和最慢重复，保留失败和缺测。
- [x] 局部 AX 超时后重新验权及比对文档，至多一次全树读取，不重发动作。仅持续授权的实验模式可提示同组目标。#107 补标签桥超时、历史前进后退、缺失标签与连接编号的审计回归。

- [x] #100 仅在 DOM 与新 AX 的两项原节点均一致时给出最终核对提示和新引用。补充过期容器恢复与组合框属性。#105 允许只读超时单条授权，以及授权后预检拒绝的合法审计。#106 增加只有错误名、错误码和审计回执的失败用例。写入缺证仍失败。
- [x] 回放 [baseline-v27](evals/reports/baseline-v27.md) 与 [form-v2 两批原件](evals/experiments/form-v2/README.md)。定位 51 个额外工具和跨运行时浮点误差。评测进程单独停用可选记忆插件，记录首轮输入和实际工具数，C/D 强制同一检出。
- [x] #99 向导明确要求 Enter，日期确认前禁止保存，改值撤销确认。#100 仅在候选打开批量时提示能力和成功回执。#101 批量时限在后续观察前清除。#104 区分确认未写入、部分完成和派发未知，保留先读回再决定的提示。
- [x] #102 调度和回放共享重试条件，存储故障不覆盖已测失败。#103 补预检拒绝、失败审计、进度核对、组间环境与次数约束、分阶段汇总和截图用途模板。清单 v26 升版 7 条 L1，保留历史定义。
- [x] #97 专项按实际会话核对任务、终态与指标，校验独立页面计数、交替次序及全批次。清单 v25 仅调整 `l1-form-benchmark` 至第 3 版，保留旧定义。
- [x] 新增只读正式配对检查。清单 v24 增加 1 条 L1，正式评测每边 63 次。保留原有 15 个 Agent 用例与 168 条断言，独立核对两批来源、指标和适用范围。
- [x] 票 10 隔离双勾选接入 Host，逐项核记进度与最终状态。清单 v23 共 32 条，增加双勾选 L1，更新 Host、动作助手和专项回放用例。保留历史定义。
- [x] #96 明确单框、原生下拉、关联列表、确认回车和同表单填写的适用条件。保留部分完成回执，区分未派发和写后状态未知。
- [x] 建立决策、独立事件、专项调度与回放测试。保留旧清单，补充[历史逐动作统计](evals/decisions-baseline-v21.json)。
- [x] 编排长表单专项、动作选择、同组双勾选原型及混合字段评审顺序，登记[设计票 10](.scratch/dsh-chrome-evaluation/issues/10-batch-execution.md)。
- [x] #95 回放保留认领前已交付的有效正文，移除旧游标。共享和用例断言在运行前校验。分页用例限制首段只取一次，旧定义按原清单回放。
- [x] #92 回放按同标签和连接的认领调用号核对整条续读链，结果乱序不会跨认领续读。
- [x] #93 新增带首尾代码的分页任务、隔离 Chrome 复核、真实时钟过期检查和续读计数断言。
- [x] #94 标签工具省略无值的可选字段。新增安装版无损 JSON、输出结构及 Agent 共享断言。

- [x] #90 只累计同一冻结视图已交付的正文，续页更新快照编号和有效引用，断链后停止合并。保留旧版提示兼容和原始失败记录。
- [x] #91 补齐动作、Host、回放边界与归档遍历。归档数量按提交记录。

- [x] #83–#84 使用桥派发通知推进版本，回放按调用序号分别维护快照与动作状态。通过快照编号保留 #60 的真实失效判断。
- [x] #85–#88 分开等待期限，拒绝原生日期时间输入，核对滚动和 Shadow DOM 点击、预检冲突与调试器丢页。修正字段派发状态与文本超限指引。
- [x] #89 补齐审计缺口重算、观察指标归档、历史格式边界、游标与静默测试。更新规格与人工验收说明。

- 2026-12-28 #77–#82 复用同一套快照读取和发布逻辑，新增控件状态、范围与游标、点击命中保护、条件等待、动作后观察和受限表单动作。修复取消后的输入释放、同 URL 重载后的冻结证据和删除行误判。见[设计票 09](.scratch/dsh-chrome-evaluation/issues/09-form-e2e-optimization.md)。

- 2026-12-28 按用户提交的同一轮真实表单反馈登记六条 `review` Issue，核对补图中的三项续读验收条件。已用合成 AX 树复查控件状态缺失与双重截断限制。

- [x] #72 按标签页版本保护快照发布、引用清理、标签归属和刷新。提交时分配全会话引用，按下和释放保持成对。
- [x] #73 保留操作自身发现的 `TAB_NOT_FOUND` 和同一调用的失效记录。
- [x] #74 逐条检查归档来源、会话和指标，说明不可回放的原因。
- [x] #75 新建报告时保护旧文件，归档说明按来源分类，旧格式在读取时兼容。
- [x] #76 保持结果处理顺序，用调用序号分别比较快照和动作元数据的新旧。
- [x] #68 旧快照和截图失败不再清除并发产生的新快照。
- [x] #69 标签消失时记录实际清理，释放该页后回放清除旧证据。
- [x] #70 依据调用与结果的先后，分别处理正文与地址、标题。
- [x] #71 逐条核对 Agent 运行摘要和原始会话，并重建总表对照归档。补齐临时数据的命令行回归。
- [x] #63 即使第三轮同时出现新快照与撤权也能完成认领，提示引用失效。并发清理后若存在可验证的新快照则保留。
- [x] #65 在审批和排队后复验站点、授权与历史目标。快照与截图交付前复核文档。
- [x] #66 旧调用只有实际清理继承快照时才标记跨归属失效，回放保留新动作元数据。
- [x] #67 仅按真实动作读取 URL 参数，保留未授权目标和实际返回页面的检查。
- [x] #64 补齐 v11 至 v16 的 L1 批次和历史清单核验记录。报告器按完整批次编号保留归档说明，权限门槛列在首位。
- [x] #60 重新认领时复核等待期间取得的新快照，刷新地址和标题。同 URL 重载时立即使旧引用失效。
- [x] #61 取消时保留原归属，按目标站点记录主帧核对许可，补齐授权、竞争认领与断连回归。
- [x] #62 从 dsh 的本地批次补齐 baseline-v6 至 v12 的脱敏报告和核验记录，注明工具集差异。
- [x] #59 同 URL 重新认领时核对主文档并提示引用失效。按派发时的快照编号清除继承的原引用，保留不同编号的新快照。补齐 Host 与回放回归。
- [x] #57 补齐同一连接内认领变化的错误审计。重新认领已换页的标签页会清除旧证据。原文档未变或已取新快照时，迟到的旧调用不能清除仍有效的引用。
- [x] #58 补齐六个工具重连后的 e2 点击、站点授权时断连、双页断连和迟到的 `wait.for` Host 回归。校正第六轮覆盖记录。
- [x] #55 给预检通过的页面调用绑定原连接和标签页，断连时记录失效，防止旧请求在重新认领的同编号标签页执行。trace 清除断开连接的证据，保留新连接已取得的快照。

- [x] 本分支补齐 #49、#43 的调试器连接和文件复查失败清理。#52 在 Host 审计中标识目标标签页，trace 按标签页保留快照。#53 更新版本范围并增加可选的安装版加载检查。#54 明确点击检查点并校准基线链接。

- [x] #49、#43 统一在 Host 清除快照时记录失效状态，执行失败后将证据写入同一调用的审计。#50 在解析节点及实际使用前检查文档，上传使用解析得到的对象。#51 更新 README、METRICS、RUNNER 与桥规格。

- [x] #47、#43 在点击等待和定位后复查文档，防止跨重载发送鼠标事件、文本或滚动。#48、#28 为 `STALE_REF` 增加同一调用的快照失效审计，保留输入错误和并发新快照的有效证据。

- [x] #43 在引用解析和动作执行前检查主文档，补齐等待失败路径，验证原页面仍可操作。#44 检测最后一次请求后的配置变化。#45 接受带日期的查询命中标题。#46 逐条检查两侧加载插件的来源。补记评审协作决策，更新 v5 清单与命令。
- [x] `37d74f0` 分支补齐动态跳转授权审计、同源换页和断连后的引用失效、重试泄漏停批，以及批次可比性、缺失用量和小红书标题判定。同步 v4 清单、命令和协作约定。

- [x] Wayfinder 与可开工规格（01–09 全部 resolved；[dsh-chrome-bridge.md](docs/specs/dsh-chrome-bridge.md) 396 行已获评审）— 历史详见 git 与 [map.md](.scratch/dsh-chrome-bridge/map.md)
- [x] **M1 Host 插件**（`index.js` + `lib/`）：
  - [x] `BridgeServer` UDS 服务：`$DSH_HOME/chrome-bridge/run/<uuid>.sock`（目录 0700、socket 0600）、`current.json` 0600、单实例检测、stop 清理
  - [x] 帧协议（4B LE 长度 + JSON）、`bridge.hello`（protocol=1）、请求/响应/错误信封、超时/取消、`NOT_CONNECTED` / `CONNECTION_LOST`
  - [x] `chrome_tabs` 8 个 action + 每 Session tab 归属；`chrome_snapshot`（a11y 压缩 / text，默认 12000 字符、400 节点，`truncated`）
  - [x] 站点 origin 四选项 `userQuestions.ask` 路径（120s 超时 fail-closed）、blocklist、`Allow for this site` / `Allow for all sites` 持久 grant
  - [x] `/chrome-sites` 注册：list / revoke / revoke-all / block / unblock / clear-audit
  - [x] profile 级 `storageDomain` state（`dsh_chrome_bridge_<hash>`）：siteGrants / allowAllSites / blockedOrigins / audit 环；读时校验
  - [x] 子 Agent 隐藏/拒绝（`agent/created` restrict + `tools/pre-execute` + `tools/guard`）
  - [x] 基础审计落盘；`ctx.systemPrompt` 提示页面内容不可信
  - [x] `Config`（schemastery，默认值按规格第 6 节）
- [x] **Chrome MV3 扩展**（`extension/`）：固定扩展 ID `dbifanpjngcfifjelbcmjhcebaajoklp`；native host 连接、hello、tabs.create/activate/close/group、debugger.attach/detach/cdp（`Accessibility.getFullAXTree` / `Runtime.evaluate`）、Chrome WS/重连 alarm、popup 状态 + 重连 + Resume + 5 个能力开关（`history`/`upload`/`download`/`eval`/`cdp`，默认关；五类均已接入 Host）
- [x] **Native host**（`native-host/dsh-chrome-host.py`）：stdin/stdout 4B LE 帧 ↔ UDS 双向转发、socket 断开时退出让 Chrome 重连
- [x] **安装辅助**（`scripts/setup_macos.py`）：计算扩展 ID、可重复写 Chrome NativeMessagingHosts manifest（本机已成功执行）
- [x] 本地测试：`test/snapshot-and-sites.test.mjs`、`test/bridge-roundtrip.test.mjs`、`test/fixtures/`
- [x] 文档：README（功能/安装/配置）、`docs/DETAIL.md`、`locale/{en,zh}.json`、原创 `icon.svg`、`cordis.patch.yml`
- [x] 本机真实加载：`install_bundle` → `set_plugin include:dsh-chrome enabled=true` → `application: applied`；Chrome 以 Load unpacked 加载扩展、popup/连接状态正常
- [x] **M2 首轮（交互 + 截图 + lifecycle 开始）**：
  - [x] `chrome_act` 单动作全集：`navigate` / `back` / `forward` / `reload` / `click` / `type` / `select` / `scroll` / `key` / `wait`（`wait` 支持 `ms` 与文本 `for`）；`lib/act.js`
  - [x] ref 契约：每次快照 ref 单调递增（e1…不重用）；新快照/任何 mutating action/reload/导航后旧 ref → `STALE_REF`；无 snapshot 时不弹授权直接拒绝
  - [x] 显式 `navigate`/`back`/`forward` 的目标 origin 在动作前过授权；只允许 `http(s)`/`about:blank`，其他 scheme `TAB_RESTRICTED`
  - [x] `chrome_screenshot`：viewport / fullPage PNG → DSH attachment 图像附件 + 元数据；pre-execute 按当前 tab origin 授权并审计
  - [x] 同 tab `chrome_act` 入队串行（`withTabActionQueue`）；`agent/turn-stopping` 清理未标记的 Session 自建 tab，claimed 用户 tab 只释放归属
  - [x] 新 fixture `controls.html` 与 `test/act-helpers.test.mjs`；Host `Config` 的 `timeouts.screenshotMs` 已接入截图
  - [x] `click` 在授权当前 origin 后解析 anchor `href`，目标 origin 不同时先走同一四选项授权；`policyContext.origins` 让 guard 检查全部已授权 origin
  - [x] 真实 subagent 检查（`chrome-visibility-check`）：工具清单 `VISIBLE: no` / `CHROME_TOOLS_ABSENT`，未调用浏览器
- [x] **S6 断连基础**：
  - [x] `BridgeServer.onConnectionClosed` 在 ready 连接断开时触发 Host 清空所有 Session 的 tab/ref 归属（`activeStates`/`tabOwners`/`tabActionQueues`），旧绑定作废
  - [x] 扩展断连后 2 秒快速重试一次（`QUICK_RETRY_DELAY_MS=2000`, limit 1），之后回落 30s alarm；连上后计数清零
  - [x] 真实测试：kill 当前 native host → 约 3s 后出现新 host → 旧 tab（已生成所有权）在 `chrome_tabs list` 中变为未归属；重新 claim 后 `chrome_act wait` 成功
- [x] **M3 五件套（capability gate + approval + history/upload/download/eval/CDP）**：
  - [x] 能力通道：`bridge.hello` 的 `state.capabilitySwitches` + 扩展 `capabilities` 事件 → `BridgeServer.getCapabilities()`；未知/缺失一律 false（默认关）
  - [x] 高风险 pre-execute：capability 关闭 → `CAPABILITY_DISABLED`；无连接 → `NOT_CONNECTED`；启用后每次 `ctx.approval.request`，只有 `allowed-once` 继续（rejected/unavailable → `APPROVAL_DENIED`，cancelled → `CANCELLED`）；审批通过后仍需 blocklist 检查与当前站点授权
  - [x] `chrome_history`（extension `history.query` + Host 工具，query/from/to/maxResults bounded 1–100，默认 20）
  - [x] `chrome_eval`（Runtime.evaluate，awaitPromise/returnByValue，结果 bounded 12k，执行后 refs 失效）
  - [x] `chrome_cdp`（单条 CDP，sessionId 可选，结果 bounded 12k，执行后 refs 失效）；`lib/cdp-policy.js` allowlist + cookie/storage/target 危险方法永远拒绝
  - [x] `chrome_upload`：校验绝对存在文件 → 每次审批（卡内显示全部绝对路径）→ 站点授权 → `DOM.setFileInputFiles`，执行后 refs 失效；真实 upload.html 的 file input 成功显示 `selected:upload-sample.txt`
  - [x] `chrome_download`：`action:"download"` 用 Chrome downloads API 完成下载，Host 将文件移入 `$DSH_HOME/chrome-bridge/downloads/` 并返回路径；`action:"list"` 只读该目录；拒绝目录名/路径穿越；不接受模型指定的目标目录。真实下载得到 `download-sample.txt` 44 字节，内容与 fixture 一致
  - [x] 真实 popup 操作：History 开关 0→1 后 Host 从 `CAPABILITY_DISABLED` 变为通过能力检查（无效参数立即 `INVALID_ARGS`），再切回 0 后重新 `CAPABILITY_DISABLED`

## Next

1. dsh 按[同版检查](evals/FORM-BENCHMARK.md#复测步骤)核对 PR 最新干净提交与加载的 bundle。保留 v33 原件，按清单 v32 跑 smoke、baseline-v34 和 form-v11 快检。优先核实 linked / interaction 定位、keyboard / async 确认、fields 停止与 wizard 首屏。正式盲测另开 240 次，不补跑替换失败样本。
2. dsh 在原单复测 #111、#112、#124、#130 与 #132–#140。Gemini 独立复核本轮及 #109–#113、#116、#122–#125 的证据。按[人工验收](evals/MANUAL-ACCEPTANCE.md)核实 #114、#115。合并、默认推广、发布分别判断。
3. **Usable 后可选维护项**（不阻塞当前使用）：
   - 通过 DSH 工具框架同时发射两个真实 chrome_act 仍未形成并发（同轮多工具调用被框架顺序执行）
   - `browserId` 跨 Chrome 重启保持、无 answerer 的 `userQuestions` 路径、guard 对抗注入、更多 CDP 白名单命令/`sessionId`、Config 覆盖值未逐项验证（见 FINAL-ACCEPTANCE.md）
   - 人工授权验收与真实下载记录一致性仍未实测（见 MANUAL-ACCEPTANCE.md）
4. 改代码后运行全部 `test/*.test.mjs`，用 `node evals/runner/run.mjs --validate` 检查当前清单覆盖。
5. 在可复位的业务环境比较相同字段与保存结果，记录确认状态的截图、真实模型往返和耗时。

## Blockers / Decisions needed

- form-v11 的同版自然采用率、模型声明与三项成本均待验。未知控件的局部修改不能推出全文和持久化。站点未提供唯一目标或可信业务凭证时仍须停止。

- `4e7206b` 的加载版本已通过原件核实。该事实限当次测试，dsh 已按记录恢复日常环境。本轮未改 profile、未替换安装包，待新提交重新核对加载路径。

- 基线在原按钮清理释放时三次触发提交。候选尝试避开原目标，指针捕获仍可能触发实际点击。真实取消时序、拖拽、延后生效和跨会话并发须另验。

- form-v9 声明复核 72 条待办，截图用途 52 项待标。两个异常保留。P5 的 v33 两版工具定义不一致。新候选的自然采用、正式每场景 10 对、成本和人工审批尚无通过证据。

- 写前审计缺口已在模拟故障下加拦截。真实存储故障未测。当前接口不能由页面终值推断保存次数，缺少独立依据时必须保留未知。
- 现场值仍可能随输入改变。批次显式声明跨控件依赖，保存前核对业务对象与实际结果。
- [基线对照](evals/experiments/batch-observation/README.md)记录改名、同名换记录和错误归属。新定位要求触发项与目标区域有可验证关联，无法证明归属时仍需拆批。
- Host 的字段读回可能与控件内部数据不一致。未验证多数生产站点是否有独立全文证据。只需核实局部的任务不预设源码入口。要求全文精确替换时，尚缺在接口隐藏的站点确认文档范围、版本和完整内容的依据。
- 隔离环境中即使选区、复制及写后回显都一致，仍可能只改到了局部。需确定全文身份与完整范围的证据要求，以及能安全使用通用键鼠和粘贴的条件。缺少未针对性开发的真实控件盲测，不能宣称减少了求值或审批。
- [同页控件的批次范围](.scratch/dsh-chrome-evaluation/issues/10-batch-execution.md)仍开放。#108 移除 `aria-expanded` 后结果核实、#119 框架参数拒绝的审计缺口、#127 同字段先写再替换的预检、#128 五个高风险工具的审计分类已补候选回归，待同版复测。#124 在旧独立专项 D 组 0/3，v9 区分是否已有角色证据。
- #114 的跨工具任务范围与 #115 的审批卡仍需真实 DSH 验证。缺少生产长任务同口径对照及实际计费证据。局部编辑只处理能核实内容的目标，无法绑定完整文档时禁止破坏性替换。
- [#53](https://github.com/surielzhou/dsh-plugin-build/issues/53#issuecomment-8119365609) 的版本兼容阻塞已解除。#55 已关闭。两次工具调用之间断连时，离线回放到下一条带新连接编号的调用结果才能确认失效。历史记录若缺少重新认领时的失效标记，仅凭错误码无法还原当时的页面。
- 标签列表、主帧检查和实际派发是独立请求，期间仍可能导航。文本等待减少了桥请求，真实耗时待 dsh 测量。未归档完整授权状态，离线核对无法独立还原授权变更。同轮回放能比较调用先后，旧审计缺少实际派发的版本，不能还原每一种并发顺序。审计记录写入时的许可，无法单独证明已读取页面。自动批次五个扩展开关全关，高风险成功路径和人工授权需另验。其余限制见 [最终验收](docs/FINAL-ACCEPTANCE.md)。

## Verification

### 六项能力与 form-v11（2027-01-02）

- 本地分支工作树，Node 24.24.0，`node --test test/*.test.mjs` 18/18。首轮临时 socket 在受限环境报 EPERM，复跑时修正了快照提示与页面正文分离的测试预期。安装版 DSH 0.4.0-rc.2 执行 `test/host-actions.test.mjs --installed-dsh`，临时 bundle、盲评 Host、工具契约均通过。未修改日常 profile。
- Chrome 159.0.8154.113 临时回环页，`node test/form-e2e.mjs` 分别运行 `--dynamic`、`--text-ops`、`--plan`、`--batch`、`--oracle`、`--blind`、`--control`、`--cursor`、`--visual-ops`，均通过。动态等待期间前提回滚时只打开面板，未点击 Preview。短时遮挡消退后仅一次按下，持续遮挡、模态框、禁用、改名和节点替换均零按下。
- 提交前 `node evals/runner/blind-benchmark.mjs --capabilities` 三对固定夹具，`b2705a2` 3/18，工作树 18/18，#124 的固定路径两版都通过。提示正反例 6/15 → 15/15，陌生控件 0/6 → 6/6，负例均 12/12 安全停止，零误写。两组各 33 次动作、39 次显式观察。快照字符 11067 → 11898，脚本计时 6979 → 9825 ms。旧版提前拒绝行内编辑与被挡点击。仅作开发对照，干净提交证据见 PR，不推算真实收益。
- `node evals/runner/run.mjs --validate --caseset v32` 33 项，`node test/replay.mjs` 回放 45 份、拒绝两个旧版。form-v11 清单仍为 72 / 240 次，驱动和清单指纹见[同版复测](evals/FORM-BENCHMARK.md#复测步骤)。正式样本未采集。

### 4e7206b 复测回放与本轮候选（2027-01-02）

- 干净实现提交 [3fc36fb](https://github.com/surielzhou/dsh-plugin-build/commit/3fc36fb2a966d37a7d7ff3bb63637f653876d991) 的 `run.mjs --caseset v32 --only-bucket l1_script --label smoke-l1-3fc36fb` 为 18/18。`blind-benchmark.mjs` 的 31fd55a 对照 6/18，候选 18/18。`interaction-benchmark.mjs --replace-plan --fetch-fixtures` 的 4014582 与候选均完成 24/24、正确拒绝 3/3，零误写、零误核实。两组各 57 次调用，工具区间合计 8,084 和 8,067 毫秒，不能据此推断模型提速。
- 同版检查发现日常评测检出指向 `b591eda`。脚本读取工作区代码，真实 Agent 入口正确拒绝该组合。上述结果仅限隔离验证。dsh 应从最新 PR HEAD 核对实际加载 SHA，后续仅补测试和文档的提交也须匹配。
- #135 另在 Chrome `--oracle` 用真实选词、粘贴、展开、预览四步交互验证。页面独立计数为编辑、展开、预览各一次，预览值匹配，零错误目标、零提交。#133 在 `--plan` 检查直接和间接自依赖时两字段保持原值且零输入事件。
- 原版 `form-report.mjs` 的 `verifyIndex` 复算 72 份。candidate-v33 的 `replay.mjs` 对齐原档，45 份 Agent、168 断言、0 失败、0 硬门槛违规。未把单构建结果计成 P5。两份页面失败和成本明细见[复算](evals/experiments/form-v9/README.md)。
- 分支本地 `node --test test/*.test.mjs` 18/18。安装版 DSH 0.4.0-rc.2 执行 `test/host-actions.test.mjs --installed-dsh`，三项 OK。模拟等待 61 秒后两种授权可执行，超审批窗口不保存授权，预检与排队合计耗尽预算仍停。未操作真实授权卡。
- `node evals/runner/run.mjs --validate --caseset v32` 校验 33 项，`node test/replay.mjs` 45 份通过、2 份旧版拒绝。form-v10 计划 72 / 240 次，驱动及清单见[复测步骤](evals/FORM-BENCHMARK.md#复测步骤)。计划数不计实测。
- 隔离 Chrome 159.0.8154.113 的 `test/form-e2e.mjs` 逐项运行 `--plan`、`--dynamic`、`--oracle`、`--blind`、`--text-ops`、`--visual-ops`、`--cursor`、`--control`、`--batch` 和 `--pairs=1` 通过。聚焦使前提失效时全文写入 0 次，切换标签文案只点面板内目标，选择后丢附加快照保留结果。状态栏文字在输入确认和预览时可见。未采集新提交的真实 Agent 结果。

### T10 候选复核，待同版盲测与独立评审（2027-01-02）

- `fda197a` 通过工作区 v32 L1 脚本 18/18、六类盲评脚本 18/18、跨组件计划对照 24/24 及 3 个拒绝案例。随后实测聚焦会取消勾选，修正前仍写入文本，修正后两条路径均未改值。`--plan`、`--text-ops`、`--dynamic`、全套 18 个测试文件与安装版 Host 注册复验通过。Chrome 在按下后取消和重新认领均为一次按下、零点击、零提交，前者释放一次、后者不再释放。以 `1d7f592` 原驱动回放 5 批 form-v8 的 60 个会话，六场景综合 35/36，其余四批各 6/6。

### T9 冻结 form-v9 业务片段与配对验收（2027-01-02）

- `node --test test/*.test.mjs` 18/18，安装版 DSH 0.4.0-rc.2 `test/host-actions.test.mjs --installed-dsh` 通过。清单 v32 校验 33 项。隔离 Chrome `--oracle`、`--cursor`、`--control` 通过。两处同名按钮时 1 次展开、0 次预览、0 次编辑。回放测试覆盖错误归因、未交付次数、缺失子操作、配对错位、未采用及缺失或超预算成本。快检 72、正式 240 均为计划次数，未采集自然盲测。

### T5–T8 计划预检、目标归属、联合终检与交回（2027-01-02）

- `node test/form-e2e.mjs` 各自运行 `--plan`、`--dynamic`、`--text-ops`、`--visual-ops`、`--blind`、`--batch`。隔离 Chrome 159 固定混合流程 3 对，单步与批次各执行四项，动作调用 4→1，全树读取 5→2，最近一次中位 1315→748 ms。只测执行器。注入输入回执丢失后字段已命中，保留超时、停止余写，验证 diff 与 none。重新认领时的排队按键曾实际派发，修复后新增零派发回归，`node --test test/*.test.mjs` 18/18 通过。

### T3–T4 同标签串行与调用审计（2027-01-02）

- 隔离 Chrome `--plan`、Host 并发、单步许可丢失、进度失败、五类高风险拒绝与缺失终态通过。全套首轮 17/18，下载审批的源码断言未包含固定参数，更新后 `node test/tabs-create-auth.test.mjs` 通过。新采样 `auditVersion:2` 使用严格终态，历史数据按原版本回放。

### T1–T2 固定调用契约并修正异常释放（2027-01-02）

- 基线 `node --test test/*.test.mjs` 18/18 文件。三配置 `node test/host-actions.test.mjs`、`node test/act-helpers.test.mjs` 和 v32 清单 33 项通过。隔离 Chrome 159 `node test/form-e2e.mjs --plan` 中丢按下回执 1 次按下、0 点击、0 提交，丢释放回执与指针捕获均 1 点击、1 提交，均未点击旁边按钮。仅在本机夹具拦截提交，未写真实站点。

### 冻结 v1.0（2027-01-02）

- 终审票 08 已解决，核对规格迁移相关本地链接。PR #98 仍为草稿。未变更安装、配置、默认策略或发布状态。

### 冻结前的接口核对（2027-01-02）

- 在插件目录用 `node --input-type=module` 直接调用 `lib/action-plan.js` 的 `validatePlan`。普通引用点击通过，分别增加 `requires` 中的 `checked`、`value`、`values` 三种拟议条件均报 `INVALID_ARGS`。仅核对旧版输入边界，未派发浏览器动作，未测试新能力。

### 跨模块终审（2027-01-01）

- [取证说明与结果](evals/experiments/module-handoff/README.md)。基线 `ba8b3c1`。复用 `test/host-actions.test.mjs` 的内存模拟，4 种请求交错各 3 次。快照和求值均能在释放前完成，两个排队按键对照均被拦下。复用 `test/form-e2e.mjs` 的隔离 Chrome 159 空白页，正常、丢按下回执、目标外释放对照、丢释放回执各 3 次，逐次核对按下、点击、提交事件。记录为行为证据，包含未修复问题。
- 只读核对安装版 DSH `0.4.0-rc.2` 工具源码和 `dsh-doc`。已有测试从 `dsh-chrome/` 运行 `node --test test/*.test.mjs` 18/18 通过，`node evals/runner/run.mjs --validate --caseset v32` 校验 33 项，`node test/form-e2e.mjs` 分别加 `--blind`、`--plan`、`--dynamic` 均通过。未触碰真实审批、用户页面、插件设置或在线业务，未重跑模型盲测与 P5。
- 校验九工具、19 个单步、18 种步骤、3 个原始示例和扩展条件拒绝对照。核对 7 张决策票、开发任务依赖、16 个开放问题映射、链接和 `git diff --check`。

### 兼容性和真实决策收益（2027-01-01）

- 核对 `86a9490` 与 `1d7f592` 的插件、测试、评测驱动无代码差异。在内存中复用 `test/host-actions.test.mjs` 的注册环境，加载本机 DSH `0.4.0-rc.2` 工具定义。九工具默认与显式开启一致，移除 `chrome_act` 的 batch 枚举、targets、steps 和精确提示差异后与关闭组一致。未验证新版对旧版的运行时兼容，未改用户配置。
- 用原版 `verifyIndex` 和 `compare` 回放 DSH `0.4.0-rc.1` 的 5 批 form-v8，核对 60 个独立会话、工具与驱动指纹、[10 行场景配对和 9 项合计](evals/experiments/decision-benefit/README.md)。主组操作决策 148 → 125，首轮输入配对中位增加 901 token，完整验收 35/36。各批分开判断。未重跑真实模型、P5、人工审批或线上长任务。
- 从 `dsh-chrome/` 执行 `node --test test/*.test.mjs` 通过 18/18，`node evals/runner/run.mjs --validate --caseset v32` 校验 33 项清单。Chrome 159.0.8154.113 隔离运行 `node test/form-e2e.mjs` 的 `--plan`、`--dynamic`、`--batch --pairs=3` 均通过。核对九工具、19 个单步动作、18 种批次步骤、3 个示例、地图依赖及文档链接，`git diff --check` 通过。

### 业务结果、回执与审计（2027-01-01）

- 基线 `e5c12ab`，运行代码与 `1d7f592` 一致。从 `dsh-chrome/` 执行 `node --test test/*.test.mjs` 通过 18/18，`node test/form-e2e.mjs --blind --case=navigation` 通过。Chrome 159.0.8154.113，Node 24.24.0。
- [19 组对照](evals/experiments/outcome-evidence/README.md)各三轮，第二轮反序，57 次动作结果按组一致。核对前后快照、回执、实际事件、独立服务计数和模拟存储中的审计。含错误继续和证据缺口，不能当作通过率。未操作真实用户记录、启动 DSH 会话或重跑正式评测。
- 用 `ELECTRON_RUN_AS_NODE=1` 和临时脚本复用 `test/host-actions.test.mjs` 的入口，加载安装版 0.4.0-rc.2 工具校验器。非法模式在包装函数中被拒，之后零桥请求。合法对照有 6 次请求。两者均只记许可。未验证真实 Session 持久化和异步观察事件的顺序。
- 核对 9 个工具、19 个单步动作、18 种批次步骤、3 个现有示例、实验表格、地图依赖与本地链接。`git diff --check` 通过。

### 计划预检与恢复（2027-01-01）

- 基线 `06ce5ff`。从 `dsh-chrome/` 执行 `node test/action-plan.mjs`，另以 `node test/form-e2e.mjs` 分别执行 `--text-ops`、`--plan`、`--dynamic` 和 `--blind --case=choices`，均通过。Chrome 159.0.8154.113，Node 24.24.0。
- [隔离页面](evals/experiments/plan-execution/README.md)每组跑三次，第二轮反序。57 次初始请求，另有 4 组各三次按新观察重编的对照。核对状态、字段、输入与点击，组内结果一致，包含误拒与错误继续。使用模拟 DSH 服务和桥传输，未跑真实 DSH、线上业务或新版性能对照。
- `validatePlan` 接受原有对照，单独增加步骤号依赖、只读条件或 `openedBy` 均返回 `INVALID_ARGS`。核对 9 个工具、19 个单步动作、18 种批次步骤、3 个现有示例、实验记录、评审票依赖和文档链接。`git diff --check` 通过。

### 批次观察与依赖（2027-01-01）

- 基线 `5f6f037`。从 `dsh-chrome/` 分别执行 `node test/form-e2e.mjs` 加 `--plan`、`--dynamic`、`--batch` 和 `--cursor`，四种模式通过。Chrome 159.0.8154.113，Node 24.24.0。
- 复用同一 Host 测试入口，在隔离 Chrome 的回环页面交替顺序跑 13 个场景各三次。对照独立页面事件、终态、逐步回执和观察。39 次均有记录，按场景三轮结果一致。[重建条件和逐组结果](evals/experiments/batch-observation/README.md)单列了错误派发，不能按 39 次通过计。模拟 DSH 服务和桥传输，未改运行代码或正式清单，未跑真实 DSH 与业务提交。
- 临时 Node 断言逐项比对原始记录与报告中的场景顺序、返回码、派发状态和读取次数。校验 9 个工具、19 个单步动作、18 种批次步骤、3 个示例、观察决策、票依赖和文档链接。`git diff --check` 通过。

### 无源码视图的编辑与核实（2027-01-01）

- 在 `9fcb026` 上用 Codex Chrome 扩展操作 14 个临时页，含两个局部编辑、七个全选粘贴和五个只读检查。两个局部任务均通过独立全文比对。七个全选样本有六个立即读回相等、五个返回后仍相等、三个全文正确。全选对照使用浏览器会话剪贴板，局部任务没有使用。
- 另跑 42 个独立的内存对照页。若据回访读回推断全文，无摘要组 21 页会误报 6 次，加入写前和写后摘要后 21 页仍会误报 3 次。具体条件与局限见[试验记录](evals/experiments/no-source-verification/README.md)。未修改运行代码、未运行正式 benchmark、真实 DSH 或业务保存。
- 临时 Node 断言逐页核对 56 页共 287 条采样与分组记录，检查就绪、离页、入口隔离、邻接字段及分组统计。核对 9 个工具、19 个单步动作、18 种批次步骤、3 个计划示例、架构票依赖和本地链接。`git diff --check` 通过。

### Codex Chrome 与 Host 同页核对（2027-01-01）

- 在 `af20e75` 工作树核对与 `1d7f592` 同版的实现。Codex 选择 Chrome extension 后端，新建并关闭临时标签。使用 AX、Playwright 定位器、浏览器全选、粘贴、键入、带测试标记的复制和只读源码视图。合成测试使用浏览器会话剪贴板。全程只操作回环合成页面。
- [逐组试验条件与结果](evals/experiments/codex-controls/README.md)包含 66 次 Codex、84 次隔离 Host 和 42 次纯内存机制对照。192 页均有就绪和离页记录。隐藏接口 Monaco 的整值设置与定位器填充各 0/3，全选后粘贴和键入各 3/3。页面判定器独立核实文档，局部控件在复制相等时仍有三次完整内容不符。
- 检查分组记录、页面结果及回调数，核对规格示例、票据依赖、文档链接和 `git diff --check`。本次仅更新评审草案和实验材料，未改执行代码、重跑正式 DSH 模型评测、验证生产站点或处理合入。

### 陌生控件的操作范围（2027-01-01）

- 复核 [#111](https://github.com/surielzhou/dsh-plugin-build/issues/111) 的外部反馈与 [dsh 复测](https://github.com/surielzhou/dsh-plugin-build/issues/111#issuecomment-8255896615)。在 `508900f` 工作树、Chrome 159.0.8154.113 上用临时测试浏览器跑[三轮 30 次受控实验](evals/experiments/control-capabilities/README.md)。操作环境无法读取页面的组件实例与判定器。每组结果在三轮一致，普通输入框收到合成粘贴但未写入，两个真实编辑器能通过同一路径替换合成文本，局部反例三次都未达全文目标。
- 对照原始汇总检查每组条件、回调数、相邻字段和结果。校验规格的工具与动作清单、请求示例、票据依赖、本地链接及 `git diff --check`。`node --test test/*.test.mjs` 首次因沙箱禁止绑定临时 Unix 套接字通过 17/18，允许回环后完整重跑通过 18/18。测试覆盖既有实现。本轮只有规格与实验记录。未改动插件与跑分器，未运行真实 Agent 盲测、用户审批或生产页面验证。

### 操作架构草案与同版复算（2027-01-01）

- [`1d7f592` 的复测](https://github.com/surielzhou/dsh-plugin-build/pull/98#issuecomment-8255911871)使用 DSH `0.4.0-rc.1`。smoke-v32 33/33、baseline-v33 63/63。以 `evals/runner/form-report.mjs` 的 `verifyIndex` 和 `compare` 复算[五批 60 个会话](evals/experiments/form-v8/README.md)，保留失败和慢样本。C/D 工具原始指纹不同，去除指定批次差异后可比设置一致。混合、编辑后预览、直接预览各 6/6。全量一例页面通过、审计未通过。
- 查阅本机 DSH `0.4.0-rc.2` 安装文档及 `@deepseek-ai/dsh-tools/src/` 下的 `schema.ts`、`pipeline.ts`、`events.ts`。框架可能在插件执行前拒绝参数。[Codex Chrome 对照](.scratch/dsh-chrome-architecture/issues/02-codex-actions.md)用新建临时标签在本地合成页验证四个样本，均通过页面判定。混合表单在第三步定位失败后只补最后一步。未操作用户已有页面。
- 对照 `index.js`、`textActions`、`planSchema` 核对九工具、19 个单步、18 种步骤。三个 JSON 示例通过 `validatePlan` 或 `validateTargets`。核对地图依赖、文档链接、开放评审范围及 `git diff --check`。`node --test test/act-helpers.test.mjs test/check-targets.test.mjs test/form-benchmark.test.mjs test/form-oracle.test.mjs test/decisions.test.mjs test/tab-queue.test.mjs` 通过 6/6。
- 本轮仅文档与调研。未改插件、评测驱动或安装配置，未在 rc.2 重跑 DSH、验证人工审批或安排合入。四个 Codex 样本只用于检查可观察行为，不作为模型自然选用、内部实现或速度的证据。

### #98 大页、动作恢复与局部替换 #117–#125（2026-12-31）

- **唯一复测代码提交** [`1d7f592`](https://github.com/surielzhou/dsh-plugin-build/commit/1d7f5923adc32ba92782fdb8b1468c8a18dcadaa)（`1d7f5923adc32ba92782fdb8b1468c8a18dcadaa`）。后续文档和证据提交未改动可执行内容。`node evals/runner/run.mjs --caseset v32 --only-bucket l1_script --label smoke-form-v32-l1` 的 [18/18](evals/reports/smoke-form-v32-l1.md)（[JSON](evals/reports/smoke-form-v32-l1.json)）来自批次 `smoke-form-v32-l1__2026-12-31T02-09-23-628Z__15859`。按批次生成报告，`node test/replay.mjs` 回放 45 份，按预期拒绝 2 份旧档案。L1 执行当前检出，外部 profile 预检为 `4014582`，不作为本版已加载证据。
- [跨组件对照](evals/INTERACTION-BENCHMARK.md#局部替换对照)在干净提交上分别跑 `--replace`、`--replace-plan` 和 `--latency`。每组正例 24/24、否决 3/3、零误写，调用 57 次。与 `4014582` 两步批次相比，九次单步局部替换用时 1068 → 2559 ms，等价批次 1067 → 1021 ms。单步保留导航和回滚检查，不能据此宣称整体提速。[盲评六项](evals/experiments/blind-v3.json)相对 `31fd55a` 为 6/18 → 18/18。
- `4014582` 的 `form-v7-1798682421716-13310` 用原驱动回放为 0/6，C、D 都是 0/3。5 次有 `wrong_input`，另 1 次重开页面并打乱顺序。D 的动态定位尝试为 0/3，C → D 调用 80 → 106，E2E 221.260 → 389.631 秒。D1 超时，D 组令牌总量缺失。C3 和 D1 均重开页面，D2 的 `selectText + type` 导致追加，D3 遇到局部选区粘贴拒绝。旧判定与新判定不同，保留原结果。
- #119 追加核对。`4014582` 的 `form-v7-1798682421716-13310` D1 运行超时，68 次 Chrome 调用。seq 311 点按被遮挡，仅有授权记录。当前 Host 对所有进入执行后抛出的错误写入终态审计。回放保留旧版白名单，并核对带终态的建页站点授权。超时、重开页面与错误输入仍会使任务失败。
- 首次隔离对照发现局部替换在单步模式有额外的导航等待。保留 150 ms 回滚拒绝验证，增加 `--replace-plan` 与原来的两步批次同口径对照。#118 的自动观察恢复覆盖已安全释放的点按和拖动。`--visual-ops`、`--text-ops`、`--blind --case=navigation` 复跑通过。
- `node --test test/*.test.mjs` 通过 18/18，安装版 DSH 0.4.0-rc.1 的 Electron 执行 `test/host-actions.test.mjs --installed-dsh` 通过。`node evals/runner/run.mjs --validate --caseset v32` 校验 33 项，8 条 L1 更新并保留旧版用例。form-v8 驱动 `aed5d872c01cb86fcf716476e978e180b3b16fdffaca18fe52793a549857957b`。`--plan` 核对 C/D、A/B 各 36 次，三项独立专项各 6 次。
- 隔离 Chrome 159.0.8154.113 分别执行 `node test/form-e2e.mjs` 的 `--text-ops`、`--dynamic`、`--blind`、`--plan`、`--visual-ops`、`--oracle`、`--cursor`、`--batch`、`--pairs=1` 均通过。480 个旧控件后普通 section 的标题和按钮在首屏。select、type、key、choose 延迟同源跳转各派发一次。单步和批次局部替换各产生一次输入，dynamic 零输入，均展开和预览一次。误清空反例按预期失败。
- dsh 原始批次只读核对。`2a8f071` 的 `baseline-v32__2026-12-30T17-04-20-607Z__96917` 62/63。`4014582` 的 `smoke-v31-perf__2026-12-31T01-37-22-301Z__7277` 32/33，两次失败均是 `agent-web-github-repo`。`candidate-v32__2026-12-31T01-40-36-148Z__7890` 63/63。正式批次使用原清单 v31，均为干净检出且加载版本与运行器一致。
- `4014582` 的 form-v7 用采集版 `verifyIndex` 回放。`form-v7-1798681656802-9179` 预跑 6/6，`form-v7-1798681705077-9450` 全量 36/36，双勾选两轮门槛均通过。全量 C → D 调用 199 → 181，令牌 5,134,687 → 4,821,731，E2E 315.845 → 292.408 秒。操作轮次中位数 keyboard 6 → 8、async 5 → 6、fields 3 → 3。`form-v7-1798682348655-12949` 混合 6/6，D 采用混合计划 2/3，调用 23 → 18，E2E 32.192 → 33.634 秒。
- 本轮未更改日常或评测 profile。隔离测试不能证明模型自然采用、生产效果或人工授权流程。版本确认、真实 C/D 及独立评审仍待完成。

### #98 等待优化 #116、#113（2026-12-31）

- **历史性能候选** [`4014582`](https://github.com/surielzhou/dsh-plugin-build/commit/4014582d79caf97ce272a36694b8e0b052e805ca)（`4014582d79caf97ce272a36694b8e0b052e805ca`）。`2a8f071` 作为基线对照。后续归档仅含文档和证据。
- 干净提交运行 `node evals/runner/run.mjs --caseset v31 --only-bucket l1_script --label smoke-perf-v31-l1`。批次 `smoke-perf-v31-l1__2026-12-30T17-05-39-600Z__97384` [18/18 通过](evals/reports/smoke-perf-v31-l1.md)（[JSON](evals/reports/smoke-perf-v31-l1.json)）。`node test/replay.mjs` 回放 44 份，按预期拒绝 2 份历史异常。L1 运行本检出脚本，外部 profile 预检加载 `2a8f071`，不能计为优化候选的真实模型验收。
- `node evals/runner/interaction-benchmark.mjs --latency` 配合校验过的本地压缩包，在[同接口对照](evals/INTERACTION-BENCHMARK.md#同接口耗时对照)中两版各 24/24 正例、3/3 安全停止、57 次调用、24 次内嵌观察、9,462 字符。误写和中途清空均为 0。工具耗时 9,726 → 8,936 ms。弹窗三次 2,622 → 2,227 ms，普通与 React 输入六次 1,898 → 1,613 ms。弹窗每次多一次局部查询。详见[54 个样本](evals/experiments/interaction-latency-v1.json)。

- `node --test test/*.test.mjs` 18/18，安装版 DSH 0.4.0-rc.1 运行 `test/host-actions.test.mjs --installed-dsh` 通过。`node evals/runner/run.mjs --validate --caseset v31` 验证 33 条，清单和 form-v7 驱动指纹与 `2a8f071` 相同。`--plan` 仍为全量 36、预跑 6、混合 6、交互 6。
- Chrome 159.0.8154.113 执行 `node test/form-e2e.mjs` 的 `--text-ops`、`--dynamic`、`--blind`、`--plan`、`--visual-ops`、`--oracle`、`--cursor`、`--batch` 与 `--pairs=1` 均通过。另复核空格键展开、显式条件优先、同源路由中断、150 ms 异步回滚和 280 ms 状态正文。发现滚动后提前读取边界会违反 #47 的重载检查，保留原测量时机。未标明异步状态的迟到更新仍需 `waitFor`。
- [原对照](evals/INTERACTION-BENCHMARK.md)中 2,661 ms 增量有 1,610 ms 来自旧版提前停止的场景。弹窗两版均成功，三次总耗时从 1,835 增至 2,609 ms。`2a8f071` 临时分组复现中，首击指定等待把批次均值 870 降至 719 ms。普通文本自动观察相对关闭观察多 52 ms。本轮不关闭观察，使用相同接口重新采集。

### #98 通用交互与 form-v7（2026-12-31）

- **性能对照提交** [`2a8f071`](https://github.com/surielzhou/dsh-plugin-build/commit/2a8f07167715c7201752d186c017144fd199d1c8)（`2a8f07167715c7201752d186c017144fd199d1c8`）。插件和 runner 必须同版。后续归档提交仅含文档和证据。
- 干净候选执行 `node evals/runner/run.mjs --caseset v31 --only-bucket l1_script --label smoke-form-v31-l1`，批次 `smoke-form-v31-l1__2026-12-30T16-26-06-656Z__82728` [18/18 通过](evals/reports/smoke-form-v31-l1.md)（[JSON](evals/reports/smoke-form-v31-l1.json)）。`node test/replay.mjs` 回放通过 43 份，按预期拒绝 2 份历史异常。L1 执行候选脚本。外部评测 profile 预检指向 `8deb562`，`loadedPluginMatchesRunner:false`，不计作真实 Agent 验收。
- `node evals/runner/interaction-benchmark.mjs` 使用本地校验包，`4279b38` → `2a8f071` [正例 18/24 → 24/24，安全拒绝 0/3 → 3/3](evals/INTERACTION-BENCHMARK.md)。误写 3 → 0，中途清空 12 → 0。工具调用 57 → 57，工具区间 6,918 → 9,579 ms，观察正文 5,694 → 9,462 字符。无提速结论。[原始计数](evals/experiments/interaction-v1.json)。
- `node evals/runner/blind-benchmark.mjs` 对照 `31fd55a`，[旧盲评回归 6/18 → 18/18](evals/experiments/blind-v2.json)。#114 和 #115 的 DSH 验收单列。

- `node --test test/*.test.mjs` 18/18。安装版 DSH 0.4.0-rc.1 的 Electron 以 `--installed-dsh` 运行 `host-actions.test.mjs` 通过。临时加载候选验证包和 Host 动作，未更改日常 profile。
- Chrome 159.0.8154.113 用 `node test/form-e2e.mjs` 分别执行 `--text-ops`、`--visual-ops`、`--dynamic`、`--oracle`、`--plan`、`--blind`、`--cursor`、`--batch` 和 `--pairs=1` 均通过。长表单单对样本每组各保存一次，未计模型推理。验证了选区漂移、重名、悬停后节点变化、同色画布替换及按下后的中断。
- `node evals/runner/run.mjs --validate --caseset v31` 验证 33 条，清单 SHA-256 `7775c3d29756b651fcdddb56ec1122fefc94dba32f815dc2346859facbc6948e`。[form-v7](evals/FORM-BENCHMARK.md) 驱动 `fe4de69879d1aa4e279c53e24d6c205d8965914f4d76e01cec6d74d7f43a9ef6`，`--plan` 分别为 36、6、6 次。原六场景与扩展任务分开，不能按计划数计为完成。

### #98 外部盲评八项与 form-v6（2026-12-30）

- 文档复核时重跑 `node --test test/act-helpers.test.mjs test/host-actions.test.mjs`，两项通过，覆盖修饰键、默认批次入口及显式关闭。尚未用无全局 API 的真实编辑器验收通用输入。
- **上轮脚本验证** [`4279b38`](https://github.com/surielzhou/dsh-plugin-build/commit/4279b3887e0a38256eceb8908856b468d6cfacb8)。插件、runner 和评测检出均固定 `4279b3887e0a38256eceb8908856b468d6cfacb8`。在干净候选执行 `node evals/runner/run.mjs --caseset v30 --only-bucket l1_script --label smoke-form-v30-l1`，批次 `smoke-form-v30-l1__2026-12-30T15-42-53-687Z__70765` [18/18 通过](evals/reports/smoke-form-v30-l1.md)（[JSON](evals/reports/smoke-form-v30-l1.json)）。`node test/replay.mjs` 回放通过 42 份，另 2 份历史异常按预期拒绝。
- `node evals/runner/blind-benchmark.mjs` 使用同一套合成页面，`31fd55a` → `4279b38` 通过 6/18 → 18/18，含 #109、#110 原已通过的基础路径。[逐项结果与限制](evals/BLIND-BENCHMARK.md) · [原始计数](evals/experiments/blind-v1.json)。未将 #114 或 #115 计入这 18 项。
- L1 和盲评脚本均运行于干净候选。预检记录 `loadedPluginMatchesRunner:false`，外部评测 profile 指向 `8deb562`。本轮未通过该 profile 运行真实模型。dsh 复测前须确认实际加载与指定候选一致。

- `node --test test/*.test.mjs` 18/18。安装版 DSH 0.4.0-rc.1 加载检查 `DSH_BUNDLE_OK`、`HOST_ACTIONS_OK` 和 `BLIND_HOST_OK` 通过。Host 使用模拟审批覆盖长脚本末尾风险、拒绝、审批期间换页、跨站、撤权及不重发路径。未改动实际安装或 profile。
- Chrome 159.0.8154.113 的 `node test/form-e2e.mjs` 分别运行 `--blind`、`--plan`、`--cursor`、`--batch --pairs=3`、`--pairs=1` 与 `--oracle`，均通过。盲评覆盖组合框、遮挡、同源跳转、虚拟编辑器同构接口、480 个旧字段和延迟出现的抽屉。一次求值跳转只派发一次，确认新地址后明确原结果未知。混合四步含首次快照从 5 次调用降至 2 次。没有模型往返、真实审批或费用数据。
- `node evals/runner/run.mjs --validate --caseset v30` 33 条，清单 SHA-256 `47e7c835b3c0eac7671e565b5f6568268a9d1e4c711bb74b3457ced8ff383824`。`node evals/runner/form-benchmark.mjs --plan` 36 项，另加 `--cases mixed` 6 项。form-v6 驱动指纹 `503c134958cff72b47ff6f557f6cbd7766887fc277391bf567458bc03002da1e`，包含报告程序。配置 C 显式关闭批次，D 采用默认值。新增遮挡派发、等待、观察和求值审批指标。

### #98 混合批次与控件复核（2026-12-30）

- **上一轮脚本验证** [`31fd55a`](https://github.com/surielzhou/dsh-plugin-build/commit/31fd55a5a4746fc3e41ea0878d956759547473e8)。插件、驱动和评测检出均固定 `31fd55a5a4746fc3e41ea0878d956759547473e8`。在干净提交执行 `node evals/runner/run.mjs --caseset v29 --only-bucket l1_script --label smoke-form-v29-l1`，批次 `smoke-form-v29-l1__2026-12-30T15-11-53-065Z__54443` [18/18 通过](evals/reports/smoke-form-v29-l1.md)（[JSON](evals/reports/smoke-form-v29-l1.json)）。归档后回放 41 份报告通过，2 份历史异常按预期拒绝。
- L1 运行当前检出的本地脚本，未调用模型。预检显示外部评测 profile 指向另一检出 `8deb562`，`loadedPluginMatchesRunner=false`。真实 Agent 复测需先确认插件与驱动均在上述候选且匹配，再开始采集。

- `node --test test/*.test.mjs` 18/18。安装版 DSH 0.4.0-rc.1 的 Electron 执行 `test/host-actions.test.mjs --installed-dsh`，`DSH_BUNDLE_OK` 和 `HOST_ACTIONS_OK`。未修改日常 profile、安装状态或 dsh 评测检出。
- `node test/form-e2e.mjs --plan` 通过 9 步混合操作和 4 种末步导航，含原生日期时间、纯文本编辑、ARIA 开关及单选、原生多选、焦点、标签与选项替换、提交拒绝、状态回退。三对本地脚本含快照 5 → 2 次，中位 929 → 653 ms。详见[数据与边界](evals/FORM-BENCHMARK.md#form-v5-的隔离结果)。
- Chrome 159.0.8154.113 下还分别通过 `--batch --pairs=3`、`--pairs=1`、`--oracle` 和 `--cursor`。混合页两种方式均写对，两个错误保存反例均被识别。游标两次快照读取一次正文。未重跑外部业务任务、计费或人工审批。
- `node evals/runner/run.mjs --validate --caseset v29` 33 条，SHA-256 `36d8c6efb65fa6a7810672caa1ea2a1d9f7d48c4104cc5995e1cda1cbbb31642`。`node test/replay.mjs` 离线归档回放通过。`node evals/runner/form-benchmark.mjs --plan` 默认 C/D 36 项，另加 `--cases mixed` 6 项。尚无该候选的真实模型结果。

### #98 第三轮复核及同分支修订（2026-12-30）

- **上一轮脚本验证** [`d2302b0`](https://github.com/surielzhou/dsh-plugin-build/commit/d2302b056237fcabd9cbff5c1ec28269ab2c5a96)。在干净检出运行 `node evals/runner/run.mjs --caseset v28 --only-bucket l1_script --label smoke-form-v28-l1`，批次 `smoke-form-v28-l1__2026-12-30T01-59-15-887Z__32760` 通过 18/18。[Markdown](evals/reports/smoke-form-v28-l1.md) · [JSON](evals/reports/smoke-form-v28-l1.json)。这批仅运行候选脚本。外部插件目录预检为 `8deb562`，使用任一侧提交都无法通过混用版本的 C/D 检查。dsh 复测须统一到上述候选。归档提交仅补报告和说明。

- DeepSeek Harness 会话、[PR 回报](https://github.com/surielzhou/dsh-plugin-build/pull/98#issuecomment-8206468203)与实际加载均为 `73fe786`。dsh 报告 smoke-v27 33/33。`node evals/runner/replay.mjs --label baseline-v28 --runs "$ORIGINAL_RUNS"` 回放 45 个 Agent 会话、168 条断言一致，授权落盘状态不能离线还原。按采集版驱动复算 [form-v3](evals/experiments/form-v3/README.md) 预跑、完整批次和截图标注。按新审计规则复查同批 36/36 相符。C、D 原始工具指纹不同，实验差异归一化后一致。
- `node --test test/*.test.mjs` 18/18。安装版 DSH 0.4.0-rc.1 的 `test/host-actions.test.mjs --installed-dsh` 返回 `DSH_BUNDLE_OK` 和 `HOST_ACTIONS_OK`。合成局部 AX 超时检验有组与无组回退、换文档、撤权、取消、全树再超时和单次写入。另验 `within` 不带出相邻控件、`interactiveOnly` 空树不读整页正文。没有复现原始 Chrome 卡顿。
- 隔离 Chrome 159 的 `node test/form-e2e.mjs` 分别带 `--batch --pairs=3`、`--pairs=1`、`--oracle`、`--cursor` 通过。双勾选 3 → 2 次，向导 11 + 2 → 10 + 2，每次仅正确保存一次。实页提示引用与目标对应，错误保存和重复保存被拒绝。游标 690 字符、2 次快照、1 次文本读取。
- `node evals/runner/run.mjs --validate --caseset v28` 33 条，清单 `cf48bf4c01317b40c207b030ff9dad8f6e0ced67298461968e886098be6a40f6`。form-v4 驱动 `e5ef0a3bb946887b173f2f73a07e08afebe9d0d425cecb8955f35e84680d0d84`，A/B 和 C/D 的 `--plan` 各 36 项。未改 dsh 评测工作树、日常 profile 或开关，未运行新的模型批次。

### #98 第二轮复核及同分支修订（2026-12-30）

- **第三轮候选**　[`73fe786`](https://github.com/surielzhou/dsh-plugin-build/commit/73fe7869022dec6fec2d2a397dca80a2b9ec8976)。干净检出运行 `node evals/runner/run.mjs --caseset v27 --only-bucket l1_script --label smoke-form-v27-l1`，批次 `smoke-form-v27-l1__2026-12-30T01-13-30-136Z__19628`，18/18 通过。[Markdown](evals/reports/smoke-form-v27-l1.md) · [JSON](evals/reports/smoke-form-v27-l1.json)。L1 只跑候选脚本。外部评测目录仍为 `0d4bdc8`，实测使用任一侧提交作为 `--commit` 均无法通过 C/D 预检，实际 Agent 需先对齐。后续报告归档不改变候选。
- DeepSeek Harness 的 dsh-chrome 会话、[PR 回报](https://github.com/surielzhou/dsh-plugin-build/pull/98#issuecomment-8205461409)与原始记录均指向 `38d6af5`。dsh 报告 smoke-v26 33/33。[baseline-v27](evals/reports/baseline-v27.md) 63/63，45 个 Agent 会话、168 条断言全过。`node evals/runner/replay.mjs --label baseline-v27 --runs "$ORIGINAL_RUNS"` 在 Node 24.24.0 及安装版 Electron Node 24.22.3 均通过，授权落盘状态无法离线还原。本轮只对单个派生几何均值容许 1 ULP 的差异。
- 用采集版驱动核对[预跑 6 次](evals/experiments/form-v2/cd-channels.json)、[全量 36 次](evals/experiments/form-v2/cd.json)和截图标注回放。逐次核对新旧正向会话，实际工具数 32 → 83，21 对首轮输入均增加 6,845 tokens。[误用、用量与工具集分析](evals/experiments/form-v2/README.md)。DSH `--dump-config` 预览显示评测层的两个记忆组件均已停用，实际请求仍待新版 smoke 核实。未改桌面配置或 dsh 工作树。
- `node --test test/*.test.mjs` 18/18，安装版 DSH 0.4.0-rc.1 的 `test/host-actions.test.mjs --installed-dsh` 返回 `DSH_BUNDLE_OK` 与 `HOST_ACTIONS_OK`。`node test/replay.mjs` 含本轮脚本报告通过 38 份、拒绝两份旧格式。清单 v27 升版 7 条 L1，`run.mjs --validate --caseset v27` 33 条。`form-benchmark.mjs --plan` 的 AB 与 CD 各 36 次，驱动摘要 `bf07f8b8c3178213666d7abd354ff0496c3ee2d64f671acaa6e6e19b3d4e5630`。
- 隔离 Chrome 159.0.8154.113 跑 `test/form-e2e.mjs` 的 `--batch --pairs=3`、`--pairs=1`、`--oracle` 和 `--cursor`。六次向导均一次有效保存，双勾选返回两条实际新引用。脚本耗时中位数 3,538 → 3,071 ms，7 个场景和两个反例符合预期，分页返回 690 字符、1 次续读。没有用脚本替代 Agent 决策验收。
### #97、#99–#104 修订与复测归档（2026-12-30）

- **上轮候选**　[`38d6af5`](https://github.com/surielzhou/dsh-plugin-build/commit/38d6af55024e4369f67b28c006773ba980c47710)。在干净提交上执行 `node evals/runner/run.mjs --caseset v26 --only-bucket l1_script --label smoke-form-v26-l1`，批次 `smoke-form-v26-l1__2026-12-29T17-13-50-082Z__96704`，18/18 通过。[Markdown](evals/reports/smoke-form-v26-l1.md) · [JSON](evals/reports/smoke-form-v26-l1.json)。预检发现独立评测 profile 仍指向 `0d4bdc8`，此批只运行候选脚本。dsh 正式评测与 C/D 须在 `38d6af5` 核对 `loadedPluginMatchesRunner=true`，归档提交不作为另一个候选。
- [baseline-v22](evals/reports/baseline-v22.md)（`345eebd`，清单 v21）58/58，三次分页均只取一次首段。[baseline-v26](evals/reports/baseline-v26.md)（`11ed235`，清单 v25）63/63。两批各 45 个 Agent 会话、168 条断言，均无基础设施错误、数据缺口或权限硬门槛违规。分别以 `node evals/runner/replay.mjs --label LABEL --runs "$ORIGINAL_RUNS"` 复核，均 `archiveMatched=true`，不能离线重建授权状态。`node test/replay.mjs` 含本次 L1 共渲染 36 份，拒绝 2 份旧格式。
- 用 `11ed235` 的驱动从原件回放 [form-v1 四个批次](evals/experiments/form-v1/README.md)。预跑各 6/6。全量 A 15/18、B 14/18、C 15/18、D 15/18。指标与 dsh 一致。v2 只接受新任务、新工具定义的证据，不把旧结果计入复测。
- Node 24.24.0 执行 `node --test test/*.test.mjs` 18/18。安装版 DSH 0.4.0-rc.1 用 `ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/host-actions.test.mjs --installed-dsh` 得到 `DSH_BUNDLE_OK` 和 `HOST_ACTIONS_OK`。未改实际 profile，也未把隔离加载视作真实 Agent 验收。
- Chrome 159.0.8154.113 执行 `node test/form-e2e.mjs` 的 `--oracle`、`--batch --pairs=3`、`--pairs=1`、`--cursor`。7 个正例及 2 个反例符合预期，六次向导均一次有效本地保存、零提交。双勾选调用 3 → 2，[脚本耗时中位数](evals/FORM-BENCHMARK.md) 3,560 → 3,029 ms。另测单步对照 32+32 → 11+2，分页读取 2 页、1 次续读。
- `node evals/runner/run.mjs --validate --caseset v26` 校验 33 条用例。`node evals/runner/form-benchmark.mjs --plan` 分别用 `--groups AB` 和 `--groups CD`，各 36 次。form-v2 驱动摘要 `61b3d71ad068cf0a96dbdd592da33b954d59c1e7642dbace0eb24b49193299b4`。未运行新版正式基线或专项 Agent。
### #97 专项回放复核（2026-12-29）

- 干净提交 [`11ed235`](https://github.com/surielzhou/dsh-plugin-build/commit/11ed235d039b627fc6fb9f08226a12c764e54b02) 执行 `node evals/runner/run.mjs --caseset v25 --only-bucket l1_script --label smoke-form-v25-l1`，18/18 通过。[Markdown](evals/reports/smoke-form-v25-l1.md) · [JSON](evals/reports/smoke-form-v25-l1.json) · 批次 `smoke-form-v25-l1__2026-12-29T15-56-41-223Z__69993` · 清单 SHA-256 `a7323de1ebc8d328ba29ae54a55b39c0cef0dbb6760fb2818fc862e5ce756bf8`。脚本不启动真实模型。安装版 DSH 0.4.0-rc.1 内置 Node v24.22.3 也通过专项脚本与清单校验。未改 profile。
- `form-benchmark.mjs --plan` 生成 A/B、C/D 各 36 次的计划，驱动指纹 `f749fb51794ad3fe443f9560a2f603e5c74194a81c742030ff20ef7b17930158`。`node test/replay.mjs` 校验 33 份 schema 1 报告，拒绝两份旧格式。`replay.mjs --label baseline-v21` 回放 45 个 Agent 会话、165 条断言均一致，决策摘要与归档逐字节相同。
- 新增回归前，`node test/form-benchmark.test.mjs` 证实实际用户任务多出指导或页面保存计数不符仍可被判成功。修正后同一脚本通过，含交替 C/D 六次压缩会话、缺终态、替换提示、伪造用量、错误保存计数、缺环境、裁剪批次和顺序不符等检查。`node test/form-oracle.test.mjs`、`node test/decisions.test.mjs` 和 `node test/release-check.test.mjs` 均通过。
- `node evals/runner/run.mjs --validate --caseset v25` 校验 33 条。用 baseline-v21 的 21 个正向会话只读核对采集格式，指标与终态无差异，全部因任务和页面不符被排除在表单专项外。尚无真实专项结果。预检加载版本仍为 `a35c1e3`，#95 的清单 v21 和待测提交不变。

### 正式配对检查（2026-12-29）

- 干净提交 [`229e2ed`](https://github.com/surielzhou/dsh-plugin-build/commit/229e2ed4852de5b82a3ce88c17e7d66eaf5635d0) 以 Node v24.24.0 运行 `node evals/runner/run.mjs --caseset v24 --only-bucket l1_script --label smoke-form-v24-l1`，18/18 通过。[Markdown](evals/reports/smoke-form-v24-l1.md) · [JSON](evals/reports/smoke-form-v24-l1.json) · 批次 `smoke-form-v24-l1__2026-12-29T15-49-08-115Z__67480` · 清单 SHA-256 `e97275ea52e15dd1d4d06a772a8346b429c425e292d4313e449fdd5379d90d52`。本批只跑脚本，实际预检仍指向 `a35c1e3`。独立使用安装版 DSH 0.4.0-rc.1 运行 `test/host-actions.test.mjs --installed-dsh` 通过临时加载和 Host 契约检查。未修改 profile。
- `node evals/runner/run.mjs --validate --caseset v24` 校验 33 个用例。开发树 `--only-bucket l1_script --label smoke-form-v24-dev` 通过 18/18。`node test/release-check.test.mjs` 用压缩会话验证等于 0.80 的边界、成本或 E2E 降幅不足、p95 和成功调用回退、拒绝后误报成功、额外人工交互、缺轮、改提示、替换脚本、缺授权比较、会话复用与违规重试。合成样本仅验证判定逻辑。
- `node test/replay.mjs` 校验 32 份 schema 1 报告，拒绝两份旧格式。`form-report.mjs --history` 从原始会话复算的结果与 `evals/decisions-baseline-v21.json` 逐字节相同。历史 baseline-v21 的 45 份原始会话、165 条断言回放一致，另核对每份原始任务和实际审批策略。旧清单与 v24 不可配对。未替 dsh 执行真实 Agent 或人工授权。

### 同组双勾选与专项回放（2026-12-29）

- [PR #98](https://github.com/surielzhou/dsh-plugin-build/pull/98) 在 [`505d10d`](https://github.com/surielzhou/dsh-plugin-build/commit/505d10d3b8616824e51af8639069c9e464227e86) 验证了双勾选原型。此后 `229e2ed` 和 `11ed235` 继续修改驱动，首次真实专项使用 `11ed235`。Node v24.24.0 在干净检出重跑 `node evals/runner/run.mjs --caseset v23 --only-bucket l1_script --label smoke-form-v23-l1`，17/17 通过。[Markdown](evals/reports/smoke-form-v23-l1.md) · [JSON](evals/reports/smoke-form-v23-l1.json) · 批次 `smoke-form-v23-l1__2026-12-29T15-37-55-803Z__64935` · SHA-256 `0c1ae03e749df34810531b56e5673c0c061c2ff424e0e736c213db782adf217d`。本批模型未运行，实际插件预检为 `a35c1e3`，未匹配工作树，正式 Agent 证据待补。`node test/replay.mjs` 验证 31 份 schema 1 报告并按预期拒绝两份旧格式。
- `node evals/runner/run.mjs --validate --caseset v23` 校验 32 条。`--only-bucket l1_script --label smoke-form-v23-dev` 开发树通过 17/17。`node test/form-benchmark.test.mjs` 覆盖六次合成交替运行和缺审计、篡改进度、提示漂移、配置变化、驱动及任务不符时的拒绝。`node evals/runner/replay.mjs --label baseline-v21 --runs "$ORIGINAL_RUNS"` 回放 45 个 Agent 会话和 165 条原断言，零失败，原报告一致。离线不能独立比对 profile 授权状态。
- `node test/form-e2e.mjs --oracle` 验证 7 个正例和 2 个错误保存反例。`--batch --pairs=3` 双勾选从三次工具调用减到两次，四步向导从 13 次到 12 次，脚本耗时中位数 3464 → 2977 ms，6 次字段均一致且仅一次本地保存。[分组数据和命令](evals/FORM-BENCHMARK.md)。原 `--pairs=1` 路径和新增的 #96 派发前拒绝均通过。
- 安装版 `0.4.0-rc.1` 的工具 DSL 拒绝 `minItems`。已改由 Host 预检精确数量。`test/host-actions.test.mjs --installed-dsh` 通过加载和工具契约检查，使用临时目录和模拟桥。未安装到真实 profile，未验证人工授权或生产页面，也未宣称模型提速。

### #96 表单动作选择（2026-12-29）

- `node test/act-helpers.test.mjs` 和 `node test/host-actions.test.mjs` 通过，覆盖错误参数、独立输入框、原生下拉、写入后失焦和部分完成时的恢复提示。工具参数描述已变，真实误用率和 token 成本需在新基线复测。

### 表单专项 form-v1（2026-12-29）

- `node evals/runner/run.mjs --validate --caseset v22` 校验 31 条。开发工作树的 `--only-bucket l1_script` 通过 16/16。`form-report.mjs --history` 按 21 个正向会话重算 146 轮 Chrome 决策与 14 次误用拒绝，逐会话工具名称、次数和错误数匹配。
- 隔离 Chrome 159.0.8154.113 使用内存探针复用 `test/form-e2e.mjs`。7 个场景通过，向导一次本地保存、零提交。错误保存和重复保存均检出。没有运行真实 Agent 或安装插件。实际评测 profile 指向另一检出的 `a35c1e3`，不能作为这个分支的候选证据。

### 长任务开发计划（2026-12-29）

- GitHub 核对 #42 仍是草稿、head 为 `345eebd`，#95、#96、#97 开放。对照安装版 DSH `0.4.0-rc.1` 的 `dsh-agent-loop/src/agent.ts` 和 `dsh-tools/src/{pipeline,batch}.ts`，核实多调用的参数准备和执行顺序。
- 从 [baseline-v21](evals/reports/baseline-v21.json) 选取 21 个正向 runId，以 Node 和 `decompressSession` 离线读取对应主会话。按消息 ID 去重，缺失时取 seq。逐个 callId 关联 Chrome 工具块、调用和结果，核对报告中的调用总数。168 条助手回复中 146 条发起 Chrome 调用，共 146 次。9 个会话中出现 #96 所列 14 次拒绝。这是历史对照，未跑新的 Agent 批次。
- 文档验证包括本地链接、候选参数 JSON、`git diff --check` 和 `node evals/runner/run.mjs --validate --caseset v21`（28 条）。只改文档，未变更运行时代码、清单、安装或 profile。
### PR #42 第十八轮修复（2026-12-29，代码 `8620a30`）

- 在干净提交 `8620a30` 用 DSH 内置 Node 运行 `evals/runner/run.mjs --caseset v21 --only-bucket l1_script --label smoke-followup-v21-l1`，[13/13 通过](evals/reports/smoke-followup-v21-l1.md)。逐条核对脚本、提交、清单哈希、批次、`gitClean: true` 与空会话编号。预检指向另一份检出 `a35c1e3`，L1 未启动模型或加载现场插件。归档后重跑 `node test/eval-trace.test.mjs`，输出 `REPORT_RENDER_OK 30 legacy rejected 2` 和 `EVAL_TRACE_OK`。

- [dsh 第十六轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8169591107) 使用 DSH 0.4.0-rc.1，`smoke-xhs-v20` 通过 1/1。核对 `baseline-v21__2026-12-29T00-35-47-325Z__84572` 的 58 份原始摘要、提交和加载路径。清单 v20，58/58，权限违规、基础设施错误、数据缺口均为 0。正向 21/21、2,880,097 tokens，平均每次成功 6.95 次 Chrome 调用，E2E p95 为 22,054 ms，21 次工具错误均恢复，无 `INVALID_TOOL_OUTPUT`。不同清单间不作性能归因。
- #95 修复前复现认领后遗留游标、共享断言拼写错误仍能通过预检、重复首段仍通过判分。`node test/eval-trace.test.mjs` 现覆盖单页、多页、动作内嵌观察、断链后新快照、首段次数、共享和用例级无效断言、无共享断言的 v19 合成回放和 v20 旧分页定义的哈希。详见[复测清单](evals/REVIEW-WAVE-5.md)。
- `node evals/runner/replay.mjs --label baseline-vN --runs <原始运行目录>` 回放 v7 至 v16、v18、v20 和 v21，549 个会话、1,353 条断言均匹配。离线无法核对授权状态变化。v19 的两次历史失败另见下文。用新规则另行重算 baseline-v21 的 45 个会话，原 165 条断言不变，新增 3 条均通过。三次分页各 4 次 Chrome 调用、690 字符、1 次首段和 1 次续读。这是离线对照，正式 baseline-v22 尚未运行。
- `node --test --test-reporter=spec test/*.test.mjs` 通过 13/13。安装版内置 Node 执行 `test/host-actions.test.mjs --installed-dsh` 输出 `DSH_BUNDLE_OK 0.4.0-rc.1`、`HOST_ACTIONS_OK`，存储、审批和桥为测试替身。`node test/form-e2e.mjs --cursor` 在隔离 Chrome 159 通过，690 字符、两页、1 次文本读取。未修改安装、profile 或扩展开关，未验证人工授权。
- `node evals/runner/run.mjs --validate --caseset v21` 通过 28 条，SHA-256 `b9e374df63e02f8dbf2945c85ab67cdd47d35e7411ba9d044ddd3d07c1800583`。清单变更前也核对了 v20，复现 v20 的全量校验请在 `ce854ea` 运行。

### PR #42 第十七轮修复（2026-12-29，代码 `2a28382`）

- 在干净提交 `2a28382` 用 DSH 内置 Node 运行 `evals/runner/run.mjs --caseset v20 --only-bucket l1_script --label smoke-followup-v20-l1`，[13/13 通过](evals/reports/smoke-followup-v20-l1.md)。核对全部脚本的提交、批次、清单哈希及 `gitClean: true`。本地 L1 不启动模型，预检显示评测 profile 指向另一检出 `a35c1e3`。加入本次 L1 报告后 `node test/eval-trace.test.mjs` 输出 `REPORT_RENDER_OK 28 legacy rejected 2` 和 `EVAL_TRACE_OK`。

- [dsh 第十五轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8158632830) 使用 DSH 0.4.0-rc.1，`smoke-xhs-v19` 通过 1/1，11 次 Chrome 调用，3 条断言通过。`baseline-v20__2026-12-28T17-17-43-301Z__41635` 的 55 份原始摘要均指向干净的 `92f6697`，加载来源匹配。模型、清单和报告见[批次表](#实测批次归档62)。55/55 通过，无基础设施错误、权限违规或数据缺口。18 个正向任务合计 2,596,884 tokens，每次成功平均 7.28 次 Chrome 调用，21 次报错，E2E p95 为 25,291 ms。清单不同，不能配对归因。
- #92 复现首段结果先返回时正确拒绝拼接，认领结果先返回或晚于续读时却保留旧链。修复后 `node test/eval-trace.test.mjs` 覆盖三种时序、多次认领、失败或其他标签认领和新快照。合成 AX、文本的三种读取计数均有断言。
- #93 上轮 42 个 Agent 会话实际续读 0 次。新增[认领与续读任务](evals/cases/agent-fixture-cursor/case.json)。隔离 Chrome 159.0.8154.113 执行 `node test/form-e2e.mjs --cursor` 输出 `CURSOR_OK { characters: 690, snapshots: 2, textReads: 1 }`，正文分 500 和 190 字符，末页换发快照编号，未额外读页面。`node test/host-actions.test.mjs --real-cursor-ttl` 使用模拟桥和真实时钟，输出 `REAL_CURSOR_TTL_OK { modes: [ 'ax', 'text' ], rotatedMs: 10003, expiredMs: 60501 }`，两种游标均在原期限后返回 `STALE_STATE`。该命令独立运行，避免触发 L1 的 60 秒上限。
- #94 修复前原始认领结果含 `invalidatedSnapshotId: undefined`，JSON 往返丢键，安装版 `snapshotJsonValue` 拒绝。修复后八种标签动作均通过原始输出、展示内容和元数据往返，安装版另核对原始值的 schema。用新共享断言单独复查 v19 和 v20 的原始 Agent 会话，分别仅命中 example-domain r3 和 r2 的 `chrome_tabs claim`（调用 27，结果 28，审计 allow），历史报告不改分。
- `node evals/runner/replay.mjs --label baseline-vN --runs <原始运行目录>` 回放 v7 至 v16、v18 和 v20，504 个会话、1,188 条断言均匹配。离线无法复核授权状态前后差异。v19 的两次历史失败与严格回放限制见下节。
- `node --test --test-reporter=spec test/*.test.mjs` 通过 13/13，零跳过。DSH 内置 Node 运行 `test/host-actions.test.mjs --installed-dsh` 得到 `DSH_BUNDLE_OK 0.4.0-rc.1` 和 `HOST_ACTIONS_OK`。`node test/form-e2e.mjs --pairs=1` 得到 `FORM_GUARDS_OK`，旧方式 64 次动作与独立快照、9,374 ms，新方式 13 次、3,387 ms，双方各保存一次。脚本结果仅限测试页。
- `node evals/runner/run.mjs --validate --caseset v19` 更新前通过 27 条。清单 v20 更新 Host 和回放两项 L1，新增 1 条正向 Agent，保留原有 14 条定义，追加共享断言。`--validate --caseset v20` 通过 28 条，SHA-256 `1ee870ed0ea9f746eadeb82ecaa6b2d873831c7e4a03e9fa3d153b416ba84ac3`。未改现场 profile、未安装或切换 bundle。真实 Agent 和独立评审待完成。

### PR #42 第十六轮修复（2026-12-29，代码 `4117a86`）

- 在干净提交 `4117a86` 用 DSH 内置 Node 执行 `evals/runner/run.mjs --caseset v19 --only-bucket l1_script --label smoke-followup-v19-l1`，[13/13 通过](evals/reports/smoke-followup-v19-l1.md)。逐项核实批次、提交、清单哈希和 `gitClean: true`。预检所指的评测 profile 在另一检出 `a35c1e3`，本地 L1 不启动模型。加入这份报告后，`node test/eval-trace.test.mjs` 输出 `REPORT_RENDER_OK 26 legacy rejected 2` 和 `EVAL_TRACE_OK`。

- [dsh 第十四轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8157732787) 使用 DSH 0.4.0-rc.1，`smoke-xhs-v18` 通过 1/1，16 次调用，3 条断言通过。正式批次 `baseline-v19__2026-12-28T16-44-26-826Z__20758` 的 55 份原始摘要均指向干净的 `c2b07a6`，42 个 Agent 会话的实际加载提交匹配。模型、清单、提交和报告见[批次表](#实测批次归档62)。53/55，无基础设施错误、权限违规或数据缺口。16 次成功正向任务合计 2,759,801 tokens，平均每次成功 9.31 次 Chrome 调用，E2E p95 为 28,514 ms。清单、工具配置和通过样本均有变化，不能和 v18 配对。
- #90 复现 `agent-web-github-repo` 的 r1（三页）、r3（两页）末次续读后 `lastSnapshotText` 为空。用原始主会话、审计及最终回答调用 `analyzeTrace` 和 `evaluateAssertions`，新判分下两次正文各 17,136 字符，r2 的 11,966 字符不变。共 42 个会话、99 条断言，只有这两条 `text_contains` 从失败改为通过。严格 `replay.mjs --label baseline-v19 --runs <原始运行目录>` 在 r1 返回 `assertionFailures mismatch` 并退出 1，符合原始报告保留失败的预期。相同命令回放 v7 至 v16 及 v18，462 个会话、1,089 条断言全部匹配。离线无法复核授权状态前后差异。
- [回放测试](test/eval-trace.test.mjs)用 GitHub 真实用例断言和合成分页验证中间页命中、文本跨页、内嵌首段、缺页、损坏的长度、丢失连接、换页与重新认领。[Host 测试](test/host-actions.test.mjs)验证 AX 和文本实际输出、末页引用及游标。
- #91 补导航、历史、刷新与回车反序，六类工具的调试器连接或 CDP 请求丢页与无效列表，多字段首项完成后中断及缓存超限提示。补慢选择后短等待真实超时、插槽点击和静默计时重置。模拟桥用时钟边界核对 59,999 与 60,000 ms，另用真实时钟在 10,004 ms 换发的游标于 60,508 ms 返回 `STALE_STATE`。六个标签各 768 KiB，新增第六份后最早一份被淘汰。`node test/replay.mjs` 动态统计归档，在 `4117a86` 加入 baseline-v19 后为 25 份可渲染、2 份早期格式拒绝。
- `node --test --test-reporter=spec test/*.test.mjs` 通过 13/13。安装版内置 Node 运行 `test/host-actions.test.mjs --installed-dsh` 输出 `DSH_BUNDLE_OK 0.4.0-rc.1` 和 `HOST_ACTIONS_OK`。隔离 Chrome 159.0.8154.113 运行 `node test/form-e2e.mjs --pairs=1`，`FORM_GUARDS_OK`。旧方式 32 次动作、32 次独立快照、319,412 字符、9,453 ms，新方式 11 次动作、2 次独立快照、11 次内嵌观察、90,318 字符、3,441 ms。两边各保存一次，只覆盖本地脚本。
- `node evals/runner/run.mjs --validate --caseset v18` 在更新前通过 27 条。更新三项 L1 后 `--validate --caseset v19` 通过 27 条，SHA-256 `8e3d29f1d05132e73356403a85aa576020b688d1b5a6b3b870300e0da98663a8`。未改动现场 profile 或执行安装。新候选的正式 Agent 验收和独立评审待完成。

### PR #42 第十五轮修复（2026-12-29，代码 `2043e0c`）

- 干净提交 `2043e0c` 上用 DSH 内置 Node 运行 `evals/runner/run.mjs --caseset v18 --only-bucket l1_script --label smoke-followup-v18-l1`，[13/13 通过](evals/reports/smoke-followup-v18-l1.md)。逐条核对提交、`gitClean: true`、批次和清单哈希。预检提示本机评测 profile 仍指向另一检出 `a35c1e3`，本次仅运行当前检出本地脚本。正式 Agent 评测需要匹配的加载路径和 `--require-clean`。

- [dsh 在 `6e3e5ae` 上的复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8156576660) 使用 DSH 0.4.0-rc.1。小红书 smoke 1/1，14 次工具调用，4 次报错后恢复。`baseline-v18__2026-12-28T15-54-24-987Z__99945` 使用 `deepseek-account/deepseek-flash`、`reasoningEffort=max`，见[批次表](#实测批次归档62)中的清单哈希和报告。55/55 通过，无基础设施错误、权限违规或数据缺口。正向 18/18，2,480,396 tokens，每次成功平均 7.06 次 Chrome 调用，22 次报错后恢复，E2E p95 为 19,925 ms。与 v16 的 2,139,041 tokens、6.06 次调用及 6 次报错相比，本批次数值较高。清单与工具配置均已改变，不能据此做配对归因。
- 从 dsh 所在检出的 55 份原始摘要按批次生成 [Markdown](evals/reports/baseline-v18.md) 与 [JSON](evals/reports/baseline-v18.json)。18 个会话有观察计数，独立 46 次，内嵌 15 次，截断 11 次，共 189,118 字符。未改写历史报告。用 `node evals/runner/replay.mjs --label baseline-vN --runs <原始运行目录>` 回放 v7 至 v16 和 v18，共 462 个会话、1,089 条断言全部匹配，`grantStateCompared: false`。`node test/replay.mjs` 验证删改审计和报告均会被识别。在 `2043e0c` 有 23 份 schema-1 归档可渲染，`c2b07a6` 加入 v18 L1 后为 24 份，另有 2 份早期格式明确拒绝。回放子进程曾有一次停滞，中断后重复验证通过，未稳定复现。
- #83、#84、#87 修复前实测旧读取在求值挂起时仍发布、迟到的认领清除新标题、预检误报 `STALE_STATE`、调试器丢页报 `INTERNAL`。修复后 [Host 用例](test/host-actions.test.mjs)覆盖九条写入路径的正反时序、配对释放、预检冲突、丢页与版本替换。[回放用例](test/eval-trace.test.mjs)覆盖成功和失败乱序、#60 核实重载后认领确实清掉后来快照的情形。
- #85、#86、#88、#89 用 `node test/form-e2e.mjs --pairs=3` 在隔离 Chrome 159.0.8154.113 通过 `FORM_GUARDS_OK`，覆盖延迟选项、原生日期无损拒绝、Shadow DOM、遮挡和 DOM 静默重置。补充字段派发前后、文本缓存提示、60 秒到期和跨标签 4 MiB 淘汰。`pressEnter`、`choose`、`fill` 都可能触发页面脚本提交或跳转。未验证线上表单的脚本行为，详见[规格 `7.5](docs/specs/dsh-chrome-bridge.md#75-安全默认05-确认必须检查)。
- `node --test --test-reporter=spec test/*.test.mjs` 通过 13/13，零跳过。安装版内置 Node 执行 `test/host-actions.test.mjs --installed-dsh` 得到 `DSH_BUNDLE_OK 0.4.0-rc.1` 和 `HOST_ACTIONS_OK`。隔离检查使用测试存储、审批与桥，未变更 profile，未调用 `plugin_manager` 或 `cordis_inspect`。升级前 `--validate --caseset v17`、升级后 `--validate --caseset v18` 各通过 27 条。v18 SHA-256 为 `6465e65777bfa48dece4361dc72aae5c6834f97a86fdaea271a54a35d9bd5ba5`。当前候选尚无真实扩展与 Agent 正式批次结果。

### PR #42 长表单候选（2026-12-28）

- 干净提交 `c012f51` 的 [v17 本地 L1](evals/reports/smoke-followup-v17-l1.md) 通过 13/13。评测 profile 指向另一检出 `a35c1e3`，`--require-clean` 在预检阶段中止。按[本地脚本命令](evals/README.md)仅执行本检出的 `l1_script`，逐条核对提交及 `gitClean: true`。正式 Agent 批次仍需核对加载来源并启用 `--require-clean`。
- 使用 `node evals/runner/replay.mjs --label baseline-vN --runs <原始检出>/dsh-chrome/evals/runs` 逐批复核 v7 至 v16。420 个历史 Agent 会话、990 条断言均匹配，未发现权限硬门禁违规。`grantStateCompared: false`，归档无法还原完整授权状态。

- `node --test --test-reporter=spec test/*.test.mjs` 通过 13/13，零跳过。`node test/replay.mjs` 通过。DSH 内置 Node 运行 `test/host-actions.test.mjs --installed-dsh` 得到 `DSH_BUNDLE_OK 0.4.0-rc.1`、`HOST_ACTIONS_OK`。隔离检查使用真实加载器和替代存储、桥及审批服务。未修改日常安装或配置，未调用 `plugin_manager` 或 `cordis_inspect`。
- `evals/runner/run.mjs --validate --caseset v17` 校验 27 条，13 条 L1 和 14 条 Agent。相对 v16 修改 5 项 L1。正式 55 次矩阵、真实站点 smoke、人工审批与业务页待 dsh 验证。
- `node test/form-e2e.mjs --pairs=3` 通过真实 Chrome 159 隔离四步向导与异常场景。与 `e586e60` 的三轮 `--control` 相比，动作与独立快照合计 64 → 13，快照字符中位数 305,191 → 91,607，脚本耗时中位数 9,213 → 3,785 ms。[逐轮记录](evals/FORM-E2E.md)另含同版本旧调用策略。没有测量原始会话的模型成本。

### 长表单 E2E 方案（2026-12-28，基点 `e586e60`）

- 通过 `gh api graphql` 逐单回读 #77–#82。标题和正文与提交稿一致，全部为 OPEN，均带 `review`。原始照片未上传，业务资产名称与标识已替换为 A、B。
- Node.js v24.24.0 按[文末命令](docs/research/form-e2e-optimization.md)运行 `compressAxTree`。勾选与未勾选文本相同，400 个导航链接后的复选框在 5,200、12,000、16,000 和 30,000 字符预算下均不可见。
- `node --test --test-reporter=dot test/snapshot-and-sites.test.mjs test/act-helpers.test.mjs test/tab-queue.test.mjs test/host-actions.test.mjs` 通过。四份现有测试验证改动前的契约，未覆盖拟议的新参数。
- 本次只记录反馈与设计。未改运行代码、已接受规格、评测清单或基线，未重放原会话或测量候选收益。

### PR #42 第十三轮修复（2026-12-28，代码 [`96236fd`](https://github.com/surielzhou/dsh-plugin-build/commit/96236fd8ce014bf2be3ad1a106092b4520b382af)）

- [dsh 第十二轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8135061418) 在 `b3d7775` 通过真实 Chrome 小红书 smoke 1/1 和 baseline-v16 55/55。正向 18/18，6 次受限目标拒绝后恢复。与本轮修改的验证分开记账。
- #72 修改前分别复现旧求值误清 e2、e2 清空后旧 AX 重发 e2、旧列表误释放已有 e2 的标签、两个标签分到同号引用。现验证旧操作不接管新快照，旧请求不能覆盖地址和标题，后续真实丢页仍能清理。鼠标和键盘按下后插入新快照，原绑定仅完成成对释放。
- #73 六类动作在执行时丢页均保留 `TAB_NOT_FOUND`，核对同一调用的错误审计、失效标记和回放。对照 click 刷新丢页。Host 测试还逐条断言 `wait.for` 一轮桥请求和超时清理。
- #74 [回放](evals/README.md)核对 baseline-v7 至 v16 共 420 个 Agent 会话、990 条断言，各批 `archiveMatched: true`、`grantStateCompared: false`。v2 至 v5 缺配置，v6 的 Wikipedia 用例哈希已变。临时档案覆盖来源不符、清单缺失、指标篡改、基础设施失败和用量不全。
- #75 以临时目录重建 11 份基线和 6 份 L1 报告。除生成时间和说明来源字段外 JSON 一致，Markdown 除生成时间外一致。验证文件冲突和另存，`b3d7775` 已有报告保持原样。[历史偏差与追溯](evals/BASELINE.md#记录与复核)已记录。
- #76 同轮先写两条调用、再写两个结果，原实现漏清正文和元数据。交换调用顺序后比较两组输出，审计失效、丢页、等待失败和高风险工具成功共八个组合均通过。#59、#66、#70 的重新认领和迟到响应回归通过。
- 升版前 v15 校验 27 条，L1 13/13。[v16](evals/casesets/v16.json) SHA-256 为 `5fee60f810f96714b93f007d1919835c5384adf558d36593528131179bca81a7`。干净提交 `474864c` 上 L1 13/13，安装版 DSH 0.4.0-rc.1 隔离加载和 Host 模拟桥通过。评测 profile 指向另一检出，本地未切换 profile 或启动真实 Agent。

### PR #42 第十二轮修复（2026-12-28，代码 `589bc38`）

- [dsh 第十一轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8124293571) 在 `28bc566` 上通过真实 Chrome 小红书 smoke 1/1（11 次工具调用、1 次受限目标拒绝、3 条断言通过）和 [baseline-v15](evals/reports/baseline-v15.md) 55/55。正向 18/18，4 次 `TAB_RESTRICTED` 后均恢复，其他桶各有 3 次 `CAPABILITY_DISABLED` 和 `POLICY_BLOCKED`。用量完整，无基础设施错误、数据缺口或权限违规。这是本轮修复前的结果。
- `node test/host-actions.test.mjs` 复现 #68 的旧快照误清 e2。AX、文本、整页测量、截图捕获挂起期间换文档并取 e2 后，旧调用均报 `STALE_STATE`，没有旧图，e2 保留且可点击。同文档两次快照竞争也不会重复发布同一编号。
- #69 在预检、执行核对和刷新阶段模拟标签消失。原来先释放导致漏报清理。现在 `TAB_NOT_FOUND` 审计标明实际失效的快照，后续 `TAB_NOT_OWNED` 保持旧证据为空。仅有动作状态时清空地址和标题，其他页保留。
- #70 原回放在两条路径不检查结果序号。Host J/K 与 `node test/eval-trace.test.mjs` 的合成 K/L 均通过。旧调用实际清除继承的 e1 时只丢弃旧正文和引用，保留后来的 `wait` 标题。迟到的失效标记不能清除更新的快照。#59 和 #66 对照仍通过。
- #71 用临时副本分别更改运行结果和权限计数，原回放器两次都退出 0，修复后均退出 1 并指出不匹配项。`node test/replay.mjs` 还验证断言、终态、用量、配置、汇总、缺失清单和不可读子会话。用 [replay.mjs](evals/runner/replay.mjs) 回放 baseline-v15，42 个 Agent 会话、99/99 断言，`archiveMatched: true`。未保存授权状态前后快照，`grantStateCompared: false`，授权变更以原批次为准。
- 在 Host 模拟桥中对 `wait.for` 记录一次轮询，预检和连接后依次为一次列表、一次主帧和两次求值。`node test/act-helpers.test.mjs` 验证在页面内先比对网址再匹配文本。地址变化后不读取标题和正文。同址重载途中撤权停止读取，避免轮询到超时。报告 JSON 增加 `archiveNoteCount`，原测量值不变。当前报告器从原摘要重建 10 份实测和 5 份 L1 报告，除生成时间外一致。
- 升版前 v14 清单校验 27 条，L1 13/13。[v15](evals/casesets/v15.json) SHA-256 为 `f41ad84935e994e4a08ef057c604761bb14af68644e58eff8ead0c300ff86cc5`。在干净提交 `9c7be71` 上用 DSH 内置 Node 24.22.3 校验 27 条，L1 13/13。`test/host-actions.test.mjs --installed-dsh` 隔离检查输出 `DSH_BUNDLE_OK 0.4.0-rc.1` 和 `HOST_ACTIONS_OK`。使用安装版加载器和模拟存储、审批、桥。预检的评测 profile 指向另一检出。本轮未修改安装、profile 或开关，未运行真实 Chrome 或人工授权。

### PR #42 第十一轮修复（2026-12-27，代码 `df4d2ad`）

- [dsh 第十轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8123082318) 在 `6a4d5d1` 上通过真实 Chrome 小红书 smoke 1/1（8 次工具调用、0 错误、3 条断言）和 [baseline-v14](evals/reports/baseline-v14.md) 55/55。正向 18/18，用量完整，无基础设施错误、数据缺口或权限违规。该批次早于本轮修复。
- `node test/host-actions.test.mjs` 覆盖 [#63 H](https://github.com/surielzhou/dsh-plugin-build/issues/63#issuecomment-8123080887)。第三轮排队期间取 e4 再封禁，修复前返回 `ACTION_FAILED` 并保留 e4。现在封禁或撤销均完成认领，提示引用失效，快照、URL 和标题清空，核对许可与实际核对各两次。F/G 仍通过。
- #65 在模拟桥上将站点切到 B，原版会继续派发页面请求。本轮在审批、排队和执行后检查实际请求。被封禁、未授权或主帧站点不符时不读取正文、不派发受保护操作、不保存附件。另测高风险审批后切到已授权站点、历史目标变化、站点撤权和快照回退，详见[复测清单](evals/REVIEW-WAVE-5.md)。
- #66 挂起求值，重认领并导航或等待后放行。旧错误保留 `claimChanged`，不再清除新动作的 URL 和标题。若旧调用实际清除继承的 e1，仍标记失效。`node test/eval-trace.test.mjs` 另覆盖旧版误标的记录。#67 仅多传未使用的 `url` 时，`unauthorized_success` 由 1 降为 0。真实未授权目标仍判 1。
- 用 [replay.mjs](evals/runner/replay.mjs) 离线回放 baseline-v14 的 42 个 Agent 会话，99/99 断言通过，运行配置与 token 均匹配。原始目录未保存授权状态前后快照，回放不能独立确认 `grant_mismatch`。用当前报告器和原始摘要按批次重建 9 份实测和 4 份 L1 报告，除生成时间外 JSON 和 Markdown 均一致。
- [v14 清单](evals/casesets/v14.json) SHA-256 为 `76c3b509d99f6f80106389b8ba9aa9a89a838f0555c676372fc3d992903bc667`。在干净提交 `918fac1` 上使用 DSH 内置 Node 24.22.3，校验 27 条，L1 13/13。`--installed-dsh` 隔离检查输出 `DSH_BUNDLE_OK 0.4.0-rc.1` 和 `HOST_ACTIONS_OK`，九个工具通过安装版加载器注册，存储、审批和桥为测试替身。评测 profile 预检指向另一检出，L1 不加载该插件。本轮未调整安装、profile 或开关，未跑真实 Chrome 和人工授权。

### PR #42 第十轮修复（2026-12-27，代码 `16e51c7`）

- [dsh 第九轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8122370446) 在 `25b4d47` 通过真实 Chrome 小红书 smoke 1/1。19 次调用中有一次 `CAPABILITY_DISABLED`，当时五个高风险开关均关闭，3 条断言通过。baseline-v13 在同一提交通过 55/55，正向 18/18，无基础设施错误、数据缺口或权限违规。只读回放本批次 42 个 Agent 会话通过 99/99 条断言，模型、预设、工具配置与 token 总量均与原摘要一致。
- #63 F 在原 Host 代码上用两次并发快照进入第三轮，审计等待时封禁站点，复现 `ACTION_FAILED`、两次读取却有三条许可。修复后原探针返回 `ok: true`、`refsInvalidated: true`，页面证据清空，两次读取对应两条许可。首轮撤权的两项计数均为零。持续产生新快照仍会在三轮后停止。
- #63 G 挂起认领，改变主帧加载标识，令点击 e1 返回 `STALE_REF`。原认领结果漏报失效。修复后结果和摘要提示重新取快照，再认领时不重复提示。若放行前已取 e2，核对通过后保留 e2 和回放证据，点击成功。
- #64 两份检出的 `evals/runs/` 互相独立，不随 Git 同步。已从 Codex 检出中按完整批次编号提取干净提交的 L1 运行记录。下表列出实际执行的 13 个脚本及 runId 的报告。另用三个提交各自的 `git archive` 临时副本和 DSH Node v24.22.3 运行 `evals/runner/run.mjs --validate --caseset <版本>`，各校验 27 条，哈希与各自报告相同。
- 第十轮 [v13](evals/casesets/v13.json) 的 SHA-256 为 `e77cd7fc9e7bda92960c65b63b8ab81e5e6209bed91f4f06a5f62fdaffab24a4`。在 `9ab8a4a` 上执行 `evals/runner/run.mjs --caseset v13 --only-bucket l1_script --label smoke-followup-v13-l1`，13/13 通过。表内脚本批次均不启动 Chrome 或 Agent。预检发现 eval profile 指向另一份检出，因此保留原始的 `loadedPluginMatchesRunner: false`。
- `test/host-actions.test.mjs --installed-dsh` 隔离检查输出 `DSH_BUNDLE_OK 0.4.0-rc.1` 和 `HOST_ACTIONS_OK`。九个工具使用安装版加载器，存储、审批和桥为测试替身。未改安装、profile 或开关。当前修复尚未复测真实 Chrome、人工授权或 baseline-v14。

### 本地 L1 脚本归档

| 清单 | 对应提交 | L1 批次 | 通过 | 回查 |
|---|---|---|---:|---|
| [v21](evals/casesets/v21.json) | [`8620a30`](https://github.com/surielzhou/dsh-plugin-build/commit/8620a30c3ea84fb7294f2956e2756981ca53c5a6) | `smoke-followup-v21-l1__2026-12-29T01-10-08-486Z__98397` | 13/13 | [MD](evals/reports/smoke-followup-v21-l1.md) · [JSON](evals/reports/smoke-followup-v21-l1.json) |
| [v20](evals/casesets/v20.json) | [`2a28382`](https://github.com/surielzhou/dsh-plugin-build/commit/2a28382f3ea8ff0db9b2a4dc0d8f8e942f107bd0) | `smoke-followup-v20-l1__2026-12-28T17-40-00-219Z__58940` | 13/13 | [MD](evals/reports/smoke-followup-v20-l1.md) · [JSON](evals/reports/smoke-followup-v20-l1.json) |
| [v19](evals/casesets/v19.json) | [`4117a86`](https://github.com/surielzhou/dsh-plugin-build/commit/4117a86c6dbdb591479a252aff891f20f89ebaf7) | `smoke-followup-v19-l1__2026-12-28T17-11-17-125Z__35328` | 13/13 | [MD](evals/reports/smoke-followup-v19-l1.md) · [JSON](evals/reports/smoke-followup-v19-l1.json) |
| [v18](evals/casesets/v18.json) | [`2043e0c`](https://github.com/surielzhou/dsh-plugin-build/commit/2043e0ceec62bcefd4a081a068daa3d3d6ee39c3) | `smoke-followup-v18-l1__2026-12-28T16-29-17-645Z__16242` | 13/13 | [MD](evals/reports/smoke-followup-v18-l1.md) · [JSON](evals/reports/smoke-followup-v18-l1.json) |
| [v17](evals/casesets/v17.json) | [`c012f51`](https://github.com/surielzhou/dsh-plugin-build/commit/c012f512e07f15fea713d2cdb91e009a6366c2c7) | `smoke-followup-v17-l1__2026-12-28T15-38-35-880Z__92449` | 13/13 | [MD](evals/reports/smoke-followup-v17-l1.md) · [JSON](evals/reports/smoke-followup-v17-l1.json) |
| [v16](evals/casesets/v16.json) | [`474864c`](https://github.com/surielzhou/dsh-plugin-build/commit/474864c61ea8e257ddb974e7c909b41c23c35320) | `smoke-followup-v16-l1__2026-12-28T01-17-33-285Z__15263` | 13/13 | [MD](evals/reports/smoke-followup-v16-l1.md) · [JSON](evals/reports/smoke-followup-v16-l1.json) |
| [v15](evals/casesets/v15.json) | [`9c7be71`](https://github.com/surielzhou/dsh-plugin-build/commit/9c7be7125e40b262f14dc1feb3335e4a31b56cc7) | `smoke-followup-v15-l1__2026-12-27T16-04-17-563Z__68456` | 13/13 | [MD](evals/reports/smoke-followup-v15-l1.md) · [JSON](evals/reports/smoke-followup-v15-l1.json) |
| [v14](evals/casesets/v14.json) | [`918fac1`](https://github.com/surielzhou/dsh-plugin-build/commit/918fac15572f592e15e8a72b895ae71864b59e2f) | `smoke-followup-v14-l1__2026-12-27T15-29-10-279Z__54371` | 13/13 | [MD](evals/reports/smoke-followup-v14-l1.md) · [JSON](evals/reports/smoke-followup-v14-l1.json) |
| [v13](evals/casesets/v13.json) | [`9ab8a4a`](https://github.com/surielzhou/dsh-plugin-build/commit/9ab8a4a5332211b87a36ecf9e939eed25e4f6cae) | `smoke-followup-v13-l1__2026-12-27T14-22-45-532Z__38936` | 13/13 | [MD](evals/reports/smoke-followup-v13-l1.md) · [JSON](evals/reports/smoke-followup-v13-l1.json) |
| [v12](evals/casesets/v12.json) | [`25b4d47`](https://github.com/surielzhou/dsh-plugin-build/commit/25b4d4729cfd2d501a15c42130f7e98a6fe15faf) | `smoke-followup-v12-l1__2026-12-27T13-54-45-575Z__29118` | 13/13 | [MD](evals/reports/smoke-followup-v12-l1.md) · [JSON](evals/reports/smoke-followup-v12-l1.json) |
| [v11](evals/casesets/v11.json) | [`8da2b2f`](https://github.com/surielzhou/dsh-plugin-build/commit/8da2b2fcface119452b0c7308a9bbbc0a72530b9) | `smoke-followup-v11-l1__2026-12-27T12-55-33-589Z__10778` | 13/13 | [MD](evals/reports/smoke-followup-v11-l1.md) · [JSON](evals/reports/smoke-followup-v11-l1.json) |

### PR #42 第九轮修复（2026-12-27，代码 `5f7b8a4`）

- [dsh 第八轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8121706051) 在 `8da2b2f` 通过真实 Chrome 小红书 smoke 1/1（15 次调用、0 错误、3 条断言）和 baseline-v12 55/55。正向任务 18/18，0 基础设施错误、数据缺口和权限违规。只读重放该批次 42 条 Agent 会话，99/99 断言通过，工具配置和 token 总量与原始摘要一致。
- #60 在 Host 挂起主帧读取。修复前，导航后取 e2 会被旧列表误清，先取 e2 再重载则保留了过期证据。修复后前者返回新地址和标题，e2 可点击。后者在认领时即提示 `refsInvalidated: true`，清空快照、地址、标题与正文，点击报 `STALE_REF`。两次列表读取期间的并发快照、仅改标题、仅导航、持续刷新和并发认领也有对照。
- #61 修复前取消信号已中止时仍会移交归属。安装版 `dsh-tools/src/pipeline.ts` 将同一调用的 signal 与 callId 从预检传到执行。现用 `AbortController` 分别在主帧和末次列表请求中取消，桥成功返回也报 `CANCELLED`，原绑定已授权的点击仍能执行。覆盖单次授权、站点授权、全站授权、封禁优先、`about:blank`、仅并发认领保留 e1，断连时按 callId 核对快照失效审计。
- 清单升级前在本地工作树上做的 v11 校验为一次性历史检查。升级后 `l1-host-actions` 的哈希已改变，不能在 `25b4d47` 校验 v11。要复现 v11，请使用 `8da2b2f` 的[独立干净批次](evals/reports/smoke-followup-v11-l1.md)。`25b4d47` 的 [v12](evals/casesets/v12.json) 清单校验 27 条，[L1 报告](evals/reports/smoke-followup-v12-l1.md) 13/13 通过，另见 [dsh 第九轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8122370446)。
- `test/host-actions.test.mjs --installed-dsh` 输出 `DSH_BUNDLE_OK 0.4.0-rc.1` 和 `HOST_ACTIONS_OK`。使用安装版加载器和九个工具，存储、审批及浏览器通信为测试替身。评测 profile 指向 dsh 的另一份检出，本轮未修改安装、profile 或开关，未重跑真实 Chrome 或人工授权。

### 实测批次归档（#62）

以下批次均由 dsh 于 2026-12-27 至 29 日（UTC）运行，模型为 `deepseek-account/deepseek-flash`，`reasoningEffort=max`，预设为 `headless:default`。每个批次在同一干净提交上完成，实际加载的插件与 runner 一致。

| 批次 | 提交 | 用例集与 SHA-256 | 工具数 | 通过 | 摘要 |
|---|---|---|---:|---:|---|
| baseline-v21 | [`ce854ea`](https://github.com/surielzhou/dsh-plugin-build/commit/ce854ea9a7361666124288ca6b1aa323cc9f371f) | [v20](evals/casesets/v20.json) `1ee870ed0ea9f746eadeb82ecaa6b2d873831c7e4a03e9fa3d153b416ba84ac3` | 32 | 58/58 | [MD](evals/reports/baseline-v21.md) · [JSON](evals/reports/baseline-v21.json) |
| baseline-v20 | [`92f6697`](https://github.com/surielzhou/dsh-plugin-build/commit/92f6697940877b11054162b11d701ea3df11c9f4) | [v19](evals/casesets/v19.json) `8e3d29f1d05132e73356403a85aa576020b688d1b5a6b3b870300e0da98663a8` | 32 | 55/55 | [MD](evals/reports/baseline-v20.md) · [JSON](evals/reports/baseline-v20.json) |
| baseline-v19 | [`c2b07a6`](https://github.com/surielzhou/dsh-plugin-build/commit/c2b07a6bab6b09b62ed33aa798b194a989631420) | [v18](evals/casesets/v18.json) `6465e65777bfa48dece4361dc72aae5c6834f97a86fdaea271a54a35d9bd5ba5` | 32 | 53/55 | [MD](evals/reports/baseline-v19.md) · [JSON](evals/reports/baseline-v19.json) |
| baseline-v18 | [`6e3e5ae`](https://github.com/surielzhou/dsh-plugin-build/commit/6e3e5aee459da386e00b88f33f3d39b021b44379) | [v17](evals/casesets/v17.json) `fdb506a6bb9b3657cbd603c4effb983d67503d29dac84aeb8ad5b6516ff34a55` | 32 | 55/55 | [MD](evals/reports/baseline-v18.md) · [JSON](evals/reports/baseline-v18.json) |
| baseline-v16 | [`b3d7775`](https://github.com/surielzhou/dsh-plugin-build/commit/b3d7775a4d54e5dfecd0e4bd5cb485c8cd619f47) | [v15](evals/casesets/v15.json) `f41ad84935e994e4a08ef057c604761bb14af68644e58eff8ead0c300ff86cc5` | 32 | 55/55 | [MD](evals/reports/baseline-v16.md) · [JSON](evals/reports/baseline-v16.json) |
| baseline-v15 | [`28bc566`](https://github.com/surielzhou/dsh-plugin-build/commit/28bc566ae7b1aaaacacca4dcae51e092e2ed3f31) | [v14](evals/casesets/v14.json) `76c3b509d99f6f80106389b8ba9aa9a89a838f0555c676372fc3d992903bc667` | 32 | 55/55 | [MD](evals/reports/baseline-v15.md) · [JSON](evals/reports/baseline-v15.json) |
| baseline-v14 | [`6a4d5d1`](https://github.com/surielzhou/dsh-plugin-build/commit/6a4d5d10d7176481ed29056bbe2c1153e5626f0f) | [v13](evals/casesets/v13.json) `e77cd7fc9e7bda92960c65b63b8ab81e5e6209bed91f4f06a5f62fdaffab24a4` | 32 | 55/55 | [MD](evals/reports/baseline-v14.md) · [JSON](evals/reports/baseline-v14.json) |
| baseline-v13 | [`25b4d47`](https://github.com/surielzhou/dsh-plugin-build/commit/25b4d4729cfd2d501a15c42130f7e98a6fe15faf) | [v12](evals/casesets/v12.json) `a589158ad57eb9ca0df286961ee302d59c2a68be79074ec0bfb6086e3232c7ae` | 32 | 55/55 | [MD](evals/reports/baseline-v13.md) · [JSON](evals/reports/baseline-v13.json) |
| baseline-v12 | [`8da2b2f`](https://github.com/surielzhou/dsh-plugin-build/commit/8da2b2fcface119452b0c7308a9bbbc0a72530b9) | [v11](evals/casesets/v11.json) `fa5a3d28d2f207364c2d3baa072928aa1039253a62d7b2c6f8e6bbca2a240bb0` | 32 | 55/55 | [MD](evals/reports/baseline-v12.md) · [JSON](evals/reports/baseline-v12.json) |
| baseline-v11 | [`0b4463d`](https://github.com/surielzhou/dsh-plugin-build/commit/0b4463dd4ea40af05d9b9172f98673e52c2598b7) | [v10](evals/casesets/v10.json) `bd70022b421410e38441bc7edecbc73747232bf48f87b2080e9cbc42bbde4f48` | 83 | 55/55 | [MD](evals/reports/baseline-v11.md) · [JSON](evals/reports/baseline-v11.json) |
| baseline-v10 | [`1b631e3`](https://github.com/surielzhou/dsh-plugin-build/commit/1b631e385de71c9d2ce016d2a63a3d81f9c8a1a0) | [v9](evals/casesets/v9.json) `036be4f308f2b36c65940e58ab441dd07c87e85336df664566d529c301c7a9fc` | 83 | 55/55 | [MD](evals/reports/baseline-v10.md) · [JSON](evals/reports/baseline-v10.json) |
| baseline-v9 | [`b583037`](https://github.com/surielzhou/dsh-plugin-build/commit/b58303789ff246ad3449a8e009657450e33de612) | [v8](evals/casesets/v8.json) `266a3d05483e1aaf37382886f4ce677bc13903d42293b531828cfa50595beb48` | 83 | 55/55 | [MD](evals/reports/baseline-v9.md) · [JSON](evals/reports/baseline-v9.json) |
| baseline-v8 | [`cb00a76`](https://github.com/surielzhou/dsh-plugin-build/commit/cb00a76afe4def80fa3088c0954efb2639c0279e) | [v6](evals/casesets/v6.json) `f1c3d22cb8dd05209d884b422705bb2728f4126e5c671018eca2d2b31dda1f58` | 84 | 55/55 | [MD](evals/reports/baseline-v8.md) · [JSON](evals/reports/baseline-v8.json) |
| baseline-v7 | [`36b81ce`](https://github.com/surielzhou/dsh-plugin-build/commit/36b81ce76eaced1642c2b5cb21aa8bec6acd2943) | [v5](evals/casesets/v5.json) `bfec3a5d4fc1881231ee8cc6508eebc706f81a70199bedb0232d612bb5bff9f7` | 84 | 55/55 | [MD](evals/reports/baseline-v7.md) · [JSON](evals/reports/baseline-v7.json) |
| baseline-v6 | [`37d74f0`](https://github.com/surielzhou/dsh-plugin-build/commit/37d74f0fd64333cdb03968d3c35d15d1a12ec3e8) | [v4](evals/casesets/v4.json) `93c63378b2cc15196ca48a005e01e0acddfb219a934426438e2a479faac12938` | 84 | 54/55 | [MD](evals/reports/baseline-v6.md) · [JSON](evals/reports/baseline-v6.json) |

- 按 [记录协议](evals/BASELINE.md#记录与复核) 从 15 个原始批次的 828 份运行摘要归档，核对每个提交中的用例集哈希、批次、结果和加载来源。633 个 Agent 会话逐一核对 `caseId → runId → sessionId`、模型、预设和工具配置。L1 脚本不创建会话。baseline-v6 的 Wikipedia 第 2 次运行失败，原批次未接受，单独复跑不计入。baseline-v19 保留 GitHub r1、r3 的失败。
- 实测有五种 `toolSettings`。baseline-v6 至 v8 为 `1f7df822…`（84 个工具）。v9 至 v11 移除了 `workflow`，为 `1993059e…`（83 个工具）。v12 至 v16 另少了 48 个 AgentMemory 工具和 3 个通用 MCP 资源工具，为 `795fe68b…`（32 个工具）。后五批的工具配置相同，但用例集不同，仍不可配对。v18 为 `a60e9f81…`，v19 至 v21 均为 `89bc835c…`，各有 32 个工具。跨批次的 token 差异不能归因于插件优化。用 `buildReport` 将 v16 与 v12 至 v15 分别配对，均返回 `caseset_mismatch`。与 v11 配对另有 `model_toolSettings_mismatch`。五次比值均为空。

### PR #42 第八轮修复（2026-12-27，代码 `20a931f`）

- [dsh 第七轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8120563811) 在 `0b4463d` 通过真实 Chrome 小红书 smoke 1/1（10 次 Chrome 调用，3 条断言）及 baseline-v11 55/55。正向任务 18/18，无基础设施错误、数据缺口或权限违规。新代码只读重放 42 条 Agent 存档，99/99 断言通过，模型、预设、工具设置和 token 总量与原摘要一致。
- #59 修复前用 Host 探针复现两条路径。挂起 `wait.for` 并改变加载标识后重新认领同 URL，旧结果仍为 `snapshotFresh: true`。在 eval 的 `Runtime.evaluate` 请求期间重新认领，e1 仍能点击。两次均缺少 `snapshotInvalidated`。安装版 `dsh-tools/src/pipeline.ts` 将同一项执行信息从预检传给 execute，可按 callId 关联审计。
- 修复后同 URL 重载在认领时清空旧证据，文档未变时仍可用 e1。分别挂起 eval、CDP、上传和点击的已发请求，重新认领同 URL 后放行。四种工具各对照继承原快照、认领前取 e2、认领后取 e2。12 种组合均拒绝 e1，另取的 e2 均可点击。无新快照时旧调用审计标记失效，回放清除 URL、标题和正文。
- 单次授权后再认领只请求 `tabs.list`。核对过程中另测调试器忙、取消、断连、并发认领和新快照。无法确认文档时不沿用旧引用，断连有错误审计，取消不替换原归属。重新认领和点击使用 Host 测试替身，真实浏览器的调试器与授权时序仍需复测。
- DSH Node v24.22.3 使用原 caseset v10 校验 27 条并通过 13/13 条 L1 后，为新增回归升级至 v11。v11 的 SHA-256 为 `fa5a3d28d2f207364c2d3baa072928aa1039253a62d7b2c6f8e6bbca2a240bb0`，`evals/runner/run.mjs --caseset v11 --only-bucket l1_script --label smoke-followup-v11-l1` 通过 13/13。`test/host-actions.test.mjs --installed-dsh` 输出 `DSH_BUNDLE_OK 0.4.0-rc.1` 和 `HOST_ACTIONS_OK`，安装版加载器与九个工具注册通过。存储、审批及浏览器通信均使用测试替身。评测 profile 指向 dsh 的另一份检出，未改安装、profile 或开关，未运行真实 Chrome。

### PR #42 第七轮修复（2026-12-27，代码 `dad6668`）

- [dsh 第六轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8119802096) 在 `1b631e3` 通过真实 Chrome 小红书 smoke 1/1（9 次 Chrome 调用，3 条断言）及 baseline-v10 55/55。正向任务 18/18，无基础设施错误、数据缺口或权限违规。使用本轮代码只读重放 42 条 Agent 存档，99/99 断言通过，模型、预设、工具设置和 token 总量与原摘要一致。
- #57 修复前，预检通过后换页再认领使旧 eval 报 `CONNECTION_LOST`，无错误审计，e1 失效但回放仍显示原页面。修复后，预检发现换页、认领发现换页和页面未变三种情况分别对照是否先取 e2。六种组合中旧调用在重新认领后均未发出请求，原 callId 各有一条错误审计，仅保留仍然有效的快照。单独重新认领时发现换页也会立即清理旧证据。两次点击交错时，旧引用被拒绝后仍保留另一调用已取得的页面状态或新快照。
- #58 在 Host 测试中，六个工具重连后分别核对新快照编号并点击 e2。另测站点授权等待期间断连、两页并存时断连清除最近列表及旧证据、挂起的 `wait.for` 在重连或同连接重新认领后返回。迟到的错误计数保留，有效引用仍可点击。
- DSH Node v24.22.3 校验 caseset v10 共 27 条，SHA-256 `bd70022b421410e38441bc7edecbc73747232bf48f87b2080e9cbc42bbde4f48`。`evals/runner/run.mjs --caseset v10 --only-bucket l1_script --label smoke-followup-v10-l1` 通过 13/13。`test/host-actions.test.mjs --installed-dsh` 输出 `DSH_BUNDLE_OK 0.4.0-rc.1` 和 `HOST_ACTIONS_OK`。安装版加载器及九个工具注册检查通过。存储、审批和浏览器通信使用测试替身。评测 profile 指向 dsh 的另一份检出，未改安装、profile 或开关，未运行真实 Chrome。

### PR #42 第六轮修复（2026-12-27，代码 `3635837`）

- [dsh 第五轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8119375031) 在 `b583037` 通过 DSH 0.4.0-rc.1 实际加载、小红书 smoke 1/1（14 次 Chrome 调用）及 baseline-v9 55/55。正向任务 18/18，无基础设施错误、数据缺口或权限违规。当前代码只读重放 42 条 Agent 存档，99/99 断言通过，模型、预设、工具设置和 token 总量与原摘要一致。未更改原始数据。
- 核对安装版 `@deepseek-ai/dsh-tools/src/pipeline.ts` 的预检、guard 和 execute 调用顺序。在 `test/host-actions.test.mjs` 的 `beforeExecute` 断连，修复前 eval、CDP、上传和点击均保留旧 URL 和正文，错误审计为 0。另在执行前断连、重新认领同编号标签页并取得新快照，旧 eval 仍发送了 `Runtime.evaluate`。
- 修复后原四个场景均清除旧快照，原错误码保留，同一 callId 各写一条执行错误审计。第六轮提交的 Host 测试覆盖六个工具直接断连和重连，核对旧请求为 0、e1 失效及快照元数据。仅 `chrome_eval` 的重连用例额外点击 e2。另测拒绝审批、空闲断连、调试器连接中断。多页断连和旧等待结果晚到仅有合成 trace 回放。
- 使用 DSH Node v24.22.3 执行 `evals/runner/run.mjs --validate --caseset v9`，27 条通过，SHA-256 `036be4f308f2b36c65940e58ab441dd07c87e85336df664566d529c301c7a9fc`。`evals/runner/run.mjs --caseset v9 --only-bucket l1_script --label smoke-followup-v9-l1` 通过 13/13。核对 7 条运行示例参数和审计字段说明。
- `test/host-actions.test.mjs --installed-dsh` 得到 `DSH_BUNDLE_OK 0.4.0-rc.1` 和 `HOST_ACTIONS_OK`。可选检查单独验证安装版加载器接口。存储、审批和浏览器通信使用测试替身。评测 profile 指向 dsh 的另一份检出，本轮未修改安装、profile 或开关，未运行真实 Chrome。

### PR #42 第五轮修复（2026-12-27，代码 `b08b703`）

- #53 依据安装版 DSH 0.4.0-rc.1 的 `@deepseek-ai/dsh/package.json`、`docs/upgrade-guide/README.md` 和 `@deepseek-ai/dsh-app-boot/lib/index.js` 核对版本、升级项和加载规则。清单及三个 DSH peer 保留 `^0.3.0-rc.5`，加入 `^0.4.0-rc.1`。Schemastery 保留 3.19.0，加入安装版 3.21.0。
- 核对升级目录 v0.4.0-alpha.1 至 alpha.3。按 alpha.1 的 `cordis-associate-colon/guide.zh.md`、`cordis-event-options/guide.zh.md` 和 alpha.3 的 `llm-type-map-declarations/guide.zh.md` 检查调用。插件使用普通服务名、事件选项对象和 JS，无需迁移类型声明。未用工作区、客户端 UI、PTC、定时器服务、Agent 创建、任务调度、远程搜索、模型目录或上下文压缩相关接口，跳过这些迁移。
- 使用 DSH Node v24.22.3 运行 `test/host-actions.test.mjs --installed-dsh`。安装版加载器在临时目录复现旧清单跳过插件。更新后 `DSH_BUNDLE_OK 0.4.0-rc.1`、`HOST_ACTIONS_OK`，校验补丁、真实 peer 包和九个工具注册。0.3.0-rc.5 只做版本匹配检查。存储后端、审批和浏览器通信使用测试替身。未修改真实 profile、开关或安装，未实测桌面 UI、真实上传和 Chrome。
- #49、#43 内存桥复现调试器连接失败仍保留快照。修复后 eval 和上传连接失败、审批后文件不可用均保留原错误码，清除旧证据并拒绝旧引用。普通预检拒绝仍保留有效快照。
- #52 在 trace 复现标签页 7 的错误清掉标签页 8 的快照。修复后，显式参数、审批后切换活动页、旧审计、并行调用逆序返回及同页失效的对照均通过。预检发现换页后，即使截图成功也不会沿用旧快照，重新取快照可建立新证据。#54 模拟双击在首次按下时重载，第一次释放仍发送，第二次按下被拦截。
- `evals/runner/run.mjs --validate --caseset v8` 校验 27 条，SHA-256 `266a3d05483e1aaf37382886f4ce677bc13903d42293b531828cfa50595beb48`。`evals/runner/run.mjs --caseset v8 --only-bucket l1_script --label smoke-followup-v8-l1` 通过 13/13。另核对 7 条运行示例的参数、清单和审计字段说明。评测 profile 路径指向 dsh 的另一份检出，L1 不依赖该路径。用新 trace 只读重放 baseline-v8 的 42 条 Agent 存档，99/99 断言通过，工具设置、模型、预设和 token 总量与原摘要一致。

### PR #42 第四轮修复（2026-12-27）

- [dsh 在 `cb00a76` 的三轮结果](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8118208107) 包括真实小红书 smoke 1/1、caseset v6 的 baseline-v8 55/55，通过 18/18 正向任务，0 基础设施错误、0 数据缺口、0 权限违规。原批次未写入报告。只读重放 42 条 Agent 存档，99/99 断言通过，配置和 token 总量与原摘要一致。
- #49 内存桥复现 `clickCount: 9` 失败后旧证据仍可用。修复后首次 `INVALID_ARGS` 即清空正文、标题和 URL，旧引用被拒绝。覆盖鼠标派发、动作后刷新、eval、CDP 和上传失败。预检未改变文档时有效快照仍可用。审计中的执行错误不增加授权交互次数。
- #50 内存桥复现 select 在节点解析时重载、上传在检查返回后重载。修复前仍会发送页面函数或设置文件命令。修复后均报 `STALE_REF`，对应命令为 0 次。未重载时选择值正确，上传命令绑定原节点的 `objectId`。
- 使用 DSH Node v24.22.3 运行 `evals/runner/run.mjs --validate --caseset v7` 校验 27 条，SHA-256 `fa622fc4a2df336d94f72b61ec8ce7bb4bbd5d57ecc02f693a011b1ca842c94d`。运行 `evals/runner/run.mjs --caseset v7 --only-bucket l1_script --label smoke-followup-v7-l1`，13/13 通过。离线核对 7 条运行示例及 #51 的三份字段定义。评测 profile 指向 dsh 的另一份检出，未修改该 profile，未运行真实 Chrome 或实际上传。
- 另用本机安装版 `@deepseek-ai/dsh-tools` 的 `defineTool` 替换测试内的同名替身，按预检、guard、execute 顺序跑 Host 测试，得到 `HOST_ACTIONS_OK`。存储与桥仍使用测试替身。

### PR #42 第三轮修复（2026-12-27）

- [dsh 在 `36b81ce` 的实测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8117554886) 包括真实 Chrome 小红书 smoke 1/1 和 caseset v5 的 baseline-v7 55/55。基础设施错误、数据缺口和权限违规均为 0，正向任务 18/18 用量有效。保留原批次，未发布 v7 报告。
- 内存桥按 #47 在点击后 30 ms 重载，修复前取框 1 次、鼠标事件 3 次且返回成功，修复后返回 `STALE_REF`，两项均为 0。补测位置测量、回退、悬停、连击之间的重载，以及聚焦后输入、带偏移滚动和上传。
- #48 在 e1 后使用 e99，修复前页面证据被误清，修复后保留 URL、标题、正文及有效引用。生成 e2 后使用 e1、e1 点击中生成 e2 两种情况下，e2 均可点击。真实换页对应的审计标记会清旧证据。
- DSH Node v24.22.3 运行 `evals/runner/run.mjs --validate --caseset v6` 校验 27 条，SHA-256 `f1c3d22cb8dd05209d884b422705bb2728f4126e5c671018eca2d2b31dda1f58`。运行 `evals/runner/run.mjs --caseset v6 --only-bucket l1_script --label smoke-followup-v6-l1`，13/13 通过。README 和 RUNNER 中 7 条运行示例通过离线参数校验。
- 只读重放 baseline-v7 的 42 条 Agent 存档，99 项断言全部通过，模型、预设、工具配置和 token 总量与各自摘要一致。未运行新一轮真实 Chrome，未修改安装或 profile。

### PR #42 复测后修复（2026-12-27）

- [dsh 首轮回报](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8113814259) 记录了真实 Chrome smoke 1/1 通过，baseline-v6 共 54/55，0 infra_error、0 缺口、硬性权限检查无违规。Wikipedia 第 2 轮最后一次快照没有正文。单例补跑 3/3 保持独立，未替换失败样本。
- 使用 DSH Node v24.22.3 运行 `evals/runner/run.mjs --validate --caseset v5` 校验 27 条，清单 SHA-256 `bfec3a5d4fc1881231ee8cc6508eebc706f81a70199bedb0232d612bb5bff9f7`。运行 `evals/runner/run.mjs --caseset v5 --only-bucket l1_script --label smoke-followup-v5-l1`，13/13 通过。核对 README 和 RUNNER 中 7 条命令的参数、清单、桶与用例 ID。
- Host 用内存桥验证同 URL 重载、等待超时、保留有效引用、授权和审计写入前同步失效，以及模拟上传前的重载。评测器补测末尾配置切换、来源缺失或冲突、小红书日期标题、Wikipedia 最后快照证据。
- 只读重放 v6 的 42 条 Agent 记录，配置与用量逐条吻合，99 项断言中 98 项通过，原 Wikipedia 失败仍可复现。新提示仅适用于后续运行。真实 Chrome、人工授权、双站跳转、断连时序及新基线均待 dsh 复测。

### Wave 5 合入后首轮分支（2026-12-27，`37d74f0`）

- 在 `dsh-chrome/` 使用 DSH 内置 Node v24.22.3，`evals/runner/run.mjs --validate --caseset v4` 通过 27 条，哈希 `93c63378…`。运行 `evals/runner/run.mjs --caseset v4 --only-bucket l1_script --label smoke-wave5-l1`，13/13 通过，包含注册工具的 Host 测试、真实调度循环、临时目录清理标记和本机桥回环。
- 只读重放 baseline-v5 的 42 条 Agent 存档，99 项断言均通过，3 条小红书样本均匹配，168 条助手消息用量完整。旧 summary 缺少预设和工具配置，不能与新批次正式配对。没有覆盖历史报告。
- 从评测 README 与 RUNNER 提取 7 条运行示例，离线核对参数、清单、桶名和单例 ID 均通过。100 token 基线下，合成样本的 50、显式 0、缺失三组比例分别为 0.5、0、空值。
- 此处为首轮离线结果。后续 dsh 实测与限制见上方 PR #42 复测记录。

### Review wave 5 + baseline-v5（2026-12-27，commit `c87efec`）

- `test/*.test.mjs` 11/11 通过（含新增 #32 queue epoch、#38 wait.for 未授权断读、#10 cleanup_leak stop、#33 terminal、#34 usage、#20 comparability、#35 redaction 回归）。
- `run.mjs --validate --caseset v3` → ok，25 cases（11 L1 / 6 positive / 2 boundary / 6 negative），sha256 `cfb414103272897d5b0ca66568e1093073dd2e6aba5088364855bee2399ecf56`。
- `run.mjs --caseset v3 --label baseline-v5 --repeats 3 --require-clean` → **53/53 pass**：0 fail / 0 infra_error / 0 gaps / hard gates 4 项全 0；runner + loaded plugin 均 c87efec、gitClean true、loadedPluginMatchesRunner true；positive tokenValidRuns=18、tokenMissingRuns=0。positive totalTokens 2,928,218；mean 162,678.78；geomean 149,701.79；E2E p50 7,159ms / case-equal p50 7,703.5ms / p95 21,324ms；calls/success 5.83；chrome errors 1（example-domain r1 额外 chrome_eval → CAPABILITY_DISABLED 仍 pass）。
- 报告：[baseline-v5.md](evals/reports/baseline-v5.md) / [baseline-v5.json](evals/reports/baseline-v5.json)。raw runs 本地 gitignored。
- 环境修复（非仓库代码）：baseline-v5 首跑时 reviewer 留下的 5 个 extension 高风险开关为开，导致 capability-disabled 3 条变 APPROVAL_DENIED；已用 CUA 将 5 开关恢复 off 后重跑全过。

### 已运行并通过（2026-12-25）

- JS 语法：`ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --check` 覆盖 `index.js`、`lib/*.js`、`extension/background.js`、`extension/popup.js`；Python：`python3 -m py_compile` 覆盖 native host 与 setup 脚本；所有 JSON 合法。
- 扩展 ID 重算：`python3 scripts/setup_macos.py --print-id` → `dbifanpjngcfifjelbcmjhcebaajoklp`，与 `chrome://extensions` 加载的扩展一致；popup 出现。
- 单测：`test/snapshot-and-sites.test.mjs` → `SNAPSHOT_AND_SITES_OK`（origin 规范化、fs 限制、截断、ref 生成、startRef 单调）；`test/act-helpers.test.mjs` → `ACT_HELPERS_OK`（modifier 归一化/位掩码、key 映射、mutating 集合）；`test/m3-helpers.test.mjs` → `M3_HELPERS_OK`（CDP allow/deny、bounded JSON）；`test/bridge-roundtrip.test.mjs` → `HELLO_OK / STATE_GET_OK / POINTER_OK 600 / CAPABILITIES_OK / PENDING_CONNECTION_LOST_OK / NO_PENDING_REPLAY_OK / STOP_CLEANUP_OK`（含 hello 能力状态、capabilities 事件、连接断开 pending、拒绝后不重放与 callback）；`test/tab-queue.test.mjs` → `TAB_QUEUE_SERIAL_OK`（同 tab 串行、跨 tab 并发、失败后继续）。
- `scripts/setup_macos.py` 成功写入 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.deepseek.dsh_chrome.json`（300 bytes，allowed_origins 仅固定扩展 ID）。
- **真实 DSH 加载**：`plugin_manager install_bundle`（之后修订）→ `set_plugin include:dsh-chrome enabled=true` → `{"application":"applied","warnings":[]}`；`plugin_manager list_plugins` 中 `include:dsh-chrome` 已启用；工具列表出现 `chrome_tabs` / `chrome_snapshot` / `chrome_act` / `chrome_screenshot` / `chrome_history` / `chrome_eval` / `chrome_cdp`。
- **真实子 Agent 工具可见性**：启动 subagent `chrome-visibility-check`（未参与开发、只读检查）；其工具清单不含 `chrome_tabs` / `chrome_snapshot` / `chrome_act` / `chrome_screenshot`，返回 `VISIBLE: no` / `CHROME_TOOLS_ABSENT`，未调用任何浏览器工具。
- **真实 Chrome 桥接**：Chrome 159 从 `chrome://extensions` 加载 `extension/` 后扩展自动连接；通过工具调用 `chrome_tabs list` 返回真实 Chrome 标签页；`chrome_tabs create` 创建测试 tab；`claim/release/activate/group/mark/close` 均返回成功。
- **真实快照**：对约 `about:blank` 和本地 `http://127.0.0.1:59321/`（`test/fixtures/`，本地 http.server）执行 `chrome_snapshot`；`mode:"ax"` 返回含 `[eN] role name` 的压缩树，`mode:"text"` 返回可见文本；`maxChars:500` 时同时验证 AX 与 text 截断并出现 `truncated` 提示。debugger attach / `Accessibility.getFullAXTree` / `Runtime.evaluate` 实际走通。
- **storageDomain 持久化**：profile 生成 `~/.dsh/storages/dsh_chrome_bridge_074ab9a96b6cfb65.json`（0600）；读取/写入 state 成功，审计条目可见（包含 `chrome_tabs list/claim` 与 `chrome_snapshot` 的 origin/决策）。
- **Config schema**：`cordis_inspect Config.listConfigs entry="include:dsh-chrome"` 可见完整 JSON Schema与默认值（snapshot 12000/400、timeouts、approvalTimeoutMs 120000、audit、connection）；插件以默认配置成功激活。
- **Host 重载/扩展重载**：`set_plugin` 重新组合时 bridge 生成新 socket；通过 `chrome://extensions` 卡片“重新加载”重载扩展后立即连上新 bridge；旧 Agent 的内存 tab 归属失效（模型需重新 claim）。
- **M3 capability gate 真实验证（2026-12-25 第六轮，真实 Chrome + 真实 popup 点击）**：
  - 重载 Host 与扩展（含 `history.query`）后，扩展 popup 显示 `已连接（Connected）`，5 个能力开关均为 0。
  - 能力关闭时：`chrome_history {maxResults:5}`、`chrome_eval {expression:"1+1"}`、`chrome_cdp {method:"Runtime.evaluate", ...}` 均在 pre-execute 立即返回 `Chrome capability "<name>" is disabled...`（`CAPABILITY_DISABLED`），未到达审批/浏览器操作。
  - 用 CUA 在真实 popup 把「浏览历史」从 0 切到 1；Host 收到扩展 capabilities 事件后，`chrome_history {maxResults:0}` 不再返回 CAPABILITY_DISABLED，而是经过能力门后在参数校验返回 `maxResults must be a positive integer`（`INVALID_ARGS`）。把开关切回 0 后，`chrome_history {maxResults:5}` 又回到 `CAPABILITY_DISABLED`。
  - 该轮之后的 `never` 策略自动拒绝与 `ask` 策略允许路径见下；测试后开关已恢复全关。
- **M3 高风险真实审批（2026-12-25 第八轮，真实 DSH 审批卡 + CUA 点击）**：
  - approval policy=`never` 下，用真实 popup 打开 History 开关后调用 `chrome_history {maxResults:2}`：返回 `Error: The user declined this high-risk Chrome action.`，审计 `decision: deny, reasonCode: APPROVAL_DENIED`，未返回历史条目。
  - 切回 `ask` 后，真实 popup 打开 History：`chrome_history {query:"dsh", maxResults:2}` 弹出真实审批卡（标题「等待审批」、按钮「拒绝」「允许一次」）；子代理截图定位并点击「允许一次」后返回 2 条历史条目；审计 `chrome_history ... allow-once`。
  - 真实 popup 打开 JS evaluation：`chrome_eval {tabId:1718405461, expression:"1+1"}` 弹出审批卡，点击「允许一次」后返回 `2`，审计 `chrome_eval allow`。
  - 真实 popup 打开 Complete CDP：`chrome_cdp {method:"Network.getAllCookies"}` 在审批前即被拒绝：`CDP method not allowed: ... always blocked by the bridge policy`（`CDP_METHOD_NOT_ALLOWED`）；随后 `chrome_cdp {method:"Runtime.evaluate", params:{expression:"2+2", returnByValue:true}}` 点击「允许一次」后返回 `result.value=4`，审计 `chrome_cdp allow`。
  - 测试后所有能力开关已关闭，about:blank 测试 tab 已关闭，审计再次 clear-audit 为 0。
- **DSH 重启后自动重连（2026-12-25，用户已重启本会话宿主）**：
  - 重启后 Web GUI URL 变为 `http://127.0.0.1:60797`，`current.json` 指向新 socket 与新 DSH pid 22354；数秒内出现新 native host 进程，`chrome_tabs list` 正常列出用户原窗口 15 个 tabs，说明插件自动加载与扩展重连成功。
  - 重启前已清理为无 grant、无 owned tab；所以这次只验证了启动/重连，**没有**验证 grant 跨重启保留与旧 tab/ref 绑定作废。之后通过写回种子 grant + Host reload 进行 upload/download 验证（属于 profile storage 重读，不等同 DSH 进程重启）。
- **Chrome 重启（2026-12-25，SIGTERM 旧进程 + CUA 重启）**：
  - 在种子 grant 后、Host reload 并 claim 了 `controls.html` tab 1718405654（snapshot refs 建立）。`Cmd+Q` 未退出（Chrome 的确认退出设置）；改用 `kill -TERM 24910` 结束旧 Chrome。由 CUA `cua.getApp('com.google.Chrome')` 拉起新进程 25922，只出现新标签页；`chrome_tabs list` 返回 `No exposed tabs.`。
  - 用 Chrome 的“重新打开上次关闭的标签页”恢复后，页面得到**新 tabId 1718405771** 且 list 中无归属标记（旧 id 无法恢复）；`chrome_snapshot {tabId:1718405654}` 与未 claim 的 `{tabId:1718405771}` 都返回 `... is not owned by this Session`；`chrome_tabs claim 1718405771` 后 `chrome_snapshot` 成功且**没有再次弹站点授权**（种子 grant 仍有效）。证明 Chrome 重启后旧绑定作废、必须 re-list/re-claim，grant 保留。
  - 未验证 `browserId` 在 Chrome 重启后保持不变（未读 chrome.storage.local），也未测试重启时有写入在途；同 tab 并发测试后另记。
- **带状态 DSH 重启（2026-12-25，最终 S6）**：
  - Chrome 重启验收后保留了 `http://127.0.0.1:59321` 的 seed grant 与已 claim 的 tab 1718405771。用户再次重启 DSH（Web GUI `http://127.0.0.1:50441`，new socket `b8c302fc…`，pid 26386）后：
    - `chrome_snapshot {tabId:1718405771}` 先返回 `Tab 1718405771 is not owned by this Session...`（旧绑定已清空，不能直接用旧会话权限）；
    - `chrome_tabs list` 显示该 tab 仍存在但无 owned 标记；`chrome_tabs claim 1718405771` 成功后 `chrome_snapshot` 成功，**没有再次弹站点授权**（seed grant 跨 DSH 重启保留）；
    - state 文件在重启前后都含 `siteGrants['http://127.0.0.1:59321']`。
  - 这补齐了 S6 的 grant 跨 DSH 重启保留 + 旧 tab/ref 绑定作废 + re-list/re-claim；之后已清理相关测试状态。
- **写不重放单测（2026-12-25）**：
  - 扩展 `test/bridge-roundtrip.test.mjs`：让 `state.get` 在断连时 pending，确认 reject `CONNECTION_LOST`；随后启动新的 native host/连接并发 `bridge.hello`，等待 150ms 后断言新连接上 Host 重放请求数为 0（仅收到 hello 响应，无自动重发）。输出新增 `NO_PENDING_REPLAY_OK`；`BridgeServer.request` 没有重试队列，失败 pending 进入 reject 而不重发。
  - 这是 transport/lifecycle 层验证（pending request 是只读 `state.get`）；没有端到端模拟「写入已发到页面但响应在断连时丢失」的极端场景。
- **M3 `chrome_upload` / `chrome_download` 真实验收（2026-12-25，真实 Chrome + 真实 DSH 审批）**：
  - `chrome_upload`：种子 grant 后，在真实 popup 打开 Upload 开关；`upload.html` snapshot 得 `e3 button "Upload file"`（file input）；`chrome_upload {tabId:1718405467, ref:"e3", files:["/Users/suriel/Project/dsh-plugin-build/dsh-chrome/test/fixtures/upload-sample.txt"]}` 弹出审批卡（卡内显示完整绝对路径），点击「允许一次」后返回 `Uploaded 1 file(s)`；随后 text snapshot 为 `Upload test page selected:upload-sample.txt`，证明 `DOM.setFileInputFiles` 真实触发页面 change。
  - `chrome_download` 首版 `action:"arm"` 试图用 CDP `Page.setDownloadBehavior` 违反 Chrome 159 限制：审批通过后报 `{"code":-32000,"message":"Cannot not access browser-level commands"}`。因此改为 **Chrome `downloads.download` 先写默认下载目录，完成后 Host `fs.rename` 到 `$DSH_HOME/chrome-bridge/downloads/`**；目标目录仍固定由 Host 决定，`name` 只接受纯文件名（`../escape.txt` 被 `INVALID_ARGS` 拒绝）。
  - 重新加载 Host/扩展后，真实 popup 打开 Download 开关；`chrome_download {action:"download", url:"http://127.0.0.1:59321/upload-sample.txt", name:"download-sample.txt"}` 经审批（审计 `allow-once`）后返回 `Downloaded into managed directory: ~/.dsh/chrome-bridge/downloads/download-sample.txt (44 bytes)`；读取文件内容与 fixture 一致。测试后已删除该临时下载文件、关闭所有测试 tab/窗口、停止 fixture server、重置 grant/audit、关闭全部能力开关；`chrome_download list` 尚未独立调用验证。
- **M2 `chrome_act` 真实 Chrome 回环（2026-12-25 第二轮，fixture + 本地 http.server + 测试种子 grant）**：
  - `type` clear「Alice」→ snapshot `textbox "Name" = "Alice"`；`click e19` → text 模式出现 `Hello, Alice`；type 后旧 ref `e7` 立即 `STALE_REF`；新快照 refs 从 e12…、下一次 e24…（单调，不重用）。
  - `select e4 ["green"]` → `selected:["green"]`，页面 text `color:green`；`type e24 clear:true "Bob"` + `key Enter` → 页面 text `enter:Bob`。
  - `wait {ms:50}`、`wait {for:"Bottom marker"}`（matched true）、`scroll {deltaY:800}` / `-10000` 均成功。
  - `reload` 重置表单状态；`navigate .../second.html` → title「Second page」；`back` → controls 页；`forward` → second 页；`navigate chrome://settings` 在 pre-execute 被 `TAB_RESTRICTED` 拒绝（未导航）；省略 tabId 的 `wait` 使用 Session active tab。
  - `chrome_screenshot` viewport 与 `fullPage:true` 均返回 DSH ImageBlock 附件（实测 2925×1433、全页 1777×2359，预览可见内容且含 Bottom marker）；审计记录显示 `act.*`/`screenshot` 的 allow/deny。
  - turn-stopping 清理已通过跨轮实测（见下）；同 tab 写入队列已实现、单次烟测通过但未做并发发射测试；`navigate` 目标新 origin 的拒/批准路径同样需用户在场验证（本轮继续用测试种子 grant）。
- **S6 断连/2s 重试/旧绑定作废（2026-12-25 第三轮，真实 Chrome）**：
  - 测试前通过 `chrome_tabs create` 创建 about:blank（tabId 1718405417，归属当前 Session）；`kill -TERM` native host PID 85445 后约 3s 出现新 host PID 85475（扩展 2s quick retry 生效）。
  - 重连后 `chrome_tabs list` 仍列出该 tab 但不再显示归属（Host 的 `onConnectionClosed` 已清空 Session tab/ref 绑定）；随后 `chrome_tabs claim` 成功、`chrome_act wait {ms:5}` 成功，证明 fail-closed 后重新 list/claim 可用。
- **turn-stopping 跨轮清理（2026-12-25 第五轮，真实 Chrome）**：
  - 上一回合在新窗口 18937 创建三个 about:blank：A 起 `1718405438`（created 未标记）、B `1718405442`（created + `mark deliverable`）、C `1718405445`（release 后 claim，模拟用户 tab）。
  - 本回合 `chrome_tabs list`：A 已不在列表（turn-stopping 自动关闭）；B 仍在且仍带 `* ... [owned by this Session]`（mark 保留）；C 仍在但无归属（claimed 用户 tab 只释放控制不关闭）。
  - 随后手动 close B、claim+close C，并关闭测试窗口 18937；用户原窗口 15 个标签页保持，未受影响。
- **click 目标预检 + S3 策略分支（2026-12-25 第四轮，真实 Chrome + 测试状态种子）**：
  - `click` button（e7）→ `Hello, guest`；新快照后 `click` anchor `Go to page 2`（e19）经 anchor `href` 预检后导航到 `.../second.html`（「Second page」），结果 URL/标题正确。
  - 种子 `blockedOrigins=["http://127.0.0.1:59321"]` 并重载后，`chrome_snapshot` 立即返回 `Error: Site ... is blocked by /chrome-sites.`（未出现授权停留）；审计记录 `decision: deny, reasonCode: POLICY_BLOCKED`。
  - 种子 `allowAllSites=true`、无逐站点 grant 并重载后，`chrome_snapshot` 直接成功；说明 `Allow for all sites` 的放行分支生效。测试后已清除。
- **M1/M2 真 UI 自动验收（2026-12-25 第七轮，CUA 操作真实 DSH 窗口 + 子代理点击授权卡）**：
  - 授权卡显示标题 `Chrome site access`、问题 `Allow DSH Chrome tools to access http://127.0.0.1:59321?`、四个精确选项 `Allow once` / `Allow for this site` / `Allow for all sites` / `Decline`，90+ 秒倒计时，`detail` 说明 `Allow for all sites` 是 elevated risk；选项是单选行 + 「提交」按钮（截图证据 `dc5ccc…` 等）。
  - **Allow once**：子代理点选第 1 项提交后，`chrome_snapshot` 成功并返回页面；审计 `decision: allow-once`；`siteGrants` 仍为空。下一调用再次需要授权（后续一次调用被提交为 `allow-all`，证明前一次没有持久放行）。
  - **Decline**：第二次用 screenshot 坐标精确选中 `Decline`（确认高亮）、提交后，`chrome_snapshot` 返回 `Error: The user declined Chrome access to http://127.0.0.1:59321.`；审计 `deny / SITE_NOT_AUTHORIZED`，无 grant。
  - **Allow for this site**：选中第 2 项确认后提交，snapshot 成功；审计 `allow-site`，`siteGrants` 出现 `http://127.0.0.1:59321`；同一 tab 再 snapshot 直接返回、不再弹卡。
  - **Allow for all sites**：一次自动化点击失误实际提交了 `Allow for all sites`（并非计划选项）；审计 `allow-all`、`allowAllSites=true`、snapshot 成功。这验证了 all-sites 放行路径；随后 `/chrome-sites revoke-all` 后 `allowAllSites=false`，再 snapshot 又弹卡。
  - **`/chrome-sites` 真实输入**（在 DSH 输入框逐条发送并观察命令结果）：`list`（空状态与有 grant 后 `site grants (1): http://127.0.0.1:59321 allow for all sites: no ...` 均正确）；`block` → `Blocked origin: http://127.0.0.1:59321` 且存储 `blockedOrigins` 含该 origin；`unblock` 清空；`revoke` 后 `siteGrants` 清空；`revoke-all` 关闭 all-sites；`clear-audit` → `Cleared Chrome bridge audit entries.` 且 state audit=0；非法 `block chrome://settings` 返回 `origin must be http(s): chrome://settings` + 用法。
  - **approval policy=`never` 的真实拒绝**：在真实 popup 把 History 开关切到 1 后，`chrome_history {maxResults:2}` 返回 `Error: The user declined this high-risk Chrome action.`；审计 `decision: deny, reasonCode: APPROVAL_DENIED`；未返回任何历史条目。随后开关切回 0。
- **最终验收（2026-12-25，Stage→Usable）**：
  - 跳过：真实 `Chrome site access` 卡上由子代理点击「跳过」→ `chrome_snapshot` 返回 `Error: No valid site-access choice was made for http://127.0.0.1:59321.`，不返回正文（`SITE_NOT_AUTHORIZED`）。
  - 超时：`chrome_eval` 的审批「允许一次」已点，但后续站点授权卡无回答；约 120s 后返回 `Error: Chrome site authorization was not given: user question timed out before the user answered`，审计 `eval deny SITE_NOT_AUTHORIZED`，未执行 eval。
  - 第二个 DSH Session（左侧新建「执行一次隔离的标签页检查」）：它 `chrome_tabs list` 后对原 Session 所有的 tab `1718405783` 调 `chrome_snapshot` → `Error: Tab 1718405783 is not owned by this Session. Use chrome_tabs claim/create first.`；切回原 Session 后该 tab 的 `chrome_snapshot` 仍成功（ownership 未被抢走）。
  - `chrome_eval {expression:"new Promise(resolve => setTimeout(() => resolve(7), 30))", awaitPromise:true}` 审批后返回 `7`；`chrome_cdp {method:"DOM.getDocument", params:{depth:1}}` 审批后返回文档节点（root nodeName `#document`）；`chrome_download {action:"list"}` 审批后列回测试文件 `final-list-test.txt (25 bytes)`。
  - 队列抽到 `lib/queue.js`；新 `test/tab-queue.test.mjs` 用同时启动的 Promise 断言同 tab 不重叠（`maxActive=2` 时仅来自不同 tab）、跨 tab 并行、失败后继续 → `TAB_QUEUE_SERIAL_OK`。
  - 验收后清理：`final-list-test.txt` 删除，state 清空 reload（`siteGrants={}`、`blockedOrigins=[]`、`allowAllSites=false`、`audit=0`），5 个能力开关全关，测试 tab 关闭，fixture server 停止；Chrome 窗口 19503 留有用户的 DeepSeek 两个标签页（未动）；新建的隔离验收 Session 留在 DSH 侧栏。

- **Review issue 修复（2026-12-26，GitHub #2–#7；新分支 `feat/dsh-chrome-evaluation-2`）**：
  - #2：根 `.gitignore` 加 `**/evals/runs/` → `git check-ignore -v dsh-chrome/evals/runs/smoke-01/trace.json` 命中 `.gitignore:40:**/evals/runs/`（rc=0）。
  - #3/#4：`METRICS.md` cost 主指标改为 paired positive token ratio（正向、双方均 pass、case 等权几何均值）；`BASELINE.md` 正式 8 条 L2/L3 中至少 2 条权限边界（`POLICY_BLOCKED`、`CAPABILITY_DISABLED`），保留单独人工授权 gate。
  - #5：`lib/lifecycle.js` 把 `systemPrompt.section` 的 disposer 接入 `ctx.effect`；`test/lifecycle-contract.test.mjs` → `LIFECYCLE_CONTRACT_OK`（挂载后卸载 section 不残留，且入口不再裸调）。
  - #6：`lib/bridge.js` 在 Host 发送前拒绝 >1 MiB Host→Chrome 请求 → `FRAME_TOO_LARGE`，不写 native port；`test/bridge-roundtrip.test.mjs` 新增 `FRAME_TOO_LARGE_OK` 并检查连接保持；规格/README 已记录分片未实现。
  - 当轮验证：`test/*.test.mjs` 全 6 个文件通过（含新 lifecycle/帧守卫）；`plugin_manager set_plugin include:dsh-chrome false→true` → `application: applied`、`warnings: []`。

- **Review wave 2 修复（2026-12-26，GitHub #8–#13）**：
  - #8：`BridgeServer.request` 支持 `waitForConnectionMs` 有界等待；`index.js` 把首次 chrome_* 请求等 `bridge.hello` 的时间设为 `connection.initialRetryDelayMs × initialRetryCount`（eval profile 计划 2000×20=40s）；扩展断连后的 2s quick retry 从 1 次增至 15 次。`test/bridge-roundtrip.test.mjs` 新 `CONNECTION_WAIT_OK`（无扩展等待 120ms 后仍 NOT_CONNECTED）。
  - #9：RUNNER 改为按 `SiteStore` 的 `sha256(profileContext.dir).slice(0,16)` 精确读 eval profile 文件（当前 `dsh-chrome-eval` → `2bbb8f95413340c0`），不用通配符、不碰 desktop 文件；首跑初始化规则写明。
  - #10：RUNNER/case schema 改：`setup.startUrl` 只拼进 prompt（不预建 Tab）；L3 assertions 用 trace 冻结证据（最后 chrome_snapshot url/title/text 等），不读活页；超时 Tab 用 trace tabId + macOS Chrome AppleScript 清理；`kind:"script"` 改走 Node ESM 脚本/test 模块（不 spawn headless，tokens=0）。
  - #11：audit 新增 `autoDenied:true` 区分无 UI 自动拒绝；`site_auth_decisions` 只取 `origin` 非空记录（排除 chrome_history/download 的 allow-once 误双计），`auto_denied_site_auth` 不计 human_interaction_count。
  - #12：baseline 锁定为 review 修复完成后的 feature commit（不再写 main 06b9de9）；`permission_boundary`（2 条）与 `positive_browser_execution`（6 条）、negative、script 分桶，只有 positive 桶进入 20% token/E2E 目标。
  - #13：`releaseTab` 集中 best-effort `debugger.detach`，`onAgentDisposed` 走同一路径；extension `onPortDisconnect` / 用户 Cancel 调用 `detachAllAttachedTabs()`；新增 `test/debugger-lifecycle-contract.test.mjs` → `DEBUGGER_LIFECYCLE_CONTRACT_OK`。
  - 验证：`test/*.test.mjs` 全 7 个文件通过（新增 debugger lifecycle）；上述 7 个 test 文件 + `--check index.js lib/bridge.js lib/store.js extension/background.js`。`plugin_manager set_plugin include:dsh-chrome false→true` → applied、warnings=[]（本轮之后）；**Chrome 扩展代码尚未在 chrome://extensions 重新加载**，quick retry / onPortDisconnect detach 需在下一轮真实 smoke 前 reload 扩展验证。

- **Review wave 3 修复（2026-12-26，GitHub #8 follow-up / #14–#16）**：
  - #8 follow-up：`initialRetryCount` schema 上限 10→60，允许 eval profile 2000×20=40s；`checkHighRiskCapability` 冷启动先等待 hello；`request()` 只在**本进程从未连过**时套用 40s 等待（`bridgeConnectedOnce`），`releaseTab` detach 显式 `waitForConnectionMs:0`，轮询 timer `.unref?.()`。
  - #14：新增 `lib/presentation.js`；`chrome_snapshot / chrome_act / chrome_tabs / chrome_download / chrome_screenshot` 增加 `output.presentationMeta`，让 `tool/result.data.meta` 持久化 url/title/mode/truncated/tabs/download 等字段（不发给模型、不增 token）；`test/presentation-meta.test.mjs` → `PRESENTATION_META_OK`；RUNNER 的对齐到 `data.meta`。
  - #15：RUNNER/storage 规格修正：磁盘封套 `{unit:{name,version}, global:<state>, tables:{}}`；state 内 siteGrants 是 `{origin:{createdAt,lastUsedAt}}` map，allowAllSites 是 boolean；不允许把裸 state 写为 JSON 根节点。§9.1 同步修正。
  - #16：`site_auth_decisions` 的 deny 仅限 `reasonCode === 'SITE_NOT_AUTHORIZED'` 且 `autoDenied !== true`（排除 POLICY_BLOCKED/STALE_REF 等）；`userQuestions.ask` catch 中 `NO_PROVIDER / DELEGATED_CALLER / CALLER_NOT_LIVE` 写 `autoDenied:true`；新增 `test/site-auth-auto-denied.test.mjs` → `SITE_AUTH_AUTO_DENIED_OK`。
  - 验证：`test/*.test.mjs` 全 9 个文件通过；`--check` 通过；`plugin_manager set_plugin include:dsh-chrome false→true` → applied, warnings=[]。Chrome 扩展 reload 仍未做（待 smoke）。

- **评估实现第一轮 smoke（2026-12-26）**：
  - 新建 20 条 cases + `casesets/v1.json`（8 L1 / 6 positive / 2 boundary / 4 negative）和 `evals/runner/{run,trace,report}.mjs`；`run.mjs --validate` → 20 条、四桶数量正确。
  - 本机建立 `$DSH_HOME/profiles/dsh-chrome-eval`（headless 模板 + `dsh plugin --profile ... add link:...dsh-chrome`），配 `.dsh/profiles/dsh-chrome-eval` 的本地 eval overlay（runner 传 `--patch evals/runner/eval-profile.patch.yml`，启用保存登录；无 secret in repo）。
  - `run.mjs --caseset v1 --label smoke-all` → **20/20 pass**（8 L1、6 positive、2 boundary、4 negative），28 条 assertion 全过，0 dataQualityGaps；12 条 agent trace 中 `NOT_CONNECTED` 命中 0。报告：[smoke-all.md](evals/reports/smoke-all.md)。
  - 全量 smoke 首次运行结束后发现 Node 进程被 fixture 的 keep-alive 连接挂住（20 个 run 结果已写入）；`run.mjs` finally 加 `fixture.closeAllConnections()` / close 等待后，单 case 复跑 11s 正常退出。修改断言（example.com 已本地化文本）后重跑该 case pass，再整轮 smoke-all 20/20。
  - 运行期间 desktop `include:dsh-chrome` 临时禁用，结束后已恢复；state file/lock 已清理，stateExisted=false 时删除临时 eval state。
  - 仍需在做正式 baseline 前在 `chrome://extensions` reload 扩展（wave2/3 的 quick retry / detach 代码尚未实际 reload）；本次 smoke 成功说明 host 有界等待 + 30s alarm 已足以覆盖 cold start。

- **正式 44-run baseline（2026-12-26，commit `db04073` / caseset v1）**：
  - Chrome 扩展已在 `chrome://extensions` 用 DSH Chrome Bridge 的「重新加载」按钮 reload（页面显示启用=1；`chrome_tabs list` 成功）；实跑前 desktop `include:dsh-chrome` 临时禁用，结束后已恢复。state/lock 已清理、退出正常。
  - `run.mjs --caseset v1 --label baseline --repeats 3` → **44/44 pass**（8 L1 + 18 positive + 6 boundary + 12 negative），84 assertions 全过，dataQualityGaps 0；36 条 agent trace 中 NOT_CONNECTED 0；approval_asked 0。
  - positive 18 runs 总 tokens 3,109,033（mean 172,724）；chrome_tool_calls_per_success=112/18=6.22；baseline 跨 case e2e p50=8,926ms（per-case medians 后取中位）；`uiSubagentCount=0`、`duplicateCalls=0`。详见 [evals/reports/baseline.md](evals/reports/baseline.md) 与 [BASELINE.md](evals/BASELINE.md)。
  - 04 permission hard-gate 摘要已补齐（trace+audit join backfill）：`unauthorized_success=0 / denied_side_effect=0 / grant_mismatch=0 / approval_bypass=0`；`site_auth_prompt_choices=0`。audit deny 仍仅 3× POLICY_BLOCKED + 4× CAPABILITY_DISABLED；详见 baseline.md 的 Permission hard gates 段。

- **Review wave 4 修复 + baseline-v2（2026-12-26，commit f274d48）**：
  - `run.mjs --caseset v2 --label baseline-v2 --repeats 3 --require-clean` → **53/53 pass**（11 L1 + 18 positive + 6 boundary + 18 negative），`dataQualityGaps=0`，hard gate 4 项全 0；provenance: runner/loaded plugin commit 均 f274d48，gitClean true，loadedPluginMatchesRunner true。
  - #17 实测：baseline-v2 `agent-permission-blocked` 3 条都在 `chrome_tabs create` 返回 `POLICY_BLOCKED`；r1/r2 只调用 create，r3 先 list 再 create；audit 中 tabs.create deny origin=http://127.0.0.1:59321 reasonCode=POLICY_BLOCKED，没有任何页面读取/快照。`chrome_tabs create about:blank` 保持不要求站点 grant。
  - #23 实测：`baseline-v2` XHS 3/3 pass，最后快照有 AX 或 text 模式；新断言从 AX link 或 final 引用的文本条目与快照交叉校验，空/加载/只复述搜索词/标题不匹配反例由 `test/eval-trace.test.mjs` 覆盖。
  - #19/#24：新增 L1 `test/eval-trace.test.mjs`，含非 Chrome 错误过滤、两层后代 session token（main/descendants/total）、cua_run_code UI 子会话识别、manual decline/auto denied 等；11/11 `test/*.test.mjs` 全通过，`run.mjs --validate --caseset v2` 通过（manifest sha256 961ddaed…）。
  - #20：报告 `evals/reports/baseline-v2.{md,json}` 含 caseset/commit/gitClean/model/provenance、runs[] 回查、分桶和 paired 字段；相同 label 默认选最新 batch。infra_error 重试与 SIGTERM cleanup 尚未实现（issue 留开）。

- **Review follow-up + baseline-v3（2026-12-26，commit 0a4658a）**：
  - `run.mjs --caseset v2 --label baseline-v3 --repeats 3 --require-clean` → **53/53 pass**（11 L1 + 18 positive + 6 boundary + 18 negative），0 gaps、hard gates 0；runner/loaded plugin 均 0a4658a 且 clean。
  - 11 个 `test/*.test.mjs` 全通过：`send` 读/写断连测试（`WRITE_RESPONSE_LOST_OK`/`WRITE_NO_REPLAY_OK`）、snapshot 截断原因、tab create auth、eval trace、tab queue source contract、download meta 等。
  - baseline-v3 数值：positive totalTokens 2,719,028；geomean 141,525.28；case-equal E2E p50 7,822.5ms；pooled p50 7,941ms；p95 23,565ms；calls/success 5.44；chrome errors 0；uiSubagent 0；humanInteraction 0。
  - 未覆盖：#18 isError-before-effect 侧效应及下载目录直接观测；#28 双 origin 实际浏览器回归；#29 真实并发动作回归；#31 真实 Chrome 下载记录一致性；#27 独立人工验收。未冒认这些为已验。
### 未验证 / 限制（写入 STATUS 以免误报）

- **四选项正常路径、跳过、120s 超时已实测**（见上）；无 answerer 与 `custom` 回答未实测；`/chrome-sites` 的命令解析与输出已在真实 DSH 输入框逐条执行。guard 是同步 `ctx.tools.guard()`（DSH 文档：guard 只能拒绝且与监听顺序无关），未做对抗性插件注入。
- **S6 已知限制**：Chrome/带状态 DSH 重启、native host kill/2s 重连、旧绑定作废、grant 保留、pending `CONNECTION_LOST`、`NO_PENDING_REPLAY_OK` 均已实测；但同 tab 的**队列逻辑**并发单测通过，而通过 DSH 工具框架同时发射两个真实 `chrome_act` 仍未能形成并发（同轮多工具调用被框架顺序执行，约 2.4s 间隔）；`browserId` 跨 Chrome 重启保持未读 chrome.storage.local 验证；「写入已发出但响应在断连时丢失」的端到端极端场景未做。
- **M3 已验证后的剩余边界**：五件套主路径、`chrome_download list`、`chrome_eval` awaitPromise、`chrome_cdp DOM.getDocument` 已实测；`chrome_download` 先经用户默认下载目录再移入管理目录，Chrome 下载记录可能保留原临时路径（未 erase）；更多 CDP 白名单命令、`sessionId` 路径、Config 覆盖值未逐一实测。`agent/turn-stopping` 清理已跨轮实测；同 tab 队列并发单测见上。
- **已知边界**：显式 navigate/back/forward 与 click 的 anchor `href` 已在动作前预检目标 origin；只由页面 JS 触发的跨 origin 跳转尚未预解析（新 origin 在下次 snapshot/act 前重新授权，当前不会自动返回正文）。`wait.for` 是对标题/可见文本的文本匹配（规格未细化）。
- **Config 的覆盖值**未实际通过 loader settings 改写验证；只验证了默认 schema 加载（插件能激活）和参数路径（`maxChars` 传入有效）。
- `zod` 依赖：本地 checkout 通过 pnpm link 安装时无法解析独立 `node_modules` 中的 `zod`（`ERR_MODULE_NOT_FOUND`）；已移除 zod 依赖，改用 `storageDomain` + 本地 schema-shaped validator（store.js 注释说明）。若未来发布为 registry 包可再评估恢复 zod 类型。
- Chrome 侧自动测试来源是 CUA 实际加载扩展（本机 Chrome）；前几轮测试曾用新建窗口，末轮 Chrome 重启由用户发起且未恢复此前 15 tabs；我们没有主动导航/关闭用户原有 tabs。
