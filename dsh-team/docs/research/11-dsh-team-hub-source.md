# 11 · dsh-team-hub 怎样让多人共用一个 DSH Web

> 2027-01-02 静态阅读 [zhoujianbin/dsh-team-hub 的 64e40ad](https://github.com/zhoujianbin/dsh-team-hub/tree/64e40adaa4cf61ebb0d03430919f7b12c84eafb4)（2026-10-22，MIT）。对应[方案 A](../../.scratch/dsh-team-research/issues/05-topology-and-trust.md)。以下沿普通成员路径阅读源码与测试，未启动网关、修改宿主或执行上游测试。

**它把一个人的 DSH 工作区开放给其他人协助。** 假设甲在自己的会话中改代码，乙可以查看获准的历史、预览文本、把测试建议排入甲的会话。乙若要在自己的电脑上接手同一任务，仍需要另一套机制把代码版本、执行责任和验收证据带过去。这两种“接手”的区别决定了哪些设计值得借用。

## 一、系统分工

```text
管理员浏览器 ── 成员与共享设置 ─┐
甲、乙的浏览器 ─ HTTP / WS ──┴─ Node 网关 ── 同一个 DSH Web
                               │             ├─ 工作区、会话日志、Agent 执行
                               │             └─ 模型额度与宿主账户
                               ├─ 持久化账号、登录、授权、审计
                               └─ 内存中的归属表、流游标与待答事件
```

[包入口](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/package.json#L1-L18)和[依赖](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/package.json#L35-L41)指向 Node.js 22 以上的独立命令行服务。每个浏览器先向网关登录，网关另行维护与上游的连接。管理员有独立管理界面，普通成员的操作经过 RPC 检查，实时更新通过 `remote.mux`。原始会话和工具执行仍在上游。作者明确说明所有 Agent 共用宿主账户与模型额度。[登录及管理路由](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L477-L526) · [成员路由与连接](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L535-L578) · [共享资源说明](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/README.md#L113-L121)

| 状态 | 放在哪里 | 在交接时意味着什么 |
|---|---|---|
| 账号与工作区授权 | 网关配置含 `users` 和 `workspaceShares`，先写临时文件再替换。[结构](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/config.mjs#L12-L30) · [保存](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/config.mjs#L74-L85) | 管理员可改变访问名单，无需改写会话所属人。 |
| 登录与操作记录 | 登录保存在网关本地文件，审计按行追加并轮转。[登录](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/auth.mjs#L5-L37) · [审计](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/audit.mjs#L4-L46) | 网关能追查授权变更与访问决定。一次访问获准不能证明代码已交付。 |
| 工作区与会话归属 | 网关在内存中把 DSH 的工作区快照与会话清单关联，再整体更新映射。[初始化](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L391-L404) · [重建归属](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L160-L180) | 重启后可以从宿主重建可见范围。这份映射只回答资源归谁，不能用来裁决两人争抢同一任务。 |

## 二、从授权到撤销，沿着一次会话看调用路径

**1. 管理员给乙开放甲的工作区。** 保存前，网关重新向 DSH 读取工作区清单，核对工作区 ID 唯一且路径与当前映射一致。管理接口仅接受启用中的普通成员，排除所有者，保存名单并记录操作者。发生变化时要求刷新重试。可借鉴之处是确认按钮按下时再核对人和对象，避免沿用页面打开时的旧状态。[提交前复核](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L357-L370) · [授权落盘](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/admin-api.mjs#L73-L92)

**2. 乙打开历史。** 网关记录会话、工作区、真实目录与父会话的关系。来自清单的归属矛盾会被标为不明确。工作区清单里缺少的子会话，只有在父会话归属明确、子会话目录仍位于相应工作区内时，才可通过这条路径补全归属。历史翻页和实时快照共用 `projectMemberJournalEvent`，按成员可见范围重新构造事件。[归属推导](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/policy.mjs#L139-L191) · [翻页](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/policy.mjs#L678-L690) · [快照](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/remote-stream-policy.mjs#L346-L369)

**3. 乙建议甲补一条回归测试。** 普通成员对共享会话的 `session/prompt` 只能提交排队的纯文本。网关核对内容块的结构及操作方式，未在这条路径看到人逐条预审文本的步骤。成功回执只保留 `accepted: true`。此刻最多能说“宿主已接收请求”，还不能说“甲已接受建议”“测试已执行”或“PR 已通过”。[操作范围](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/policy.mjs#L383-L390) · [消息检查](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/policy.mjs#L425-L442) · [回执](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/policy.mjs#L692-L695)

**4. 甲的 Agent 需要审批。** 网关按会话所有权投递待答事件。回复时复核登录身份、活动连接、客户端、事件与所属会话。决定发往宿主期间阻止第二次答复，上游确认后删除待答项，失败时才释放该次占用。迟到的旧回执不能替新尝试解锁。乙看得到共享历史，并不因此得到代答权。[事件登记](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/remote-stream-policy.mjs#L280-L294) · [回复入口](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L264-L278) · [决定与回执关联](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/remote-stream-policy.mjs#L165-L205)

**5. 管理员撤销共享，或乙退出后换人登录。** 文件预览等操作在上游成功返回后还会复查当前授权。会话流处理下一项数据时再次核对可见性，失去授权即终止该流。退出使旧登录失效，连接收发时再检查账号是否匹配且仍处于启用状态。以上机制限制继续访问，不能证明先前已进入宿主的操作被撤回。[响应复核](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L299-L312) · [流复核](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/remote-stream-policy.mjs#L328-L332) · [退出](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L491-L496) · [连接身份](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L591-L628)

## 三、掉线后能恢复到哪一步

网关启动先同步归属，初始工作区表为空时每 3 秒重试，正常运行期间每 5 分钟重查。会话订阅以快照游标为起点，后续日志序号必须连续。遇到不可投影的事件或序号缺口，网关结束这条流并返回错误。断开连接会清理与之关联的流和待答状态。[归属刷新](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L448-L465) · [序号检查](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/remote-stream-policy.mjs#L358-L395) · [连接清理](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L579-L587) · [关闭处理](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L682-L685)

由此可以区分三个问题。**谁仍可访问**能按最新清单重算。**历史是否连贯**可用序号判断。**断线前请求是否已经生效**则要查执行处的实际记录。在本次读取的网关路径里，未见跨设备任务认领、旧执行作废和按提交验收的统一记录。若乙重新上线，不应仅凭界面恢复就再次发出写入请求。

两个容易误读的界面结果也值得留意。

- DSH 的团队任务及消息经过网关投影，任务修订号、依赖等可以保留，写入范围却主动清空。看到空范围时，接手人无法据此推断没有代码冲突。[任务字段](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/session-journal.mjs#L116-L130) · [团队事件](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/session-journal.mjs#L484-L517)
- 普通成员的用量概览返回了结构完整的零值占位数据。团队测成本时应分开标注“无权查看”“尚未计量”“实测为零”。[占位值](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L26-L43) · [成员返回路径](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L535-L537)

## 四、测试和版本证据的范围

| 上游测试 | 源码中的断言 |
|---|---|
| [共享权限](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/test/policy.test.mjs#L51-L68) | 乙可发送排队消息，不能中断、改名或在共享区新建会话。授权前后所有者不变。 |
| [网关集成](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/test/gateway-integration.test.mjs#L370-L398) | 模拟上游只收到获准的请求。名单持久化，撤销后文件读取被拒，列表恢复为本人会话。 |
| [存量与新订阅](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/test/remote-stream-policy.test.mjs#L52-L71) | 撤销后拒绝新订阅，既有订阅下一项得到错误。 |
| [审批回执顺序](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/test/remote-stream-policy.test.mjs#L488-L526) | 并发答复被拒，失败可重试，旧响应不影响新尝试，成功后不可再次答复。 |

[清单](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/package.json#L1-L8)与[变更记录](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/CHANGELOG.md#L3-L10)均为 0.3.3，项目说明第 13 行还写 0.3.1。作者报告在 DSH Web 0.2.x 上验证。[版本说明](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/README.md#L11-L13)与[兼容自检](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/compat.mjs#L28-L41)只能支持有限判断，自检只覆盖会话列表和工作区订阅，无法证实适配[本机 0.4.0-rc.2](10-team-reference-index.md)。

还要计入宿主升级成本。[项目简介](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/README.md#L3-L5)强调外置网关，但[启动逻辑](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L431-L446)会尝试为已识别的客户端设置包应用[兼容补丁](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/patch.mjs#L131-L166)，并会在部分页面响应中[注入兼容脚本](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/src/server.mjs#L139-L147)。[0.3.2 修复记录](https://github.com/zhoujianbin/dsh-team-hub/blob/64e40adaa4cf61ebb0d03430919f7b12c84eafb4/CHANGELOG.md#L7-L10)还说明，上游新增事件类型曾影响整段历史的显示。对 dsh-team，更适合借用其权限检查和错误反馈，避免维护整套宿主界面与私有会话格式的副本。

## 五、给 dsh-team 的三个验证建议

1. **乙能复核甲的成果，同时保留各自的私有会话。** 甲只分享任务、基线、交付提交、检查结果和待决问题。让乙在自己的 DSH 检出该版本并复核。统计完成复核还需要追问多少次，确认乙无须浏览甲的会话历史。
2. **交接后仍能区分两人的权限。** 甲已把任务交给乙，此时甲的旧结果迟到。保留旧结果作参考，检查它能否覆盖当前负责人、替乙批准本机动作或关闭任务。三项要分别验证。另由 Git 平台独立核对真实合并状态。
3. **恢复时能说清哪些步骤已发生。** 在“已入队”和“已创建 PR、尚未收到回执”处分别断网。恢复后检查能否按任务、执行尝试与提交定位已有证据。无法判断时明确标记待核，记录重复 PR 数与人工恢复时间。

这些是[票 08](../../.scratch/dsh-team-research/issues/08-poc-spike-plan.md)可选的对照场景，尚未实施。
