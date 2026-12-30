# 评估 Runner 与 trace 采集契约

> 2026-12-26 定稿，对应 wayfinder 票「评估运行器与 trace 采集契约」。指标见 [METRICS.md](METRICS.md)，baseline 矩阵见 [BASELINE.md](BASELINE.md)。

## 运行方式（06 决策）

- 用 **`@deepseek-ai/dsh-headless`** 的 one-shot `--json` 流创建干净 Session、提交单条 prompt；每次 invoke 是一个 **run**。不使用手工 Web Session 作为批量 runner。
- 专用本地 profile：`$DSH_HOME/profiles/dsh-chrome-eval`，从 shipped `headless` 模板初始化，通过 `dsh plugin --profile ...`（或正式 CLI）加载 `dsh-chrome`。不在 repo 中保存 profile、凭据或 API key。
- 为使 headless 使用当前已有登录，在**本地 eval profile 的 overlay** 里启用官方文档的三行（不复制 secret）：`credentials`、`authorization`、`deepseek-account` disabled: false；model 对齐 desktop：`provider: deepseek-account`、`model: deepseek-flash`、`reasoningEffort: max`。
- 单桥约束：同一 `DSH_HOME` 只能有一个 active bridge。跑批量前由操作者临时 `set_plugin include:dsh-chrome enabled=false`（当前桌面 Session），跑完恢复 true。runner preflight 发现 live socket / current.json 就直接退出，不能抢 socket。
- **冷启动握手（review #8）**：每次新 headless 进程都会新建 bridge；首个 `chrome_*` request 先有界等待扩展 `bridge.hello`，等待窗 = `connection.initialRetryDelayMs × connection.initialRetryCount`（eval profile 设 2000 × 20 = 40s）。扩展断连后的 2s quick retry 从 1 次延长到 15 次（约 30s），30s alarm 做兜底。**连续 one-shot smoke 的首轮 `chrome_tabs list` 不得以 `NOT_CONNECTED` 假失败。**
- headless 没有 live approval-response 通道：正式自动 runs 统一 `--approval-policy never` + 按 case 预置需要的 siteGrants；需要人回答的站点授权/拒绝/高风险审批卡是单独的人工 gate，不进 63-run 自动聚合。权限边界 case 用 `POLICY_BLOCKED` / `CAPABILITY_DISABLED`，不依赖审批卡。
- 执行顺序：固定 case 顺序，**串行**（全局锁 `evals/runs/.runner.lock`）；不并发，防止 Chrome/bridge state 互相污染。

## 入口与依赖

