# 06 · 现有 DSH 生态扫描：自改进 / RSI / 评测

> 检索：2026-12-26（Asia/Shanghai），基准 DSH `0.3.0-rc.5`。官方=随安装版包/源码；第三方 README 仅是作者声明。版本/许可取 npm `/latest`（官方另核 `next`）于当日；README 取各仓 main（`dsh-eval` 为 master）。除官方本机源码外，所有第三方均**未安装、未运行验证**。

## 1 总表

| 项目/包 | 维护方 | 版本 | 许可（npm metadata） | 定位 | 与 dsh-rsi 的关系 | 核验程度 |
|---|---|---|---|---|---|---|
| `@deepseek-ai/dsh-tool-cordis` | 官方 | 0.3.0-rc.5 | MIT | 只读运行时 API 探查（`cordis_inspect`） | 可复用探查；非自修改 | 本机 README+src |
| `@deepseek-ai/dsh-plugin-manager` | 官方 | 0.3.0-rc.5 | MIT | profile 插件/包安装、启停 | 真正持久改动入口；须人工 | 本机 README |
| `@deepseek-ai/dsh-experimental-auto-review` | 官方实验 | 0.3.0-rc.5 | MIT | 每工具调用 LLM 授权复核 | 附加审批层；非 RSI | 本机 README |
| `@deepseek-ai/dsh-experimental-worktree`、`-tool-worktree` | 官方实验 | 0.3.0-rc.5 | MIT | Git worktree 隔离会话/切换目录 | 可复用隔离原语；非回滚 | 本机 README |
| `@deepseek-ai/dsh-tool-session-query` | 官方实验 | 0.3.0-rc.5 | MIT | 5 个只读跨会话检索工具（opt-in） | 可复用证据检索 | 本机 README |
| `dsh-rsi-memory` | 第三方 | 0.3.0 | MIT | 会话摩擦→记忆/护栏自进化 | 竞争/启发；不宜作底座 | npm+README |
| `dsh-open-dream-rsi` | 第三方 | 0.4.8 | MIT | 冻结 LLM，探索策略/配方反事实回放晋升 | 方法参考；不直接依赖 | npm+README+tarball |
| `@dsh-agent-rsi/{replay,eval,orchestrator,reader}` | 第三方 | replay 0.4.0；eval 0.4.1；orchestrator 0.4.1；reader 0.3.0 | 全 MIT | 回放+受控 A/B→声明式评测→campaign 归档→只读报告 | 评测/回放/归档适配器候选 | npm+README |
| `@metaharness/darwin` | 第三方 | 0.16.1 | MIT | 固定模型，变异 7 个策略文件并沙箱评测晋升 | 概念参考；无 DSH 适配 | npm+README |
| `dsh-mnemon` | 第三方 | 1.0.5 | MIT | 分层可组合记忆；实验性自进化技能 | 启发（回测/版本）；自动注入风险 | npm+README |
| `dsh-plugin-skill-distiller`、`dsh-plugin-memory-compiler` | 第三方 | 0.1.0 / 0.1.0 | MIT | 只读 slash 报告：技能草稿/记忆条目 | 启发“草稿→评审”；引擎不含 0.3.0 | npm+README |
| `dsh-eval` | 第三方 | 0.5.41 | MIT | headless benchmark、配对统计、provenance、CI gate、HTML | 首选评测适配器候选 | npm+README |
| `dsh-agent-observe` | 第三方 | 0.1.5 | 缺失 | 观测 + 安全评测中心；运行时下载标准与数据集 | 安全评测参考；供应链风险 | npm+README+tarball |
| `@dsh-plugin-evaluation/portable-runner` | 第三方 | 0.1.12 | MIT | 宿主无关 Portable Case Plan 执行器 | 可复用受限 case 执行库 | npm+README |
| `@dsh-plugin-evaluation/evaluation-platform` | 第三方 | 0.1.6 | 缺失① | 本地 Docker 评测平台 + catalog 治理 | 平台候选/风险源 | npm+README+tarball |
| `dsh-observe` | 第三方 | 0.2.45 | Apache-2.0 | OTel/Langfuse 导出（默认关闭） | 可选遥测适配器 | npm+README |

