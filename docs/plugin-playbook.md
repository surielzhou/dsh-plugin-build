# DSH 插件建设 Playbook（v0）

> 工作区级指南，配合根 [AGENTS.md](../AGENTS.md) 使用。`AGENTS.md` 是强制规则；本文件给出阶段门禁、模板与检查表。经验证的新做法请直接改这里并提交。

## 1. 目录模板

```
<plugin-name>/
├── AGENTS.md                # 可选：该插件的局部规则（补充，不得放松全局规则）
├── README.md                # 必须：功能、用法、架构、文档索引
├── STATUS.md                # 必须：进度、下一步、阻塞、验证证据
├── package.json             # 进入 Building 后必须有（DSH bundle 清单）
├── cordis.patch.yml         # bundle 的 patch（或 Host/Client exports）
├── locale/{zh,en}.json      # 插件元数据（title/description/detail）
├── docs/
│   ├── research/            # 调研笔记（带来源）
│   ├── specs/               # 已接受的可开工规格
│   └── adr/                 # 可选：重要且难回退的决定
└── .scratch/<effort>/       # Wayfinder 本地 tracker：map.md + issues/NN-slug.md
```

## 2. 阶段门禁

| 阶段 | 进入条件 | 必须产物 / 证据 |
|---|---|---|
| `Idea` | 想法已登记 | 目录 + `README.md` 草稿（写清问题与范围）+ `STATUS.md`（阶段 `Idea`）+ `PLUGINS.md` 行 |
| `Research` | 决定要做调研/评估 | 调研笔记（带一手来源）、Wayfinder 地图与 tickets；未决问题不能只留聊天 |
| `Spec` | 所有阻塞的开发前决定已 resolved | `docs/specs/<plugin>.md`（接口、权限、验收、里程碑、非目标）+ 用户评审确认 |
| `Building` | 规格确认，有可开工范围 | 可实现的最小 increment、代码、测试/验证脚本；`STATUS.Current` 写具体任务 |
| `Testing` | 有一个可安装的 bundle | 安装结果（`application` 生效）、新 Session/`cordis_inspect` 的实际验证、未验证项 |
| `Usable` | 关键验收场景真实通过 | README 用法实测、已知限制、回滚/卸载方式；用户可用 |
| `Maintenance` | 已交付后继续迭代 | 每次修复有记录、版本/变更说明 |
| `Paused` / `Dropped` | 明确停下 | `STATUS` 与 `PLUGINS.md` 写原因、已完成到哪、如何恢复（若适用） |

> 不要跳阶：没有 `Spec` 不进 `Building`；没有 `Verification` 不进 `Usable`。例外：用户明确要求直接做 PoC，则把阶段标注为 `Building` 并在 `README` 写明是实验 PoC。