- 位置：`dsh-chrome/evals/runner/*.mjs`（Node ESM，>=22.19）。只用 Node 内建库：`zlib.zstdDecompressSync`、`child_process`、`fs`。
- 新版评测覆盖层 `eval-profile.patch.yml` 只对本次 headless 进程停用可选的 `agentmemory` 和 `agentmemory-hooks`。DSH 的全局补丁也会进入独立评测 profile。每次 Agent 在请求记录落盘后打印 `REQUEST_CONTEXT`，在本地 `metadata.json` 保存工具总数、MCP 工具数和含缓存的首轮输入。缺证显示 null。检测到额外 MCP 工具时警告，保留样本。先核对 smoke 日志与实际 `toolSettings`，不同配置不作成本归因。见[历史差异](experiments/form-v2/README.md)。
- 从 `dsh-chrome/` 运行。当前用例集为 v31，`2a8f071` 使用 `baseline-v32`，#116 和 #113 优化候选另用 `candidate-v32`。先按[评测入口](README.md) 运行 `--installed-dsh` 隔离检查，然后在新会话用 `plugin_manager list_bundles` 确认无 `incompatible-version`，用 `list_plugins` 确认存在 `include:dsh-chrome`。评测 profile 的插件路径须与待测检出目录一致。若 stderr 有 `skipping profile bundle "dsh-chrome"` 或小红书 smoke 未调用 Chrome 工具，不进入正式批次。
  - `run.mjs --caseset v31 --label candidate-v32 --repeats 3 --require-clean` 在干净的待测提交上跑正式批次。
  - `run.mjs --case agent-fixture-cursor --caseset v31 --label smoke-cursor-v31-perf --require-clean` 验证认领和游标续读。
  - `run.mjs --case agent-web-xhs-xinzhongshi --caseset v31 --label smoke-xhs-v31-perf --require-clean` 单独检查小红书用例，结果不计分。
  - `report.mjs --label candidate-v32` 生成本轮候选报告。按[归档协议](BASELINE.md#记录与复核)保留 JSON 与 Markdown，核对 `batchId`、`toolSettings` 和会话映射。候选也按批次号保存独立单批报告。基线和候选均已实测后执行[正式配对检查](README.md#正式配对检查)。`report.mjs --label candidate --baseline baseline-v32` 仅用于查看汇总比值。
- 本机 Node 的调用方式：`ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs ...`。
- [PR #98](https://github.com/surielzhou/dsh-plugin-build/pull/98) 使用 [STATUS 所列候选](../STATUS.md#verification) 采集正式基线、form-v7 C/D 和独立 `mixed`、`interaction`。核对 `runnerCommit`、`loadedPluginCommit`、清洁状态、实际工具定义及[驱动指纹](FORM-BENCHMARK.md#复测步骤)。C 显式关闭批量，D 使用默认配置。仅 A/B 历史对照允许加载指定的旧插件。
- `node test/host-actions.test.mjs --blind-only` 使用模拟传输、权限和审批响应，验证批准参数、拒绝路径及跳转时序。`node test/form-e2e.mjs --blind` 使用独立临时 Chrome 和回环页。两项均不写正式 Agent 会话。DSH 任务授权范围及真实审批卡的展示与交互另按[人工验收](MANUAL-ACCEPTANCE.md)记录。
- 单 run 的进程调用（示意，最终参数固定在 runner config）：
  `dsh --profile dsh-chrome-eval --json --approval-policy never - < prompt.txt > raw/stdout.ndjson 2> raw/stderr.log`
  `--json` 的 `session` 事件给出 `sessionId`；`--json` 只是投影，**持久 Session 日志才是事实来源**。

## 一个 run 的采集步骤

1. 创建 `evals/runs/<run-id>/`，按 label、case、轮次、UTC 时间和 PID 区分各次运行。记录 `batchId`、提交、用例集哈希和本次尝试号，结束后补齐实测配置。
   - 逐条读取 DSH 会话中的 `request/header`、预设、权限模式、沙箱和审批策略。`toolSettings` 只保存权限配置和按工具名排序的工具参数定义的 SHA-256，不写入原始定义。会话缺证据或首个请求后发生配置切换时（包括最后一次请求之后的变更及切换后恢复）标注 `runtime_metadata_unavailable`，禁止正式配对。
   - Chrome 扩展的五个实时开关不在该摘要内。dsh 须另行确认并记录其状态，自动矩阵要求全关。
   - 成本配对逐条核对 Agent 的 `provenance`。`loadedPluginMatchesRunner` 必须为 `true`，runner 和加载插件的提交必须与该条 summary 的提交一致，两边工作树都须干净。缺少证据记 `provenance_missing`，冲突记 `loaded_plugin_mismatch` 或 `git_not_clean`，对应批次不输出配对比例。
2. 保存当前 dsh-chrome state 快照，按 case `setup` 复位 siteGrants / allowAllSites / blockedOrigins / tabs；pilot 的 5 个 capability switches 默认全关（需要开开关的 case 是人工 gate，63 次自动运行不带）。跑完恢复原 state。
   - **评估 profile 的 state 文件不能用通配符（review #9）**：`SiteStore` 的 key 是 `sha256(<profileContext.dir>).slice(0,16)`。runner 必须用 `dsh-chrome-eval` profile 的规范化绝对路径算出同一个 suffix（当前机器上该路径 → `2bbb8f95413340c0`），只读写 `$DSH_HOME/storages/dsh_chrome_bridge_<suffix>.json`；不能碰 desktop 的 `...074ab9a96b6cfb65.json`。preflight 打印目标 hash。
   - **磁盘封套不能写成裸 state（review #15）**：`storageDomain` 落盘是 `{ "unit": { "name": "dsh_chrome_bridge_<suffix>", "version": 1 }, "global": <state>, "tables": {} }`，其中 `<state>` 才是 `{ version:1, siteGrants:{<origin>:{createdAt,lastUsedAt}}, allowAllSites:false, blockedOrigins:[], audit:[] }`。runner 的初始化/复位 helper 必须写这一层封套（或打开同一 storageDomain 写入），不能把内层 state 当 JSON 根节点；每次 run 后检查日志无 `profile state unavailable; using memory only`，并读回确认 `global.siteGrants`/`global.audit` 持久化成功（否则 `infra_error`）。
   - **startUrl / tab 生命周期（review #10）**：`setup.startUrl` 不是预建 Tab；runner 把 `Start URL: <url>\n\n` 作为同一 user prompt 的前缀（或多条 prompt 字段合成一条），让模型自己 `chrome_tabs create`/导航。`onTurnStopping` 会关闭未 mark 的自建 Tab（这是正常的，L3 不再读活页）；若 turn 没走到 `turn-stopping` 就被 300s SIGTERM，runner 用 trace 里本 run 的 `chrome_tabs create` tabId 记录 + macOS Chrome AppleScript 清理该 run 的自建 tab，若首次或重试清理失败，立即停批并保留首个 `.cleanup-leak.json`。后续 Agent 批次在 preflight 拦截，直至操作者核实已清理并移除标记。
3. spawn headless；按 case `timeoutMs` 计（agent 300s、script 60s），超时先 SIGTERM，再记 `TIMEOUT`（按 04 口径算 fail）。调度和正式配对回放共用 `canRetryInfra`。仅首次纯基础设施缺口可重试一次，保留原件和父子关系。没有可评估的会话或 trace 时要求无断言和权限判定。仅状态落盘异常时，须断言通过、权限计数全零、审计完整且可比较状态。超时、清理泄漏、已有断言或权限失败都保留首次结果。
4. 进程结束后，从 `--json` 的 `session` / `final` 事件取 `sessionId`，按该 id 在 `$DSH_HOME/sessions/*/<sessionId>/session.v4.jsonl.zstd` 定位 trace（不靠猜 cwd slug）。**zstd 原始文件复制到 `raw/`** 后再解压解析；原文件丢失/解压失败 → `dataQualityGaps` + `infra_error`，不得把缺失指标当 0。
5. `raw/audit.jsonl`：从 **eval profile 的精确 state 文件**（第 2 步的 hash 路径）`global.audit` 筛出本次 `sessionId` 且在 run 时间窗内的条目；同时保留 run 前的审计基线以便证明筛选未吞记录。
6. join：trace 的 `tool/call.data.callId` ↔ audit `callId`，并校验两边 `sessionId`；未匹配 → `missing_audit` / `orphan_audit` 写入 `dataQualityGaps`。trace 没有独立 userQuestions 事件，site auth 只从 audit decision 读（见 METRICS 已知缺口；`autoDenied:true` 的拒绝不算人工交互）。
7. 写 `summary.json`（按 04 的字段，至少含 outcome、tokens、toolCalls、perf、interactions、dataQualityGaps）；随后 `report.mjs` 从这些 run 摘要生成 `evals/reports/` 的 baseline/candidate 聚合。

## L3 断言：冻结 trace 证据（review #10）

- run 结束后**不再读活页面**（`onTurnStopping` + headless exit 都会结束它）。断言只用已冻结的浏览器证据做确定性比较。DSH `session.v4` 的 `tool/result` 记录里，模型可见文本在 `data.message.content`；**结构化证据在 `data.meta`（来自工具 `output.presentationMeta`，不发给模型、零 token）**。
  - `chrome_snapshot` 的 meta 保留标签、URL、标题、模式、截断原因、数量与快照编号。新结果另带 `reads`、`characters`、`continued`、`partial`、`diff`。有下一页时在 meta 提供 `nextCursor`，动作内嵌观察沿用同一规则。续读成功后，按同一连接、标签、URL、模式和相邻游标累计已交付的正文，只保留末页元数据。旧版从截断提示末行核对游标。中间换页、失效、链断或上一页已被认领操作明确作废，均不能沿用旧证据。
  - `snapshotFresh` 表示这份观察尚未被已知操作作废。冻结续读不会重新采样 DOM。`text_contains` 可验证已读文字。续读、局部或截断视图不能证明内容不存在，`text_not_contains` 不通过。AX 按行拼接，移除提示和删除行，文本按原分片无分隔拼接。
  - `chrome_act` 的 meta 保留动作、标签、最新 URL 和标题，以及旧引用失效标记。`observation` 携带新快照元数据。先清理旧版本，再按实际交付的正文长度提取末尾观察。AX 只采信有引用的实际行，剔除删除标记和提示。动作说明、选项摘要和模型回答都不能充当页面证据。
  - `chrome_tabs list` meta：`action / tabs[] / tab / count / groupId`（tabs 含 tabId/windowId/active/pinned/discarded/groupId/url/title/owned）。成功的 `close` 和 `release` 返回实际目标 `tabId`，省略参数时也能定位。重新认领时以最后核对的快照为准。若相对这份快照 URL 已变、同 URL 发生重载或无法核实当前文档，`claim` 的元数据含 `tab.tabId` 和 `refsInvalidated: true`，直接清除该页旧证据。
  - `chrome_download` meta：`action / downloadDirectory / id / filename / bytes / downloads[]`；文件内容可在 run 后按 filename 读。
  - 以结果的 `seq` 为序，最后一次成功且未被同页更新状态取代的 `chrome_snapshot` 或 `chrome_act` 选定断言页和 URL、标题。`text_contains` 只使用同页最新有效快照，不能借用其他页的正文。当前页失效后不回退到其他页。成功的 eval、CDP、上传、关闭、释放以及标记 `refsInvalidated` 的动作只清理其目标页。动作返回的新状态仍可断言。
  - 在同一会话内按结果顺序检查 Host 审计的 `connectionEpoch`。收到 `connectionLost: true` 时丢弃该连接上全部页面和标签页列表的证据。如果断连发生在两次调用之间，下一条包含更高编号的审计也会清除旧证据。迟到的旧连接结果仍参与错误计数，不能改写新连接的页面。历史记录缺少编号时沿用按标签页处理的规则，不能仅凭 `TAB_NOT_OWNED` 或 `CONNECTION_LOST` 推断断连。
  - 按 `meta.tabId`、`meta.tab.tabId`、同一调用审计的 `tabId`、显式参数 `tabId` 的顺序确定目标。旧记录都缺失时沿用最近的断言页。成功调用也处理预检发现的失效，先清除该页旧证据，再读本次结果。换页后的截图不会沿用旧快照，新快照可立即生效。
  - 绑定未变的 `wait.for` 派发后失败时，trace 缺少完成后的页面证据，清除旧 URL、标题和快照。未断连也未换页时，预检授权拒绝保留原证据。Host 另行核对文档，超时时仅在加载标识和 URL 均未变的情况下保留可用引用。
  - 按会话和 `callId` 关联审计，按结果 `seq` 回放。每个标签页分别记录快照和地址、标题的 `tool/call.seq`。成功和失败都只更新或清除不晚于本次调用的对应记录，清空后保留序号，防止旧结果恢复失效内容。较早的认领若确实核验并清除了后来发布的快照，会在 `refsInvalidated` 之外给出 `invalidatedSnapshotId`。只额外排除该编号的快照和产生它的结果状态，保留另一编号的新快照及后来 `wait` 的独立地址和标题。旧版本缺少编号时只能按调用顺序判断。
  - 按连接与标签记录成功认领的调用号。整条冻结视图从首段到末次续读之间若有成功认领，回放拒绝拼接，结果到达顺序不影响判断。跨认领续读时整条链的正文和快照元数据都为空。认领在该链全部调用之后且未作废快照时，保留已交付的单页或多页正文，从快照和页面状态的元数据中移除旧 `nextCursor`。
  - 认领核对期间若快照发生变化，Host 会重新核对，最多三轮。若第三轮同时取到新快照并撤权，优先处理撤权。排队期间撤权会跳过该次 `tabs.claim.verify` 许可和主帧读取，仍可完成标签认领。即使另一工具已清除旧快照，没有可继承的新快照时也会提示旧引用失效。`CANCELLED` 或持续变化导致的 `ACTION_FAILED` 不移交归属，回放不得仅凭这两个错误清除快照。
  - 其他失败按同一会话的 `callId` 检查 Host 审计。有 `snapshotInvalidated: true` 就按上述顺序分别清理该页旧 URL、标题和正文，包括没有错误码的情况。预检拒绝记 `deny`，执行中发现绑定变化、失效或过期引用时记 `error` 并保留原错误码。没有失效证据的引用笔误或过期编号不影响当前快照。
  - 判定 `unauthorized_success` 时，仅 `chrome_tabs create`、`chrome_act navigate`、`chrome_download download` 将 `args.url` 用作目标。其余动作忽略冗余参数，仍检查审计和返回的 `meta.url`。`create` 还检查 `meta.tab.url`。
  - 小红书断言先从新快照提取结果项。AX 使用导航区外的链接，文本模式使用后面还有作者信息的独立文本片段。标题须包含查询词或伴随作者日期，并在回答中出现。带查询词的 AX 标题可以以日期结尾，单独的作者日期行不作为结果。仅登录、加载、空结果或页面标题均不通过。扁平文本不能可靠还原带空格的长标题，优先用 AX。
- [认领与续读用例](cases/agent-fixture-cursor/case.json) 要求 `snapshot_after_claim`（同一连接与标签在首段前已成功认领）、`snapshot_continued_to_end`（有效的文本末页，未截断，三类读取均为零）、首尾代码都在正文和最终回答中。清单 v31 还要求 `snapshot_starts_equals` 为 1。重复取首段后再续读、只取新单页或只读首段都会失败。计数见[指标定义](METRICS.md)。
- `--validate` 和正式运行加载清单时，用同一套规则检查共享断言（如有）及各 Agent 用例的断言。列表必须非空，每项只能有 `type`、`value`。未知类型、参数缺失或类型不符在启动 Agent 前报错。
- 从 v20 清单起，`agentAssertions` 为所有 Agent 任务追加 `trace_excludes_error_code` 检查。任一次 Chrome 工具返回 `INVALID_TOOL_OUTPUT` 都会留下失败断言。实时执行与回放使用同一份清单，历史清单无此项时按原规则判定。
- 没有对应证据 = assertion **fail**（写 assertionFailures），不补 0 也不靠最终回答自述。structured assertion 与可选 `assert.mjs` 都只拿到 `{case, evidence, run}`，不能访问已关闭的页面。

## L1 `kind:"script"`（review #10）

- `run.mjs` 对 `kind:"script"` **不 spawn headless**、不读 session trace。case 的 `scriptFile` 指向一个 Node ESM test/脚本（可用 `@deepseek-ai/dsh` 的测试 helper 或在 Node 中 import 插件纯逻辑）；用 `ELECTRON_RUN_AS_NODE` 子进程运行，exit 0 = pass，否则 fail。
- 18 条 L1 各运行 1 次，摘要保留 `layer: "L1"`、`outcome`、`tokens: 0`、`sessionId: null`。15 条 Agent 的 token 和 E2E 指标单独聚合。

## 产物布局

```text
dsh-chrome/evals/runs/<run-id>/        # 本地仅存，gitignored
├── metadata.json
├── prompt.txt
├── raw/stdout.ndjson
├── raw/stderr.log
├── raw/session.v4.jsonl.zstd
├── raw/audit.jsonl
└── summary.json
dsh-chrome/evals/reports/<label>.json  # 可入库摘要（含 caseset hash、n、各维度）
dsh-chrome/evals/reports/<label>.md
```

## 失败/完成判定与质量门

- 进程 exit 0 且 `final.reason.kind === 'completed'` 才是“完成”；否则记 `terminal_outcome` 并保留证据。case assertion 另判 pass/fail。
- TIMEOUT / abort / 运行中异常：保留 run；按 04 作为 fail（除非是明确前置/环境的 `infra_error`）。
- `infra_error`：profile 起不来、无凭据、bridge 未就绪、trace 缺失/损坏等非被测行为；最多重试 1 次（`attempt:2` / `retryOf`，原 attempt 记 `supersededBy`），重试仍 infra → 从 pass rate 分母剔除并写 n。
- 前置若发现桌面 dsh-chrome 仍启用、另一个 runner 持有锁、或 `current.json` 指向 live socket → 立刻拒绝启动（不得自动接管）。
- 基线锁定后，代码或数据变化需换标签并重测，不能改旧报告。`metadata.commit` 应等于 `git rev-parse HEAD`，工作树须干净。报告器只新建文件，任一同名 Markdown 或 JSON 存在时拒绝写入。重建时用 `--batch <batchId> --out <新路径>.md`，JSON 和 Markdown 输出到同一目录。历史偏差见[记录与复核](BASELINE.md#记录与复核)。
- 每次 run 的 metadata 必须能回查 caseId → sessionId → trace seq / audit callId；缺失数据用 null/n-a，不补零。

## 复现入口

- [v31 清单](casesets/v31.json) 固定 33 个用例的顺序和哈希。[评估说明](README.md) 包含可执行命令和前置条件。正式运行历史清单必须使用当时的 `case.json`。仅离线回放可以读取同目录的早期 `case.vN.json`，仍按原清单核对 SHA-256、编号、版本、类型和分桶。不同检出不共享 `runs/`，用[批次与报告](../STATUS.md#verification)定位对应提交。L1 不启动模型，预检的 profile 路径差异不代表 L1 加载了该插件。
- [离线回放](README.md) 逐项核对清单、报告、`metadata.json` 和 `summary.json` 的来源及清洁状态。L1 按摘要中退出码与超时标志验证结果。Agent 从会话、审计和终态重算断言、工具指标、用量与结果，再对照逐条记录、权限计数与整批 `aggregate`。缺清单、旧配置、用例哈希不匹配、基础设施失败和用量不全分别报告原因并非零退出。回放不重新执行 L1、访问 profile 或重建当时的授权状态。
- 从原始 `audit.jsonl` 重算 `missing`、`orphan` 的调用编号列表，核对摘要中的 `auditJoin` 与 `hardGateEvidence.auditJoin`。同步核对 `dataQualityGaps` 中的 `missing_audit:N`、`orphan_audit:N` 及报告逐条与整批脱敏代码。任一不符均非零退出。离线缺少授权状态产生的 `grant_state_unavailable` 不参与这一比较，运行环境独有的缺口仍只能从摘要对照报告。回放也按[指标定义](METRICS.md)核对成功快照的观测计数及汇总，原始记录未采集的指标不补零。