① npm `license` 字段缺失；tarball 内含 LICENSE 文件。`dsh-agent-observe` 不仅 npm 缺失，tarball 也未列 LICENSE。**官方 npm `latest` 已漂移**：`dsh-tool-cordis@latest`=0.0.1-rc.1（BSD-3-Clause；描述为“self-referential cordis toolset … mount and dispose model-written plugins”），`dsh-tool-session-query@latest`=0.0.1-rc.1（BSD-3-Clause），auto-review@latest=0.1.6-alpha.1，worktree@latest=0.2.1-alpha.2；0.3.0-rc.5 在 `next`。官方行按随安装版（=next）记录。

## 2 重点机制

### 2.1 官方自我指涉与隔离原语

**`dsh-tool-cordis`（rc.5）**：只注册 `cordis_inspect` 一个工具；按 `platform/provider/method/input` 查 `cordisInspect` 目录，只读，**不能调用 Service、改配置或执行模型写的代码**；Client 查询需已连接页面。本机 `dsh-web-app/presets/{standard,cordis}.patch.yml` 都挂 `tool-cordis`，当前会话工具清单可见。npm latest 的 0.0.1-rc.1 才是三工具（`cordis_inspect`/`cordis_mount`/`cordis_unmount`）的临时插件套件：模型写 JS 在进程内挂载，可影响同进程其它会话；其 README 明说 sandbox“not a security boundary”“treat this toolset like bash access”。它与 rc.5 的只读契约完全不同。**真正的持久修改入口是 `plugin_manager`**：装/卸/启停 bundle 与插件；README 说每次工具操作要 `danger-full-access` 或逐次审批，安装的 Host 代码在进程内、workspace sandbox 之外运行，改动影响整个 profile 的所有会话。RSI 不得自动调用它。

**auto-review / worktree / session-query**：auto-review 在每个受支持工具执行前用当前模型复核；需显式选 Auto，低风险允许、中风险要当前用户/直接父代理授权、高风险始终拒绝，畸形响应 fail closed。官方称实验性，可误放/误拒/多耗 token；**卸载会把 live Auto 会话迁移为 Full access**。定位是审批安全层，不是改进引擎。worktree 从本地 commit 建分支+checkout 并把同 Session 的 cwd 移入，离开后文件与分支保留；归档清理的 Git 命令不读 sandbox policy，且不隔离凭据/网络，不能当回滚。session-query 是 opt-in 的 5 个只读工具（会话搜索、事件搜索、会话 trace、事件 trace、事件读取）；跨会话仅允许目标与调用者 `cwd` 精确相等；启用会给每次请求加固定引导与 5 个 schema。检查本机预设未见它默认挂载。

### 2.2 第三方 RSI / 自进化 / 记忆（均作者声称，未在本机验证）

**dsh-rsi-memory**：输入 DSH 会话日志；无模型抽取 friction（重复、纠正、回滚、读前编辑、工具重试）→ 聚类 → 提案模型写记忆 patch → 静态校验（结构、工具名/正则、token 上限、无密钥、**安全单调**：不得放宽权限/审批/guard）→ 模型 reviewer（改 guard、与 AGENTS.md 冲突、超长/超 cap 必须人工）→ 写入 `~/.dsh/rsi/` Git 仓 → 按 session 受影响占比+Fisher 检验（p<0.1）做试验期，变差自动 revert（普通 commit）。每周 ≥10 条 review 结果时还改进 proposer addendum，用 4 个问题组做 A/B。工件有 memory、tool guidance、skills、reflex/shadow guards 等；新会话起注入系统提示（只读段），当前会话不变；默认 200k tokens/日、单 leader 租约。它优化记忆/护栏/提示词，不是插件版本；治理模式（人工门、试验期、自动回退、预算/租约、影子守卫）可借鉴，但自动注入会改变 prompt 前缀，reviewer 仍是模型。