> 自 2026-12-26 起，所有插件的实质版本迭代都必须执行评估与跨 Agent 版本评审 issue 流程（[§8](#8-评估优化与版本评审-issue)，规范见 [review-issues.md](review-issues.md)）。

## 3. 两个模板

### `README.md` 模板

```markdown
# <plugin-name>

> 阶段：<Stage> · 状态详情：[STATUS.md](STATUS.md)

## 功能
- 现在能做什么（只写已验证的）
- 规划中（明确标“规划中”）

## 怎么用
安装、启用、调用方式、权限/确认提示。

## 架构
组件与数据流（必要时链接 `docs/specs/`）。

## 文档
[STATUS.md](STATUS.md) · docs/research · docs/specs · map
```

### `STATUS.md` 模板

```markdown
# <plugin-name> — Status

- Last updated: YYYY-MM-DD
- Stage: <Idea|Research|Spec|Building|Testing|Usable|Maintenance|Paused|Dropped>
- One-liner: <一句话说清现在是什么/做到哪>
- Iteration owner: <会话/人>（可选）
- Wayfinder map: <链接，如有>

## Current
（本会话正在做的事；没有就写“无”）

## Done
- [x] 已验证的成果（链接/commit/日期）

## Next
1. 下一个具体步骤（可执行、可验证）

## Blockers / Decisions needed
- 阻塞或还需用户决定的事；没有写“无”

## Verification
- 最近验证了哪些场景、结果如何、哪些仍未验证
```

## 4. 一次迭代的检查表

1. **读**：`AGENTS.md` → `PLUGINS.md` → 插件 `README.md` / `STATUS.md` / 本地 `AGENTS.md` → Wayfinder map → `git log -5`。
2. **决策**：有地图先按 Wayfinder 取票（scan 未阻塞、未 claim 的最小号）。宣称/解决票后更新 ticket 的 `## Answer` 与 `Status`，在地图 `## Decisions so far` 加一行（标题链接 + 一句 gist）。一次会话最多解决一张非 research 票。
3. **开工**：写 `STATUS.Current`；实现最小端到端增量，不打空转补丁。
4. **验证**：跑测试/脚本/真实安装 + 新会话/`cordis_inspect`；将命令与结果写进 `STATUS.Verification`。
5. **更新账本**：`README` 的功能/用法、`STATUS` 的 Done/Next/Blockers、`PLUGINS.md` 的行及最近更新。
6. **提交**：`git add` → Conventional Commit（scope=插件名）→ push；保持工作树干净。

## 5. DSH 质量门（实现阶段附加）

动手前加载 `dsh-doc` skill，并以当前运行版本为准（本机 0.3.0-rc.5）。以下为工作区硬要求（细节以随安装版 `dsh-doc` 的 references 为准）：

- **版本**：写 `engines.dsh`/peer 依赖前先查 `references/dsh-version.md`；按运行版本固定依赖。DSH 自带包与第三方上游依赖都要记录版本。
- **Bundle 与元数据**：`package.json` 声明 `dsh.bundle.patch` 或 Host/Client 导出；写 `locale/*.json` 的 `meta.title/description/detail`；提供原创/合规 icon、detail 文档、`files` 列表。不得用模板占位文案。
- **注册/生命周期**：在 `apply`/effect 内注册并在清理时释放；per-agent 行为放 `agent.ctx`；不要手写 profile 文件或 Session 事件格式。
- **工具设计**：参数描述带约束；返回有界、可回查的结果；不把敏感信息/长 HTML 倾倒给模型；重要权限/破坏性提示前置。
- **验证**：`plugin_manager` 安装→看 `application`/warnings→`cordis_inspect` 或新 Session 实测→核对标题/描述/图标/详情（EN + zh）→`STATUS.Verification` 记证据与未验证项。不要声称“安装成功=完成”。
- **安全**：不打印密钥；不擅自改权限/发布/删除/安装软件；遵守 sandbox 与审批提示；第三方素材保留许可。
- **文档**：README 只写已实现与验证过的能力；规划中的写“规划中”；重大决定放 `docs/adr/`（仅当难回退、有真实取舍、无上下文会困惑）。

## 6. Wayfinder 约定

- 地图：`<plugin>/.scratch/<effort>/map.md`；票据：`<plugin>/.scratch/<effort>/issues/NN-slug.md`。
- 票据头部字段：`Type: research|prototype|grilling|task`、`Status: open|claimed|resolved`、`Blocked by: NN, …`。
- 研究票由 subagent 产出在 `research/<name>` 一次性分支（不合并、不开 PR），结果链接写回 ticket。
- 地图的 `Decisions so far` 是索引：一行一个 resolved 票，链接回 Answer；不要把决定抄得到处都是。

## 7. Definition of Done（一个增量）

- [ ] 用户可见/可调用的行为已实现并**实测通过**（记录证据）
- [ ] README 的功能/用法与实际一致；已知限制写明
- [ ] `STATUS.md` 的 Last updated / Stage / Done / Next / Blockers / Verification 已更新
- [ ] `PLUGINS.md` 的行已更新
- [ ] 没有密钥、生成物、临时文件入库；工作树干净
- [ ] 变更已提交并 push；commit 信息带插件 scope

## 8. 评估、优化与版本评审 issue

- 每个插件都要有自己的评估方案（baseline + 指标 + case 集 + 报告口径）；至少覆盖**权限、工具调用、成本、性能、成功率**。
- 每个待评审版本（`package.json` version + commit）都让其他 Agent 做版本评审；问题用 **GitHub Issue** 提反馈，label `review`，标题 `review(<plugin>@<version>): [<dimension>] <一句话问题>`。
- reviewer 独立提 issue，默认由插件主 dsh 会话处理、验证和关闭。dsh-chrome 采用[分支修复、复测与独立评审分工](../dsh-chrome/AGENTS.md)。设计层面变更另开 Wayfinder 票。
- 每个 issue 必须包含 plugin / version + commit / feature / dimension / 现象与期望 / 复现 / 证据 / severity；不得写入密钥或个人内容。
- 完整规范、模板与关闭条件：[docs/review-issues.md](review-issues.md)。模板文件：`.github/ISSUE_TEMPLATE/plugin-review.md`。
