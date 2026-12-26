# 评估运行器与 trace 采集契约

Type: grilling
Status: resolved
Blocked by: 02, 03, 04

## Question

把「怎样可重复地跑评估并得到报告」定成可开工契约：

- runner 放哪里（`dsh-chrome/evals/runner/` 或 `scripts/`）、入口与命令、依赖（Node、zstd 解压等）。
- 怎样发起一次 L2 评估：真实 DSH session 由谁/什么创建；如何拿到 sessionId 和 `.dsh/sessions/.../session.v4.jsonl.zstd`；人工点授权/审批时如何记录；是否自动化。
- 怎样把 DSH trace 与 chrome bridge audit join：sessionId、callId、at/time 的关系；缺失/压缩/轮转怎么处理。
- 产物：`evals/runs/<run-id>/` 内 metadata、joined metrics、summary；哪些本地 gitignored；重新跑 report 的入口。
- 运行方式：单 case 手动触发 vs 批量；失败/超时/取消是否重跑；并发限制。

## Facts to start from

- 本机有 `@deepseek-ai/dsh-headless@0.3.0-rc.5` 与 `@deepseek-ai/dsh` CLI（`bin.js --help` 能启动）；README 说 headless 随附 profile 默认禁用 GUI 凭据，需 env / `.env` 的 API key 或额外 patch。当前 shell 无 `DEEPSEEK_API_KEY`，且 `$DSH_HOME/.env` / repo `.env` 不存在。是否走 headless，或改走现有 Web Session，须在本票决定。
- 用户提供的 Gemini 概述提到 npm 上的 `dsh-eval`（YAML 用例、trace 断言、paired A/B 等）与 `dsh-agent-observe`（隔离工作区可移植 case、观测/安全）；npm 搜索可见但本机未安装、未试跑，先作候选调研，不直接依赖。
- 2026-12-26 实测：`dsh --profile headless --json "reply OK"` 能启动并给出 sessionId，但报 `MISSING_CREDENTIAL`（deepseek-official）；headless 的 `package.json` 只列 base+headless（没有 dsh-chrome），当前 profile 也没有凭据覆盖。README 给出 `credentials` / `authorization` / `deepseek-account` 的 overlay 恢复方式。

## Answer

用户 2026-12-26 确认，完整契约写入 [dsh-chrome/evals/RUNNER.md](../../../evals/RUNNER.md)：

- **runner 引擎**：`@deepseek-ai/dsh-headless` 的 `--profile <eval> --json` one-shot。专用本地 profile（从 `headless` 模板初始化）加载 `dsh-chrome`；不主张手工 Web Session 作为批量 runner。
- **凭据**：允许在本地 eval profile 的 overlay 启用官方 README 的三行（`credentials` / `authorization` / `deepseek-account`）使用已保存登录；不复制 secret、不写 repo，model 对齐 desktop（`deepseek-account` / `deepseek-flash` / reasoningEffort max）。
- **单桥冲突**：同一 DSH_HOME 只有一个 active bridge；批量前由操作者临时 `set_plugin include:dsh-chrome enabled=false`，跑完恢复；preflight 发现 live socket 就拒绝。
- **审批**：headless 没有 live approval-response 通道；正式 44 runs 用 `--approval-policy never` + 预置当次 siteGrants；边界 case 走 POLICY_BLOCKED/CAPABILITY_DISABLED；站点授权/拒绝/高风险审批卡仍是单独人工 gate。
- 其余契约：runner 位置 `evals/runner/*.mjs`（Node>=22.19，内置 zstd/child_process，无第三方依赖）；每 run 串行、固定 case 顺序、全局锁；`run-id` 产物 `evals/runs/<run-id>/` 存 metadata/prompt/stdout/stderr/session.v4.jsonl.zstd/audit/summary（gitignored）；`evals/reports/` 存可入库 summary；sessionId 从 `--json` 的 `session` 事件拿，trace 从 `$DSH_HOME/sessions/*/<sessionId>/...` 定位；audit 按 sessionId+callId join，缺失写 dataQualityGaps 不补零；timeout/infra 处理与 04/05 一致。

## Review follow-up 2 — #8 / #9 / #10 / #12（2026-12-26）

- **#8 冷启动**：Host 首个 chrome_* request 有界等待 `bridge.hello`（`connection.initialRetryDelayMs × initialRetryCount`；eval profile 2000×20=40s）；扩展断连后 2s quick retry 从 1 次延长到 15 次；连续 one-shot smoke 验证首轮零 NOT_CONNECTED。
- **#9 state 路径**：用 `sha256(profileContext.dir).slice(0,16)` 定位 `dsh-chrome-eval` 的 `dsh_chrome_bridge_<hash>.json`（不用通配符，不碰 desktop 的 074…文件）；首次初始化空 state 并校验。
- **#10 tab/L3/L1**：`setup.startUrl` 拼进同一 prompt，不预建 tab；L3 断言只用 trace 冻结证据（最后 chrome_snapshot 的 url/title/text 等），不读活页；timeout 残留通过 trace 的 tabId + Chrome AppleScript 清理；`kind:"script"` 改走 Node ESM 脚本/test（不 spawn headless，tokens=0）；详见 RUNNER.md。
- **#12 基线**：baseline 锁定为 review 修复后的 feature commit，runner metadata + clean check；不再写 main 06b9de9。

## Review follow-up 3 — #8 follow-up / #14 / #15（2026-12-26）

- #8：Config `initialRetryCount` 上限升到 60；`checkHighRiskCapability` 也等待首连；只有本进程第一次连接前才等待 40s，cleanup detach 用 `waitForConnectionMs:0`；timer unref。
- #14：新增 `output.presentationMeta`（snapshot/act/tabs/download/screenshot）→ trace `tool/result.data.meta` 有 url/title/mode/truncated/tabs 等；L3 的 URL/title 取最后一次 snapshot/act meta，text 取最后 snapshot content。
- #15：磁盘 state 必须是 storageDomain 封套 `{unit,global,tables}`，global.siteGrants 为 map、allowAllSites 为 boolean；不能直接写裸 state。详见 RUNNER / 规格 §9.1。
