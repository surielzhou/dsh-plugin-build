# 13 · Relay 如何让两台 DSH 通过同一个仓库交接

> 2027-01-02 静态阅读 [dsh-relay/relay 的 6072a84](https://github.com/dsh-relay/relay/tree/6072a845024ea938d2a4dcafdc3ffd913db80cdf)，对应[方案 C](../../.scratch/dsh-team-research/issues/05-topology-and-trust.md)。本文追踪根目录 DSH 插件，另标出可选 Runner。未安装插件，未执行上游测试或访问真实协作仓库。

**最值得借鉴的是让两个人共用一条能找回原文的交接记录，各自保留工作上下文。** 假设甲负责登录接口，乙接手补测试。乙可以在 Issue 里看验收条件，甲能在发问的那条会话收到答复。若甲的电脑断网，乙接手后还需要知道甲测试过哪个提交、旧 Agent 是否还在运行、谁有权宣布完成。沿代码看，这三个问题的证据分散在不同地方。

## 一、哪些事实跟着仓库走

```text
甲的 DSH                                     乙的 DSH
会话 ↔ Relay Host                           Relay Host ↔ 会话
       │  写 Issue / 评论                 轮询或回读  ↑
       └────────→ GitHub 或 Gitee ──────────────────┘
                  任务正文、指派、原帖和 PR
       两端分别保存请求簿、收件箱、跟进、权限和本机记忆
```

[@dsh-relay/relay 0.1.19](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/package.json#L1-L17) 由 `index.js` 接入 Host，`client.js` 提供 Web 界面。[清单](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/package.json#L44-L70)声明 DSH `^0.3.0-rc.2 || ^0.4.0-rc.1`，多项同伴依赖固定在 `0.3.0-rc.2`，此处未验证本机兼容性。[许可](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/LICENSE#L1-L12)为附加限制的 `LicenseRef-MPL-2.0-NO-CLAUDE`，本文仅分析设计。

- **平台保存共享任务。** 读到带 `relay-task` 标签的 Issue，[taskFromIssue](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L158-L183)优先用正文元数据里的 owner，缺失才取首个 assignee。原生关闭状态决定 `done`，重开后遗留的 `done` 回落为 `todo`。所以网页改指派与改关闭状态，对 Relay 的影响不同。正文同时写入人能读的验收和交付摘要、机器能读的 [JSON 标记](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L57-L90)。HTML 注释只影响展示，能读原帖的人也能取到标记。
- **两端分别保存投递和记忆。** [Host 初始化](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L544-L592)把记忆写入本地 JSON 和 Markdown 镜像，收件箱、挂机期限各自存盘。[请求簿](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L651-L669)和[个人跟进](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L604-L619)也在本机。甲换电脑能从平台读任务，原会话的回信地址与私人提醒还需要本地记录。普通任务协作无需再部署一个团队服务。

## 二、从认领到交接，谁在负责

| 动作 | 对共享记录的影响 | 应如何解释 |
|---|---|---|
| 建单 | [Tasks.create](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L264-L295)先验证父任务支持情况，再创建 Issue，随后指派、挂父任务。后两步失败分别带回错误和已创建的任务。 | 收到 Issue 编号后，可以只补失败的步骤。GitHub 使用原生子 Issue，Gitee 在此路径无法设父任务。 |
| 认领 | [claim](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L338-L357)刷新后拒绝已完成或仍由别人持有有效租期的任务，写入当前账号为 owner 和 executor，转 `in_progress`。 | 有负责人但没有有效租期，仍可被认领。先改 assignee 再[写正文](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L250-L262)，两个请求之间没有展示跨机原子裁决。 |
| 续期、释放 | [默认 1,440 分钟](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L666-L697)。[续期和主动释放](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L359-L395)检查负责人。[过期清理](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L403-L422)再次读取后清空负责人、执行者和交接目标，未完成任务回到 `todo`。 | [在线 Host 启动后每分钟检查](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L3204-L3212)，双方都离线时不能依赖准时清理。回复到帖中的说明尽力发送，租期以正文为准。 |
| 甲请乙接手 | [工具入口](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L2374-L2391)先记目标，再发带编号的请求评论、登记本机请求簿。[acceptHandoff](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/tasks.js#L424-L447)核对目标账号，改指派与 owner，重置租期。 | 这条路径中，发出请求时甲仍负责。乙接受后非空的原 executor 会保留。服务端换了负责人不足以证明甲的 Agent 停止，也没有传输甲未推送的修改。 |

还有两个容易混淆的判断。[任务工具说明](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L2293-L2296)称依赖未完成会阻塞，实际 [DependencyWatcher](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/watch-collab.js#L15-L35)比较快照，把已完成任务编号和交付引用用于匹配，[通知收件箱](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L3183-L3199)。上述 `claim` 没用依赖作为拒绝条件。另有[提案确认](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L2744-L2748)和[直接建单、更新 owner](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L2342-L2355)两条入口，不能把交接流程的条件推广到所有修改。

## 三、怎样把请求送对人，又把答复送回原会话

[平台路由](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/provider.js#L15-L32)允许仓库名带平台前缀。GitHub 的 [Watcher](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/watcher.js#L135-L156)带 ETag 拉通知，处理成功才记为已见。Gitee 的 [Watcher](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/gitee-watcher.js#L180-L223)看线程更新时间、读评论、对照已知 ID 和提及对象，一般先建基线，运行中新增仓库另有追赶分支。两端的事件来源和覆盖范围有区别。

1. **是否投递给 Agent。** [onEvent](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L1570-L1619)从最新评论解析新请求，核对发件人与评论作者、收件人与本机账号。默认入箱。挂机期间且对应行为已获允许才自动投递。[权限映射](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/permissions.js#L13-L53)把 `ask/review/assist` 归到读公开内容，`handoff/delegate` 归到默认询问的 `task.accept`。这里的 review 是请求类型。普通提及加 `/agent` 另有唤醒路径。
2. **投递后能做什么。** [deliverTo](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L1424-L1469)按仓库、帖号和评论划定范围，记录远程触发会话。[只读窗口](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/readonly-guard.js#L17-L42)限制任务工具只能列举，允许针对请求答复，依赖[宿主提供 guard](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L738-L744)。[工具调用前](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L3111-L3151)再按行为询问、拒绝或放行。远程回合里的[发答复或改任务](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/permissions.js#L137-L150)归入默认询问的 `code.publish`。允许投递交接请求仍不能据此自动认领。
3. **答复去哪里。** [RequestBook.receive](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/requests.js#L198-L220)扫描返回的评论，按平台、仓库、帖号、本机账号、原评论 ID 和目标作者配对，识别重复答复。甲原会话已关闭时，[保留到收件箱](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L1471-L1477)，哪怕甲还有别的会话。重启会[恢复待处理项和两种去重记录](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L2864-L2882)，[切换账号](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L3092-L3106)清掉归属不符的队列项。这里能证明恢复逻辑存在，无法推出离线期间每条消息都能送达。

[README 的人工承诺](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/README.md#L116-L123)还要按功能拆开看。个人跟进里的 [claim 和 handoff](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/followups.js#L8-L15)只生成公开评论预览。[批准](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/followups.js#L125-L164)后才可发送，发前持久化 `posting`，[回执不明](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/followups.js#L240-L259)或重启发现中断则标失败，避免重复发帖。这类评论本身不修改租期，审批也只适用于这条跟进路径。

## 四、提交、合并与完成分别证明什么

| 路径 | 触发与结果 |
|---|---|
| 任务完成 | [relay_task update](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/index.js#L2351-L2368)先更新元数据，`done` 再关闭 Issue 并刷新。这里没要求先提供提交 SHA、评审结论或 CI 结果。 |
| 等待 PR 合并 | [GitHub 专用跟进](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/followups.js#L27-L42)的枚举叫 `merge`。[检查器](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/followups.js#L185-L213)区分未合并关闭、已合并、开放、暂不可查。前两种结束等待，只有已合并才比较关注路径。跟进面板点完成只移除本地条目。 |
| 人工合并 | [界面](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/client.js#L4599-L4612)对开放且可写的 PR 提供二次确认，[草稿或明确不可合并](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/client.js#L4568-L4571)时禁用。确认后[请求合并](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/client.js#L3820-L3831)。[GitHub](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/github.js#L322-L332)看响应的 merged 字段，[Gitee](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/lib/gitee.js#L499-L513)在提交成功后回读，回读失败分支也会返回成功。两种结果的证据强度不同。 |
| 可选值班 Runner | 独立的[修复流程](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/project.mjs#L228-L266)测试后[提交并推送](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/workspace.mjs#L152-L165)，创建 PR（[GitHub 显式设为草稿](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/forge.mjs#L76-L87)），把 SHA 与日志交给复核角色。[再次验证后](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/project.mjs#L279-L309)标记作业 `ready`，通知维护者决定合并。普通任务的 `done` 没有调用这套流程。 |

同一条需求可能出现“甲已关 Issue、乙还在等 PR、Runner 已经准备好草稿”。三个状态可以同时成立。对团队最有用的提示，是清楚给出**已经交付的具体版本和仍缺的验收证据**。

### Runner 的“独立复核”具体覆盖什么

[项目端与个人端](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/docs/RUNNER.md?plain=1#L3-L10)有意分工。项目端负责仓库、测试和推送，个人端领取限时推理任务。[安排复核](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/project.mjs#L257-L262)时会排除刚才做修复的个人 Runner ID。[工作池无人接单](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/pool.mjs#L117-L148)时可以[回退到公共推理进程](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/cli.mjs#L80-L85)。[角色排除测试](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/test/runner.test.mjs#L68-L73)和[同一 PR 两次推送的重启测试](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/test/runner.test.mjs#L174-L188)分别验证了分派规则和调用次数。这些断言没有要求另一个人从自己的仓库检出代码。

更细一层看，[默认工作区](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/project.mjs#L322-L325)在打开时[只采集一次文件文本](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/workspace.mjs#L123-L134)。[同一轮的复核输入](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/project.mjs#L228-L261)沿用修改前的上下文，另带提交号、日志和[PR 编号与地址](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/forge.mjs#L74-L88)，没有显式附上修复后的文件或差异。[推理提示](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/agent.mjs#L13-L27)要求仅据输入答复，[执行目录](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/agent.mjs#L92-L108)是临时目录。项目端仍会[在自己的沙箱再测](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/scripts/runner/workspace.mjs#L146-L161)。据此可确认系统区分修复与复核角色，无法仅凭 `approved` 判断第二位成员看过最新差异或在其本机复现了结果。

## 五、测试边界与 dsh-team 可验证的区别

[双 Host 测试](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/test/two-hosts.test.mjs#L1-L23)在同一进程装载两个插件实例，GitHub 和会话接收端用替身。文件头注释仍说只读提问自动送达，[实际断言](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/test/two-hosts.test.mjs#L192-L240)检查先入箱、手动投递，再把答复送回甲的原会话。[交接测试](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/test/two-hosts.test.mjs#L254-L291)直接调用接受工具检查双方看到同一 owner，依赖变化靠替换任务列表。[原会话关闭](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/test/two-hosts.test.mjs#L300-L326)还检查本机标题、路径未随请求发出和重复通知去重。另有[模拟时钟顺序认领](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/test/collaboration.test.mjs#L223-L265)和[收件箱快照恢复](https://github.com/dsh-relay/relay/blob/6072a845024ea938d2a4dcafdc3ffd913db80cdf/test/inbox-persistence.test.mjs#L1-L23)。这些断言没有覆盖两台真机同时抢单或真实平台的审批与合并。

建议先复用“人能读的交接摘要、答复沿原评论回原会话、写入部分成功可补办”三项设计，再拿同一仓库、两个账号比较方案 C 与方案 B。

- **交接同时验证执行权。** 两人同时认领，甲断线，乙接手，甲带着旧结果重连。记录是否出现双重有效认领、旧结果被采纳几次、人工裁决耗时。先试平台记录加人工裁决，若必须无人接手，再测由协调服务按版本条件更新并拒收旧租期结果。
- **验收绑定具体提交。** 让乙审完后甲再推一个提交，以及让 PR 关闭但未合并。记录能否识别过期评审、列出缺失检查、避免误报完成。把负责人、实际执行者、交接时的提交、待验收提交和平台结果逐项列在同一张交接单上。
- **恢复时能解释每个缺口。** 两端错时离线，连续发两条请求，关闭原会话并重启，在评论回执不明时恢复。按原帖编号核对漏投、重复发帖、串会话和恢复所需操作数。平台没有确认的动作保留“待核实”，由人决定是否补发。
