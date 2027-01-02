# dsh-rsi — Status

- Last updated: 2027-01-02
- Stage: `Research`
- One-liner: 已对读 20 篇论文与 20 个社区讨论串，核对 30 个高星仓库。07–10 号票仍待决定，尚无实现。
- Iteration owner: Codex，2027-01-02 调研增量
- Wayfinder map: [dsh-rsi/.scratch/dsh-rsi-research/map.md](.scratch/dsh-rsi-research/map.md)

## Current

无。按用户要求先做调研，未进入规格或实现阶段。

## Done

- [x] 2027-01-02 完成 [12 证据复查](.scratch/dsh-rsi-research/issues/12-evidence-review.md)，产出[对读导引](docs/research/11-rsi-evidence-guide.md)和[仓库快照](docs/research/12-github-snapshot.md)。新增 14 个高星仓库，更新上轮 16 个仓库的元数据。讨论取自 GitHub、HN、LINUX DO、V2EX 和 LessWrong。重点区分多次重试、跨任务迁移和改进流程本身的收益。

- [x] 2026-12-26：建立 `dsh-rsi/` 目录、README、STATUS；登记根 [PLUGINS.md](../PLUGINS.md) 索引；建立研究地图与 01–06 research、07–10 decision 票。
- [x] 完成六条一手调研并落盘：
  - [01 DSH 机制基线与硬边界](docs/research/01-dsh-mechanisms.md)（499 行，安装版文档/源码/`cordis_inspect` 证据 + 16 项 PoC）
  - [02 RSI 与自改进 Agent 先例](docs/research/02-rsi-prior-art.md)（28 条 References，区分作者报告与独立重评估）
  - [03 评测与生命周期](docs/research/03-eval-lifecycle.md)（基准/优化/统计/评估记录 schema 草案）
  - [04 安全与治理](docs/research/04-safety-governance.md)（11 条威胁模型、控制映射、红队与 16 项安全验收）
  - [05 其它 harness 对照](docs/research/05-harness-comparison.md)（Claude Code / Codex / OpenHands / LangGraph）
  - [06 现有 DSH 生态](docs/research/06-existing-dsh-ecosystem.md)（官方组件 + 第三方 RSI/评测包、许可与红旗）
- [x] 完成 [00 调研综合与架构建议](docs/research/00-synthesis.md)（提案，非已接受规格）：五平面控制面、候选状态机、角色权限、Git 账本 + session 证据 + storage 缓存、评测/评审/发布门禁、分阶段路线与开放决策。
- [x] 01–06 研究票已回收进地图 `Decisions so far`；产品/架构决定保留为 open 票 `07`–`10`。
- [x] 2026-12-30：按用户「先不直接动手，先找参考」要求，完成外部参考清单（ticket `11` 已 resolved）：
  - [07 高星开源工程](docs/research/07-rsi-open-source-projects.md)：**16 个**主清单工程（核心 9 / 优化底座 4 / 支撑 3），全部 stars ≥ 1,000（GitHub API 快照 2026-12-29T16:14Z）；逐项核验 stars/forks/license/pushed_at 与 README，标出 HyperAgents 非商用许可、Dream-RSI 主仓无 LICENSE、Letta/SWE-agent 主线迁移等。
  - [08 高关注工程文章](docs/research/08-rsi-engineering-articles.md)：**15 篇**（13 篇 HN ≥100 分强证据，最低 125、最高 1036；2 篇官方权威补充，不计入高关注）；HN 数字与链接逐条核对（快照 2026-12-30 00:11–00:15）。
  - [09 权威论文](docs/research/09-rsi-authoritative-papers.md)：**18 篇**主清单（A 奠基 4 / B 反馈 5 / C 自动发现与自改 7 / D 污染与评测 2）+ **1 篇**独立重评估（Tomar 2026）；逐项记录 OpenAlex 引用量（2026-12-30）、venue/状态、证据强度与局限。
  - [10 参考总索引](docs/research/10-rsi-reference-index.md)：8 篇快速入门顺序、三张速览表、共同启示与核验口径。
- [x] 2026-12-30：因主工作树当时停留在 dsh-chrome 修复分支，从最新 `origin/main` 建独立 worktree/分支 `feat/dsh-rsi-references`，cherry-pick 既有 dsh-rsi 提交（`79d1c6a`）后再加入本增量，未触碰 dsh-chrome 文件。

## Next