**dsh-open-dream-rsi**：输入 `tasks.json`（prompt+测试/判据），通过 MCP 暴露状态、配方、加任务、执行一轮、dream 等工具；在线尝试写 Discovery Tree，离线“dream”在进程内回放数千策略；LLM 可改写 Python 探索策略，经 AST 门 + `python -I` 子进程（清洗环境、超时杀进程组、POSIX rlimit）评分后晋升；工件包括 policies/recipes/trees/events/holdout reservations，按 ALM 状态机（CANDIDATE→…→ARCHIVED）管理，变更先写不可变事件。README **明说不是容器**：子进程不限制文件系统/网络，需 `ODR_SANDBOX_CMD`（bwrap/nsjail）；dashboard 无认证且控制路由可 pause/reset；默认 wake 自检会花真实模型调用。DSH bundle 内置 Python 服务，经 MCP client 用系统 `python3≥3.10` 启动，cwd 旁 `tasks.json`/`.dream_rsi`，调用超时 30 分钟；bridge 在 127.0.0.1 随机端口代理并转 `ctx.llm.stream`（有 `OPENAI_BASE_URL` 则直连）。它优化任务求解策略，不是 DSH 插件自改进；可借鉴“反事实回放门 + 事件溯源生命周期”，不宜作核心。

**@dsh-agent-rsi 套件**：`replay` 录制/回放会话及 Git 检查点，在 checkpoint 做 fork、变体注入（prompt/system/model/reasoning/Cordis patch）和受控 A/B；`eval` 消费 replay JSON，用 YAML/JSON spec 声明 metric/diff/command 评测器（可接外部判官 JSON），输出 pass/fail/inconclusive/error verdict，aggregate 含 Wilson 区间、配对 McNemar、噪声与回归/完整性门；`orchestrator` 做 campaign：候选→L0 preflight/L1 canary/L2 search/L3 validation→fresh-seed holdout，候选 harness 快照用 SHA-256 前后校验、`mutation` trust region 限字段/文件/行数，archive 写 state.json/events.jsonl/候选快照/报告，可接外部 proposer；`reader` 是只读 HTML/MD 报告，XSS 隔离，声明不联网/不碰 DSH_HOME。边界：replay 快照只含 Git 跟踪及未忽略文件（不含 gitignored 依赖/数据库，拒绝子模块/符号链接/合并冲突）；**不同工作目录不隔离凭据、网络、绝对路径或外部服务**。`replay`/`reader` 可选装为 DSH bundle，`eval`/`orchestrator` 只是 Node CLI；各包版本独立发布，作者称 replay 支持 DSH 0.3.0-rc.5。可作评测/回放/归档适配器候选，但 spec 的 `command` 是任意命令执行，必须按代码审计。

**@metaharness/darwin**：不是 DSH 插件；固定模型，每代只变异 7 个允许的策略文件之一（planner、contextBuilder、reviewer、retryPolicy、toolPolicy、memoryPolicy、scorePolicy），目录里只允许这 7 个文件，拒绝符号链接与敏感内容；评分器是冻结纯函数，变体只能“提议”权重、不能自评；晋升要同时满足超父本+delta 0.05、安全分≥0.95、测试通过率不降、无 blocked actions；未晋升者保留在归档。安全门是执行前静态检查 + 写盘前生成代码检查 + 无 shell、清洗环境的子进程；0.16.1 的 agent sandbox 需 Node≥22 和 OS 网络沙箱。对 dsh-rsi：可借鉴有限变更面、冻结评分器、归档谱系；其 benchmark 数字是作者声明，不能外推。

**横切：dsh-mnemon / skill-distiller / memory-compiler**：dsh-mnemon 将 runtime memory 每轮注入、Project Documents 按需检索；实验性 Skills 自进化**默认关闭**：从会话生成建议→task Agent 起草 `SKILL.md`→与当前版本回测→默认人工 Adopt，可选自动采纳仅限“完整且不回归的回测”，保留版本可回退；技能市场可装 skills.sh/GitHub 等技能并预览；README 明说 Sources/Strategies 是受信任的进程内 JS，非沙箱。skill-distiller（`/skill-distill`）与 memory-compiler（`/memory-compile`）是只读 slash 报告，只出技能草稿/记忆条目，不写记忆、不自动注入；声明只读会话元数据、无网络、脱敏凭据样式值，但 `engines.dsh` 为 `>=0.2.0-rc.2 <0.3.0`，**不含 0.3.0-rc.5**；示例输出含语义内容，与“只读元数据”的声明需审计源码。启发：生成停在“可评审草稿”，配合 diff、回测、版本回退、人工采纳。

