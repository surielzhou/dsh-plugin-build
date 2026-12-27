# 评估 Runner 与 trace 采集契约

> 2026-12-26 定稿，对应 wayfinder 票「评估运行器与 trace 采集契约」。指标见 [METRICS.md](METRICS.md)，baseline 矩阵见 [BASELINE.md](BASELINE.md)。

## 运行方式（06 决策）

- 用 **`@deepseek-ai/dsh-headless`** 的 one-shot `--json` 流创建干净 Session、提交单条 prompt；每次 invoke 是一个 **run**。不使用手工 Web Session 作为批量 runner。
- 专用本地 profile：`$DSH_HOME/profiles/dsh-chrome-eval`，从 shipped `headless` 模板初始化，通过 `dsh plugin --profile ...`（或正式 CLI）加载 `dsh-chrome`。不在 repo 中保存 profile、凭据或 API key。
- 为使 headless 使用当前已有登录，在**本地 eval profile 的 overlay** 里启用官方文档的三行（不复制 secret）：`credentials`、`authorization`、`deepseek-account` disabled: false；model 对齐 desktop：`provider: deepseek-account`、`model: deepseek-flash`、`reasoningEffort: max`。
- 单桥约束：同一 `DSH_HOME` 只能有一个 active bridge。跑批量前由操作者临时 `set_plugin include:dsh-chrome enabled=false`（当前桌面 Session），跑完恢复 true。runner preflight 发现 live socket / current.json 就直接退出，不能抢 socket。
- **冷启动握手（review #8）**：每次新 headless 进程都会新建 bridge；首个 `chrome_*` request 先有界等待扩展 `bridge.hello`，等待窗 = `connection.initialRetryDelayMs × connection.initialRetryCount`（eval profile 设 2000 × 20 = 40s）。扩展断连后的 2s quick retry 从 1 次延长到 15 次（约 30s），30s alarm 做兜底。**连续 one-shot smoke 的首轮 `chrome_tabs list` 不得以 `NOT_CONNECTED` 假失败。**
- headless 没有 live approval-response 通道：正式自动 runs 统一 `--approval-policy never` + 按 case 预置需要的 siteGrants；需要人回答的站点授权/拒绝/高风险审批卡是单独的人工 gate，不进 53-run 自动聚合。权限边界 case 用 `POLICY_BLOCKED` / `CAPABILITY_DISABLED`，不依赖审批卡。
- 执行顺序：固定 case 顺序，**串行**（全局锁 `evals/runs/.runner.lock`）；不并发，防止 Chrome/bridge state 互相污染。

## 入口与依赖

- 位置：`dsh-chrome/evals/runner/*.mjs`（Node ESM，>=22.19）。只用 Node 内建库：`zlib.zstdDecompressSync`、`child_process`、`fs`。
- 入口（实现时遵守此形状）：
  - `run.mjs --caseset v2 --label baseline-v4 --repeats 3 --require-clean`（批量）
  - `run.mjs --case agent-web-xhs-xinzhongshi --caseset v2 --label smoke`（单条；smoke 不计分）
  - `report.mjs --label <label> [--baseline baseline-v4]`（按 04 口径生成 baseline/candidate 对比）
- 本机 Node 的调用方式：`ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" evals/runner/run.mjs ...`。
- 单 run 的进程调用（示意，最终参数固定在 runner config）：
  `dsh --profile dsh-chrome-eval --json --approval-policy never - < prompt.txt > raw/stdout.ndjson 2> raw/stderr.log`
  `--json` 的 `session` 事件给出 `sessionId`；`--json` 只是投影，**持久 Session 日志才是事实来源**。

## 一个 run 的采集步骤

1. 创建 `evals/runs/<run-id>/`（`run-id = <label>__<caseset>__<case-id>__r<repeat>__<UTC时间>`），写 `metadata.json`（case/caseset-hash/label/commit/model/preset/startedAt/timeoutMs/attempt）。
2. 保存当前 dsh-chrome state 快照，按 case `setup` 复位 siteGrants / allowAllSites / blockedOrigins / tabs；pilot 的 5 个 capability switches 默认全关（需要开开关的 case 是人工 gate，automated 44 不带）。跑完恢复原 state。
   - **评估 profile 的 state 文件不能用通配符（review #9）**：`SiteStore` 的 key 是 `sha256(<profileContext.dir>).slice(0,16)`。runner 必须用 `dsh-chrome-eval` profile 的规范化绝对路径算出同一个 suffix（当前机器上该路径 → `2bbb8f95413340c0`），只读写 `$DSH_HOME/storages/dsh_chrome_bridge_<suffix>.json`；不能碰 desktop 的 `...074ab9a96b6cfb65.json`。preflight 打印目标 hash。
   - **磁盘封套不能写成裸 state（review #15）**：`storageDomain` 落盘是 `{ "unit": { "name": "dsh_chrome_bridge_<suffix>", "version": 1 }, "global": <state>, "tables": {} }`，其中 `<state>` 才是 `{ version:1, siteGrants:{<origin>:{createdAt,lastUsedAt}}, allowAllSites:false, blockedOrigins:[], audit:[] }`。runner 的初始化/复位 helper 必须写这一层封套（或打开同一 storageDomain 写入），不能把内层 state 当 JSON 根节点；每次 run 后检查日志无 `profile state unavailable; using memory only`，并读回确认 `global.siteGrants`/`global.audit` 持久化成功（否则 `infra_error`）。
   - **startUrl / tab 生命周期（review #10）**：`setup.startUrl` 不是预建 Tab；runner 把 `Start URL: <url>\n\n` 作为同一 user prompt 的前缀（或多条 prompt 字段合成一条），让模型自己 `chrome_tabs create`/导航。`onTurnStopping` 会关闭未 mark 的自建 Tab（这是正常的，L3 不再读活页）；若 turn 没走到 `turn-stopping` 就被 300s SIGTERM，runner 用 trace 里本 run 的 `chrome_tabs create` tabId 记录 + macOS Chrome AppleScript 清理该 run 的自建 tab，若无法清理写 `cleanup_leak` 并在下一 run 的 preflight 失败。