1. 用户回覆 [07 定位与自治](.scratch/dsh-rsi-research/issues/07-positioning-and-autonomy.md)、[08 事实源与隐私](.scratch/dsh-rsi-research/issues/08-truth-and-storage.md)、[09 MVP 与验收](.scratch/dsh-rsi-research/issues/09-mvp-and-acceptance.md)、[10 评测引擎复用 vs 自研](.scratch/dsh-rsi-research/issues/10-eval-engine-build-vs-adopt.md)。
2. 把决定回填对应 ticket 的 `## Answer` 与地图 `Decisions so far`，清除 `Not yet specified`。
3. 写 `docs/specs/dsh-rsi.md` 并请用户评审；Spec 通过后才进入 `Building`（先做 v0.1 证据 + 账本，不跳阶）。

## Blockers / Decisions needed

- `07`：定位与自治边界——只改本仓库插件工件，还是也覆盖评测器/流程/DSH 本体？自治停在 L1 还是 L2？自动发布是否排除？
- `08`：事实源、数据契约与隐私——Git 账本（建议本仓库 `dsh-rsi/state/`）为权威，session log 提供证据，`storageDomain` 仅做本机缓存/租约；是否接受？跨机共享与保留期？
- `09`：MVP 的 pilot 插件、baseline、主指标/护栏/阈值与「持续帮助」的判定窗口。
- `10`：评测引擎复用 `dsh-eval@0.5.41`（需审计/隔离 spike）还是自研最小 runner；第三方依赖/许可边界。

## Verification

- 2027-01-02 执行 `git diff --cached --check` 和 Node 只读断言，核对导读的 20 个论文链接、归并回复后的 20 个主帖、30 个不同仓库的固定提交和表内元数据。主线索引及插件文档的 141 个本地链接、研究底稿的 5 个本地链接均有目标。底稿的固定提交可读，07–10 仍为 open。外链做了格式核对，未对历史外链逐条重测可用性。
- 2027-01-02 通过 `gh api graphql` 核对 30 个仓库的星数、分叉、归档状态、推送时间和默认分支提交。对 7 个许可标识缺失或未识别的仓库复查根目录及可定位的许可文本。27 个仓库或所读子目录有 MIT、Apache-2.0 或 GPL-3.0 标识，1 个有非商用限制，2 个根目录未见许可文件。
- 2027-01-02 读取 Desktop 随包的 `dsh-doc` 与 `@deepseek-ai/dsh/package.json`，安装清单为 `0.4.0-rc.2`。下列 `0.3.0-rc.5` 是历史核验。本轮未用 `cordis_inspect` 验证运行态，未安装软件、修改 profile、复跑论文或试用第三方项目。

- 运行时版本：`cordis_inspect` Host `Runtime.getVersion` → `0.3.0-rc.5`；安装 manifest（`$DSH_INSTALL_DIR/package.json`）→ `@deepseek-ai/dsh@0.3.0-rc.5`（2026-12-26 本次会话核验）。
- 已读本机安装版 DSH 文档/源码/包 README 并以 `cordis_inspect` 只读核对 Host Service / Event / Config / Tool 目录；运行时目录、已挂载服务与模型可见工具按 01 的区分标注，具体 PoC 未做。
- 文档校验（2026-12-30）：`PLUGINS.md` + `dsh-rsi/**/*.md` 本地相对路径链接 **115 条、0 缺失**；research tickets 01–06、11 均 `resolved`，07–10 均 `open`；未发现密钥样式或凭据值。
- 数据校验（2026-12-30）：lead 用 GitHub API 逐项复核 07 速览表的 16 个工程 stars/forks，**16/16 一致**（license 字段与 README/LICENSE 正文差异已注明）；08 的 15 篇文章中 13 篇有 HN ≥100 分快照、2 篇显式标为官方权威补充，lead 用 HN item API 逐条复核 13 篇强证据的分数/评论，**13/13 在采集时点一致**；09 的 18+1 篇均有可复核的 venue/状态/OpenAlex 记录或 N/A 说明，lead 按 References 中的 OpenAlex ID 逐项复核 18 篇有记录的引用量，**18/18 一致**。
- 全部调研笔记由子 Agent 写入后由 lead 读回/合并；05 已按 01 的 DSH 事实回填对齐；06 的第三方结论均标注为作者声明/npm 元数据观察，未安装、未运行。
- **未验证/不做声明**：尚无 `package.json`、bundle、安装结果或可用功能；未修改 DSH profile，未安装任何第三方包，未 clone/运行/审计 07 的 16 个开源项目，未复跑 08/09 的文章与论文结果，未做任何 headless 评测/审批/回滚的端到端 PoC。所有性能/成本/基准数字均为 README/作者声明；HN/star/引用量均为会变化的单日快照。评测适配器（`dsh-eval` 等）兼容性、凭据隔离、HMR/worktree/命令/审批组合行为与多 trial 成本均需 Spec 前 PoC 验证。