### 2.3 评测与观测

**dsh-eval 0.5.41**：兼容声明最明确——`engines.dsh: ^0.3.0-rc.5`，peer 为 `@deepseek-ai/* ^0.3.0-rc.5`。每个 case×trial 起一个 `dsh` 子进程，在私有临时 workspace + 隔离 `DSH_HOME` 运行，patch 强制 JSONL 持久化与非交互 `workspace-write`/never approval；采集主会话日志并合入子 agent 日志；指标含 task/tool success、steps、tokens、latency、cost 等；脚本检查（工具约束、check 命令、answerRegex）+ 可选 LLM judge；统计含配对符号检验、功效/MDE 下界、seeded bootstrap、Bonferroni；provenance 是 YAML+prompt+workspace+replay log 的 SHA-256；`gate` 做 CI 回归门；keyless replay 用 `dsh-llm-replay` 从 recorded assistant chunks 重放且不能同时开 judge；HTML 仪表盘无外部资源；发布走 npm OIDC（可信发布元数据一致）。数据/密钥：README 未说明隔离 `DSH_HOME` 中 provider 凭据如何注入；`run.json` 含会话轨迹，可能敏感；LLM judge 额度不计入 trial cost；`--allow-external-paths` 默认关闭；Windows 超时只杀直接子进程。是首选评测 adapter 候选，但需钉 0.5.41、审计和试装。

**dsh-agent-observe 0.1.5 / portable-runner 0.1.12 / evaluation-platform 0.1.6**：agent-observe 是 DSH 插件+Web 评测中心，**安装时不下载数据**；打开方案时执行 `git clone --depth 1 --branch main` 标准仓到 `~/.dsh/evaluation/dsh-plugin-evaluation-standards`，创建实验时按 catalog 的 `source.ref` 克隆安全数据集。读 npm tarball 源码确认：标准仓 `ref` 硬编码 `main`，目录已有 `.git` 就跳过更新，无哈希校验；当日 main 的 `catalog.json` 只有一个 profile，数据集 `ref` 为 `v1.1.0`（tag 可移动，不是 commit SHA）。**评测集是运行时下载、非打包**，缓存在 `~/.dsh/evaluation/`。Portable Case Plan 支持 `environment.set`、`workspace.write/read`、`plugin.prompt` 及输出/文件/无密钥断言；每 case 临时工作区，拒绝绝对路径与 `..`。portable-runner 是拆出的零依赖库，只做工作区/setup/host 回调/断言/清理，**从不启动进程或服务器**，CLI 启动外部命令且不走 shell；README 明确 host callback 是信任边界，隔离由宿主负责。evaluation-platform 是本地服务+Docker 评测：catalog 只接受 HTTPS GitHub 源钉到 semver/`vX.Y.Z` tag/40 位 SHA，仅当数据加载，逐文档 SHA-256（expected hash 可选）；每实验独立容器与临时目录，镜像内已含固定 DSH checkout；可 `DSH_EVALUATION_IMAGE` 换镜像、`HOST` 改绑定；README 未提 API 鉴权（默认 127.0.0.1:3000），npm 元数据带 React/antd 而 README 称 console dependency-free。

**dsh-observe 0.2.45**：纯后台 OTel/Langfuse 导出器，不注册工具/命令；订阅 session/event、flush、disposed；默认 `enabled:false`，prompt/completion/reasoning/cwd 默认不采集；入队前脱敏（敏感键、API key/Token/私钥正则、按字段截断），重试后有界本地缓冲；可选远程控制端点默认关。**兼容性不一致**：npm 0.2.45 的 `engines.dsh` 写 `>=0.3.0-rc.4 <0.4.0 || >=0.4.0-alpha.1 <0.5.0`，README main 却写 `>=0.4.0-alpha.1 <0.5.0`（已验证 0.4.0-alpha.1）；0.3.0-rc.5 未获 README 确认。可作可选遥测 adapter，不能作唯一证据来源。

## 3 建议：可复用 / 必须自研 / 不应直接依赖

