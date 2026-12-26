# 评估运行器与 trace 采集契约

Type: grilling
Status: open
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
