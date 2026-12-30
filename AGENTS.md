# AGENTS.md — dsh-plugin-build 工作区全局规则

本文件对本仓库的所有会话、所有插件生效。每次进入本仓库先读本文件、[PLUGINS.md](PLUGINS.md)，以及目标插件目录的 `README.md`、`STATUS.md`（若该目录还有 `AGENTS.md`，也要读）。规则冲突时以本文件为准；局部规则只能补充，不能放松安全与记录要求。

## 1. 仓库布局

- **一个顶级 `<plugin-name>/` 目录 = 一个插件项目**。目录名用 kebab-case，通常就是插件包名（如 `dsh-chrome/`）。
- 插件相关的**全部内容**（调研、规格、Wayfinder 地图、代码、README、STATUS）都放在该插件目录内，不要散落在仓库根目录或别的插件目录里。
- 全局共享的东西放 `docs/`（工作区级规则、模板、playbook）；目前不设跨插件共享代码目录，确需共享时先建设 `shared/` 并在 `PLUGINS.md` 登记。
- 不为实验、临时文档另起顶层目录；临时文件用完删除。生成物、依赖、日志按 `.gitignore` 不入库。
- 当前插件：`dsh-chrome/`（本会话负责推进）。不要改动其它插件的实现；如果必须跨插件修改，要在相关插件的 `STATUS.md` 和根 `PLUGINS.md` 同时记录。

## 2. 每个插件必须有的三份“状态账本”

每个插件目录至少要有：

1. **`README.md`** — 明确 **功能与用法**：这是什么、现在能做什么/不能做什么、如何安装使用、架构概览、文档链接。
2. **`STATUS.md`** — 明确 **进度**：`Last updated`、`Stage`、`One-liner`、`Current`、`Done`、`Next`、`Blockers`、`Verification`。每个有实质变动的会话结束前都要更新。
3. **根目录 [`PLUGINS.md`](PLUGINS.md) 的一行索引** — 每个新建/变更插件必须更新：插件名、目录、阶段、一句话功能、当前重点、最近更新。

统一口径：**功能看 README，进度看 STATUS，全局索引看 PLUGINS。** 不要只在聊天里报告进度，不落到文件就等于没记录。

阶段枚举及门禁见 [docs/plugin-playbook.md](docs/plugin-playbook.md)。只用这些阶段名：`Idea` → `Research` → `Spec` → `Building` → `Testing` → `Usable`；以及 `Maintenance`、`Paused`、`Dropped`。**不许用虚的百分比；未经验证的能力不算完成。**

## 3. 建设 DSH 插件的硬规则

- **先加载 `dsh-doc` skill 再做任何 DSH 插件工作**。DSH 的事实以**当前运行安装版**的文档、源码与 `cordis_inspect` 为准（本机版本以安装包的 `@deepseek-ai/dsh/package.json` 为准）；不要凭记忆、别的版本或网上片段猜 API。
- **以 bundle 交付**：在 workspace 里编写插件包，用 `plugin_manager` 的 `install_bundle` 安装/启用；**绝不手改** profile 的 `package.json`、`cordis.patch.yml` 或在 `$DSH_HOME` 里手写包。`plugin_manager` 的写操作需要用户授权/审批，按工具要求走。
- **按 `dsh-doc` 的插件规范完成元数据**：唯一包名与版本、`dsh.bundle.patch`（或 Host/Client exports）、`locale` 元数据（title/description/detail）、原创或合规的 icon、`files` 列表、以及声明的 `engines.dsh`。缺展示资源或拷贝模板文案不算完成。
- **遵守 DSH 架构原则**：session log 是唯一事实来源；不新增 Session 事件类型；注册/清理用 `ctx.effect` 或 context 所有权；可调参数放 `Config`；UI 只通过 slot 和 host theme token，不自写 DOM、不依赖 Client 包内部模块；长操作要有进度与取消；工具输出要克制、可回查。
- **验证才算完成**：做语法/清单检查 → 按规范安装 → 读回安装结果（`application`/warnings 决定是否生效）→ 用新会话或 `cordis_inspect` 验证真实能力、展示元数据与图标。只“安装成功”不能证明用户看到或能力可用；无法验证的部分明确写进 `STATUS.md` 的 `Verification`。
- **安全**：绝不回显/提交 API key、token、`.env`；`.env*`、密钥、私钥不入库。删除、发布、改权限、安装/卸载软件等需要用户确认。第三方代码/图标/素材要保留许可与归属；固定上游版本并记录。
- **不要自欺**：不要凭猜写“已实现/已通过”；不要把计划能力写进 README 的“功能”而不标“规划中”。发现错误如实记录并立刻修正文档。

## 4. 每次迭代的闭环