> 以下均为建议，未在 DSH 实测。

- **接口自研，引擎适配。** dsh-rsi 自持候选 schema、证据记录、baseline 清单、门禁与回滚；评测优先 spike `dsh-eval`（profile 级、最贴 rc.5、统计与 provenance 完整），`@dsh-agent-rsi/replay`+`eval` 作为 checkpoint 级反事实 A/B 的第二 adapter；两者不要同时接，先选一个。`portable-runner` 适合小而定型的 case 执行库。任何第三方都要钉精确版本/完整性哈希、读源码、留许可、在隔离 profile 做 PoC；没有 PoC 不进默认路径。
- **观测与安全评测作为可选端。** 以 DSH session log 为唯一事实源，定义中立证据格式；`dsh-observe` 只做 OTLP/Langfuse 外发适配（默认关闭）；`dsh-agent-observe` 的安全用例与 Portable Plan 思路可用，但其拉移动 `main` 的加载器不能原样复用——自己钉 commit+哈希。
- **官方原语按边界复用。** 用 `cordis_inspect` 做能力自查；用 worktree 做候选隔离 checkout；用 opt-in session-query 做带权检索；auto-review 只能当附加审批层，不能替代人工发布批准；`plugin_manager` 必须由人在场、逐次审批。本机 desktop profile 的 bundle 列表已含 auto-review 与 forge-bundle（内含 worktree），但启用状态仍由用户/预设控制。
- **必须自研。** 改进候选账本与版本谱系（目标、commit、变更面、权限差异、假设、评测、回滚）；独立评审与角色分离；promotion/拒收/回滚状态机与审计；与 review issue、STATUS/PLUGINS 闭环；反奖励黑客（冻结评分器、隐藏 holdout、proposer 不见测试、对照与预算）；插件包完整性与 profile 变更审批。
- **不应直接依赖。** ① `dsh-tool-cordis` 的 mount/unmount：旧契约，模型写插件=任意代码执行，旧 README 自认非安全边界；② `dsh-rsi-memory`、`dsh-mnemon` 作底座：自动注入/改写提示词、记忆或技能，和独立评审、稳定 prompt 前缀冲突；③ `dsh-open-dream-rsi`、`darwin` 作自修改引擎：前者优化任务策略，后者非 DSH 插件；④ 把评测 spec 的 `command`、模型写的策略或第三方数据集当纯数据；⑤ 默认开启自动应用、遥测外发、远程控制。

## 4 安全与供应链红旗

1. **官方 npm `latest` 版本漂移**：`dsh-tool-cordis@latest` 是 0.0.1-rc.1（BSD-3-Clause，带 mount/unmount），rc.5（MIT，只读）在 `next`；严禁裸 `@latest` 安装官方包。
2. **运行时下载、版本未固定/可移动**：agent-observe 标准仓 `ref: main` 硬编码、数据 tag `v1.1.0`、缓存不刷新、无哈希；evaluation-platform 收 tag/semver 且 expectedHash 可选——tag 可移动，评测用例/提示词是不可信输入。
3. **许可缺失/变动**：agent-observe npm license 缺失且 tarball 无 LICENSE；evaluation-platform npm 缺失（tarball 有 LICENSE）；官方包从 BSD-3-Clause 变 MIT。需法务确认。
4. **自动注入/自动改写/外发**：rsi-memory 注入系统提示、写 skills/guards、自动应用并自动回退，会话摘录发给模型提供商；mnemon 每轮注入 runtime memory、可自动采纳技能、从市场装技能；dsh-observe 打开 prompt/completion 会外发会话正文；都是高风险数据流。
5. **“沙箱”不是安全边界**：旧 cordis mount、open-dream 子进程/AST、worktree、replay、portable-runner 回调、dsh-eval 的 command 评测都不是强隔离；需 OS/容器级隔离与凭据隔离。
6. **自动改 profile 的爆炸半径**：plugin_manager 的 Host 代码在进程内、workspace sandbox 外执行，影响整个 profile 的所有会话；auto-review 被卸载时 live Auto 会话会迁移到 Full access。RSI 不得自动调用 plugin_manager 或卸载审批组件。
7. **复现性/统计陷阱**：dsh-eval 的 judge 失败、按 case id+索引配对、`DSH_EVAL_SEED` 是否被采用不确定、并发 subagent replay 非确定；agent-rsi 的统计门依赖样本配对完整。统计显著≠真实改进。