3. spawn headless；按 case `timeoutMs` 计（agent 300s、script 60s），超时先 SIGTERM，再记 `TIMEOUT`（按 04 口径算 fail）。只对 `infra_error` 允许 1 次重试，重试另记 attempt 并在 metadata 留父子关系。
4. 进程结束后，从 `--json` 的 `session` / `final` 事件取 `sessionId`，按该 id 在 `$DSH_HOME/sessions/*/<sessionId>/session.v4.jsonl.zstd` 定位 trace（不靠猜 cwd slug）。**zstd 原始文件复制到 `raw/`** 后再解压解析；原文件丢失/解压失败 → `dataQualityGaps` + `infra_error`，不得把缺失指标当 0。
5. `raw/audit.jsonl`：从 **eval profile 的精确 state 文件**（第 2 步的 hash 路径）`global.audit` 筛出本次 `sessionId` 且在 run 时间窗内的条目；同时保留 run 前的审计基线以便证明筛选未吞记录。
6. join：trace 的 `tool/call.data.callId` ↔ audit `callId`，并校验两边 `sessionId`；未匹配 → `missing_audit` / `orphan_audit` 写入 `dataQualityGaps`。trace 没有独立 userQuestions 事件，site auth 只从 audit decision 读（见 METRICS 已知缺口；`autoDenied:true` 的拒绝不算人工交互）。
7. 写 `summary.json`（按 04 的字段，至少含 outcome、tokens、toolCalls、perf、interactions、dataQualityGaps）；随后 `report.mjs` 从这些 run 摘要生成 `evals/reports/` 的 baseline/candidate 聚合。

## L3 断言：冻结 trace 证据（review #10）

- run 结束后**不再读活页面**（`onTurnStopping` + headless exit 都会结束它）。断言只用已冻结的浏览器证据做确定性比较。DSH `session.v4` 的 `tool/result` 记录里，模型可见文本在 `data.message.content`；**结构化证据在 `data.meta`（来自工具 `output.presentationMeta`，不发给模型、零 token）**。
  - `chrome_snapshot` meta：`tabId / url / title / mode / truncated / truncatedBy (nodes|chars|null) / elementCount / snapshotId`；`text_contains` 用该结果的 `data.message.content` 文本。
  - `chrome_act` meta（**动作完成后的最新 url/title**）：`tabId / action / url / title / refsInvalidated`，用于 flow / URL / title 断言。
  - `chrome_tabs list` meta：`action / tabs[] / tab / count / groupId`（tabs 含 tabId/windowId/active/pinned/discarded/groupId/url/title/owned）。
  - `chrome_download` meta：`action / downloadDirectory / id / filename / bytes / downloads[]`；文件内容可在 run 后按 filename 读。
  - URL/title 的 `stateEvidence` 取**最后一次成功 `chrome_snapshot` 或 `chrome_act` 的 meta**（seq 最大者）。`text_contains` 取最后一次成功 `chrome_snapshot` 的 content，且它必须晚于最后一次会让 ref 失效的 act（否则是过期证据）；没有合法证据 → fail。
- 没有对应证据 = assertion **fail**（写 assertionFailures），不补 0 也不靠最终回答自述。structured assertion 与可选 `assert.mjs` 都只拿到 `{case, evidence, run}`，不能访问已关闭的页面。

## L1 `kind:"script"`（review #10）

- `run.mjs` 对 `kind:"script"` **不 spawn headless**、不读 session trace。case 的 `scriptFile` 指向一个 Node ESM test/脚本（可用 `@deepseek-ai/dsh` 的测试 helper 或在 Node 中 import 插件纯逻辑）；用 `ELECTRON_RUN_AS_NODE` 子进程运行，exit 0 = pass，否则 fail。
- 结果写同形 `summary.json`：`layer: "L1"`、`outcome`、`durationMs`、`tokens: 0`、`sessionId: null`；不参与 LLM token/E2E 分位数，不计入 44-run 的 12 个 agent case 聚合。11 条 L1 script 各 1 次。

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
- baseline 锁定（review #12）：`metadata.commit = git rev-parse HEAD` 且工作树必须 clean；baseline = review 修复完成后的 feature commit（不是 main 06b9de9）。baseline 之后改代码或数据 → 新 label / 重新 baseline，不能改旧报告。
- 每次 run 的 metadata 必须能回查 caseId → sessionId → trace seq / audit callId；缺失数据用 null/n-a，不补零。

## 不在本票范围

- 具体 case 断言实现、`casesets/v2.json` 的 25 条内容（历史 v1 保留）和 `report.mjs` 聚合实现（后续实现步骤；本票只定契约）。