1. **定位**：读 `AGENTS.md` → `PLUGINS.md` → 目标插件 `README.md` / `STATUS.md` /（若有）Wayfinder map；`git log -5` 看最近进展。
2. **决策**：若该插件在 Wayfinder 过程中，先读 `<plugin>/.scratch/<effort>/map.md`；一次会话最多解决一张 grilling/prototype/task 票（research 票例外）。未决问题写成票，不埋在聊天或脑内。已定决策要更新 ticket 的 `## Answer` 与地图 `## Decisions so far`。
3. **开工前记账**：把 `STATUS.md` 的 `Current` 更新为下一步要做的具体事项（可以在开始时就写，也可与结果一起提交）。
4. **做最小可用增量**：一次只推进一个可验证的增量；涉及实现时遵循第 3 节；写测试/验证脚本或记录手动验收证据。
5. **验证并记录**：把真实结果、命令、限制、未验证项写进 `STATUS.md` 的 `Verification`，功能变化更新 `README.md`。
6. **收尾**：更新 `STATUS.md` 的 `Done` / `Next` / `Blockers`、根 `PLUGINS.md` 对应行；按第 5 节提交并推送，默认目标为 `origin main`，保持工作树干净。没有新决定就留 `Current` 空白，不要保留误导性的“进行中”。

## 5. Git 与协作

- 主分支 `main` 是共享主线；不要 force-push、不要改写已推送历史。每个连贯增量一个 Conventional Commit，scope 用插件名：`feat(dsh-chrome): ...`、`docs(dsh-chrome): ...`、`fix(dsh-chrome): ...`。
- `dsh-chrome` 的评审修复由 Codex 从最新 `main` 新建分支并推送到同名远端分支，保留 PR 供复测和评审。详见[该插件的协作约定](dsh-chrome/AGENTS.md)。
- 文档改动与代码改动一起记录进度；不要留下未提交的“半截状态”。
- Wayfinder 的 `research/*` 是一次性分支：只放研究产出，不合并进 main、不开 PR；结论/链接由主会话回收进 ticket 与地图。
- 密钥、token、本机凭据、用户隐私数据不进仓库；临时大文件/下载/构建产物用后删除，不入库。

## 6. 常见反模式（不要做）

- 为多个插件共用一个目录或把插件相关文件丢到仓库根目录。
- 只改代码不更新 `README.md` / `STATUS.md` / `PLUGINS.md`，导致下个会话不知道做到哪。
- 按旧版本或记忆写 DSH API、手改 profile、把“安装成功”当“验证通过”。
- 在没有测试/证据时宣称 `Usable`；把 `Blocked` 藏着不写。
- 在 `STATUS.md` 里只写流水账，不写下一步和阻塞；或写空洞的“继续优化”。

## 7. 参考

- [PLUGINS.md](PLUGINS.md)：所有插件的进度总览
- [docs/plugin-playbook.md](docs/plugin-playbook.md)：阶段门禁、目录模板、STATUS/README 模板、DoD 与 DSH 质量检查
- [docs/review-issues.md](docs/review-issues.md)：插件版本评审 issue 规范与模板
- [dsh-chrome/README.md](dsh-chrome/README.md)、[dsh-chrome/STATUS.md](dsh-chrome/STATUS.md)、[dsh-chrome/.scratch/dsh-chrome-bridge/map.md](dsh-chrome/.scratch/dsh-chrome-bridge/map.md)
- DSH 官方随安装版文档：用 `dsh-doc` skill 打开 `references/`；可执行 `cordis_inspect` 查运行中服务的真实契约。

## 8. 插件评估、优化与版本评审 issue（全局）

从 2026-12-26 起，本仓库所有插件（不只 dsh-chrome）的实质版本迭代都必须有「优化 + 评测」闭环，并接受其他 Agent 的版本评审。

- **评测**：按插件自己的评估方案建立 baseline 与指标，至少覆盖权限、工具调用、成本、性能、成功率；改版本前后用同一口径对比。没有 baseline/评测结果不能宣称优化。
- **每版本评审**：每个待评审版本（`package.json` version + commit）都安排其他 Agent 评审。发现问题以 **GitHub Issue** 提交；reviewer 只提 issue，不改插件代码或配置。默认由插件主 dsh 会话负责修复、验证和关闭。`dsh-chrome` 由 Codex 修复、dsh 复现测试并回报结果、Gemini 独立评审。
- **issue 必须说清**：是什么 plugin、什么 version（含 commit）、哪个 feature/tool、哪个评估维度、可能是什么问题、怎么复现、证据和严重度。标题统一：
  `review(<plugin>@<version>): [<dimension>] <一句话问题>`，并加 label `review`。
- 可用维度名：`permission`、`tool-calls`、`cost`、`performance`、`success-rate`、`correctness`；其它用 `other` 并说明。
- **review issue 不是 Wayfinder 票**：Wayfinder 票是 `.scratch/<effort>/issues/` 里的设计期决策；review issue 是 GitHub Issues 上的版本问题反馈。完整模板、severity 与处理闭环见 [docs/review-issues.md](docs/review-issues.md)。
- 安全：issue 不得包含 API key、token、cookie、密码或未脱敏个人内容；证据用 session id + turn/step、reasonCode、命令输出或脱敏截图。
