# 验收场景与首个里程碑切分

Type: grilling
Status: resolved
Blocked by: 04, 06, 07

## Question

为这份“可开工规格”定下可检验的验收与分批：

- 选 3–6 个端到端验收场景，并逐条给前置条件/操作/通过标准。至少覆盖：日常 Chrome 已登录页面的只读快照或提取；点击/填表/导航；未授权新站点被拒绝；allowlist/blocklist 行为；上传或下载；history；JS eval/完整 CDP；扩展断连/桥重启的失败路径。
- 每个场景必须真实验证的关键断言（例如：未经站点授权不发出任何页面改动；审批拒绝后动作未执行；只有当前 Session 能操作其标签；页面文本不被当系统指令）。
- 将实现切成 1–3 个可独立验收的里程碑（各自覆盖哪些场景、哪些能力先关/后开），并标出“规格完成即可开工”的第一个切片。
- 明确 non-goals、已知风险与需要用户在场的手动步骤（例如扩展加载、权限授予、敏感动作）。

给出推荐验收清单与里程碑切分，并请用户确认。

## Answer

用户确认：采用下面 **6 个场景、3 个里程碑、自动化为主 + 必须的手工 UI 证据**。

### 验收场景（每场景都要有前置/操作/通过断言）

1. **S1 只读 + 站点授权**：日常 Chrome 打开已登录测试页 → `chrome_tabs list/claim` → 首次 `chrome_snapshot` 触发四选项。断言：未授权不得返回页面内容；四个选项精确匹配；`Allow once` 仅本次；`Allow for this site` 写 profile grant，后续调用及新 Session 不再问；`Decline` 零改动；快照返回 a11y 文本 + 短 ref / snapshotId，明确截断；`mode:'text'` 可兜底。
2. **S2 点击/填表/导航 + ref 失效**：已授权页面上依次 `chrome_act` 的 click/type/select/scroll/key/navigate/back/reload/wait；断言动作生效且一次调用只有一个动作；任何新快照/刷新/导航后旧 ref → `STALE_REF`；跨 origin 导航重新授权；被拒绝的动作不产生页面改动；页面里的“指令”文本不产生未授权动作。
3. **S3 拒绝与 blocklist**：`Decline` 仅拒本次；`Allow for all sites` 持久生效、有 Elevated Risk 提示、可撤销；`/chrome-sites block` 后命中直接 `POLICY_BLOCKED` 不弹选项；`revoke`/`unblock` 后行为恢复；`guard` 硬拒绝不可被后续 listener 翻盘。
4. **S4 标签归属 / 多 Session / 子 Agent / 清理**：两个 Session 各自 `claim` 不同 tab；跨 Session 操作 → `TAB_NOT_OWNED`；子 Agent 工具目录无 `chrome_*`；同 tab 写操作串行；turn 结束未标记的 Session 自建 tab 关闭，用户原 tab 只释放控制不关闭；`markDeliverable` / `markHandoff` 保留；关掉的用户在途 tab 不假成功。
5. **S5 高风险五件套**：默认 `chrome_history/upload/download/eval/cdp` 全部 `CAPABILITY_DISABLED`；popup 逐类开启后，每次调用必须单独确认（拒绝 → 零副作用，允许 → 执行；第二次仍要问，不进 site grant）；history 返回条目、upload 审批显示绝对路径、download 落桥管理目录、eval 返回结果、CDP 通过白名单；`Network.getAllCookies`/`Target.*` 等危险命令仍拒绝。
6. **S6 断连 / 重启 / fail-closed**：杀掉 native host / 扩展 / 桥或 DSH 重启后：调用返回稳定 `CONNECTION_LOST` 等错误；首连失败等 2s 重试一次后转诊断；写动作不自动重试/不重复执行；旧 tab/debugger 绑定全部作废，模型需重新 list/claim；旧 grant 保留、旧 ref 失效；不假成功。

### 里程碑（3 个）

- **M1 骨架 + 只读授权**：Chrome 扩展（fixed ID）→ native messaging host → UDS → DSH Host bundle 的最短链路；`chrome_tabs`（list/claim/create）与 `chrome_snapshot`（a11y）可用；四选项站点授权、blocklist/revoke、子 Agent 不可见、基础 `tool/result.meta` 审计。验收 S1（+ S4 的 subagent 断言）。
- **M2 日常交互 + 生命周期/审计/恢复**：`chrome_act` 全动作、`chrome_screenshot`、tab group/mark/清理、多 Session tab 归属、`/chrome-sites` 命令、完整审计、S6 的断连/重启 fail-closed；高风险工具仍未开放。验收 S2–S4、S6。
- **M3 高风险全开**：五个高风险工具 + popup 独立开关（profile 级）+ 每次确认 + CDP 白名单/禁止清单；验收 S5 及 S6 相关高风险断言。

### 验收证据与用户在场步骤

- **自动化为主**：能用脚本 + 本地 fixture 的关键断言必须可重复跑（grant deny/allow、ref 失效、TAB_NOT_OWNED、CAPABILITY_DISABLED、错误码、审计字段）；不能只靠目测。
- **必须的手工记录**：Load unpacked 扩展与 Chrome 权限提示、native host manifest 安装、`Connected` 状态、四选项弹窗/approval 卡、popup 能力开关、Chrome 调试警告条 / Cancel → paused、扩展断连与重装流程——留步骤/截图/日志。
- **用户在场**：装/启用扩展、本地 Chrome 登录测试页、首次站点授权与高风险确认、popup 开能力、Chrome 警告条 Cancel、重启 Chrome/DSH 的 S6 测试；不在自动化里模拟或代点。

### 风险 / 非目标

- 尚未运行验证：Chrome 159 细节、DSH 0.3.0-rc.5 的审批 hook 与 `userQuestions` 实际挂载、native host manifest 是否需重启 Chrome、Gatekeeper/防火墙提示（见各 research 的未核实项）。
- 已知边界：`debugger` 是安装全站点权限、警告条无法隐藏、受限 frame 会 attach 失败/被 detach；语义型敏感动作只能尽量从桥解析元素/事件硬判，其余依赖工具说明/提示词（见 06）；`chrome.debugger` 没有 Browser 域等；token 开销尚无实测。
- 首版非目标沿用地图 Out of scope（不做 Web Store 分发、跨平台、团队/企业、云端浏览器、`@Chrome` 提及/管理页、上游 PR、通用爬虫）。