## 5 检索方法、来源与未验证项

**方法**：npm registry 读 `/latest` 的 version/description/license/engines/peerDependencies 与 packument 的 `dist-tags`；README 取 `raw.githubusercontent.com`（main，dsh-eval 为 master，darwin 另读包内 README）；对 dsh-open-dream-rsi 0.4.8、dsh-agent-observe 0.1.5、evaluation-platform 0.1.6、旧 dsh-tool-cordis 0.0.1-rc.1 在内存中读 npm tarball（不解包运行）；本机读随安装版包 README/package.json/src（app.asar 路径）、`dsh-web-app/presets/{standard,cordis}.patch.yml` 与 `~/.dsh/profiles/desktop/{package.json,cordis.patch.yml}`。未调用 `cordis_inspect`，未安装/运行第三方包，未改 profile。所有 URL 访问日期均为 **2026-12-26**。

**来源**：官方本地包 `@deepseek-ai/{dsh-tool-cordis,dsh-experimental-auto-review,dsh-experimental-worktree,dsh-experimental-tool-worktree,dsh-tool-session-query,dsh-plugin-manager}`（README/src/package.json）及 npm packument `https://registry.npmjs.org/@deepseek-ai%2F<包名>`。第三方 README（访问日期 2026-12-26）：

- dsh-rsi-memory：https://github.com/liyanfeng2022-svg/dsh-rsi-memory
- dsh-open-dream-rsi：https://github.com/patrykorwat/open-dream-rsi
- @dsh-agent-rsi：https://github.com/dsh-agent-rsi/orchestrator 、 https://github.com/dsh-agent-rsi/replay 、 https://github.com/dsh-agent-rsi/eval 、 https://github.com/dsh-agent-rsi/reader
- @metaharness/darwin：https://github.com/ruvnet/metaharness/tree/main/packages/darwin-mode
- dsh-mnemon：https://github.com/omdsh-dev/dsh-mnemon
- skill-distiller / memory-compiler：https://github.com/SSHOOTING/dsh-plugin-skill-distiller 、 https://github.com/SSHOOTING/dsh-plugin-memory-compiler
- dsh-eval：https://github.com/hccccc01333/dsh-eval
- dsh-agent-observe / portable-runner / evaluation-platform：https://github.com/dsh-plugin-evaluation/dsh-agent-observe 、 https://github.com/dsh-plugin-evaluation/dsh-plugin-evaluation-portable-runner 、 https://github.com/dsh-plugin-evaluation/dsh-plugin-evaluation-platform
- dsh-observe：https://github.com/PerryLink/dsh-observe
- 标准/数据集（agent-observe 源码引用）：https://github.com/dsh-plugin-evaluation/dsh-plugin-evaluation-standards 、 https://github.com/dsh-plugin-evaluation/dsh-security-evaluation-dataset

**未验证/失败项**：所有第三方效果、测试数、兼容性均未本机复核；dsh-tool-cordis 0.0.1-rc.1 的 mount 能力未运行。GitHub REST 仓库元数据请求 403 rate limit，未取得 stars/archived/pushed_at。`plugin_manager` 只读 `list_plugins` 调用被审批策略拒绝，desktop 启用状态改由安装 preset/profile 文件确认。dsh-observe 的 npm 0.2.45 元数据与 README main 兼容声明不一致；agent-observe/evaluation-platform README 的安装版本（0.1.0 / 0.1.5）落后 npm latest（0.1.5 / 0.1.6），README 与源码可能不同步。未做许可法律审计、未读全量源码/依赖树、未验证 dsh-eval 在隔离 DSH_HOME 下 provider 凭据如何注入。**读取失败的包：无**（全部外部 README 成功）；任务给出的不带 `@deepseek-ai/` 的 3 个官方包名（auto-review、worktree、tool-session-query）在 npm `/latest` 返回 404，实际 npm 名为带 scope 包，属命名问题。
