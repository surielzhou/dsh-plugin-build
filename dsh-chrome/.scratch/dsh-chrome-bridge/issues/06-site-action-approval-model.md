# 站点授权与动作审批矩阵

Type: grilling
Status: resolved
Blocked by: 01, 05

## Question

结合 [DSH 接入与审批钩子调研](01-dsh-integration-hooks.md) 与 [扩展控制面与能力开关](05-control-surface-capabilities.md)，确定可开工的权限模型：

- **站点怎么定义**：scheme+host？是否含端口、eTLD+1、子域、localhost、file://？一次授权覆盖哪些标签/请求？
- **授权选项**：Allow once / Allow for this site / Allow for all sites / Decline 的准确语义、存储位置与生命周期、allowlist/blocklist 怎么维护；没有权限管理页面时，最小可用的查看/撤销入口是什么（配置文件、命令、DSH 设置页等）。
- **动作分级矩阵**：哪些只读操作免确认；哪些动作（点击/输入/提交/导航）默认逐次确认；哪些永远交还用户（密码/验证码/支付/删除/对外发送/权限变更/可疑上传下载等）；history、JS eval、完整 CDP 各自规则。
- **强制点与防伪造**：审批在 DSH 哪个钩子执行、如何从非模型层确定真实 origin 与动作类型（不靠模型自报）、审批上下文如何绑定到具体工具调用；超时/拒绝/中断后如何继续。
- **审计**：记录哪些字段（时间、Session、origin、工具名/动作、允许/拒绝）、脱敏规则、保存位置/保留期、如何清除。

给出推荐的权限状态机与动作矩阵，并请用户确认。

## Answer

用户确认，结合 01（审批钩子）与 05（能力开关）：

1. **站点定义：标准 origin = `scheme://host:port`**
   - 精确到 scheme、规范化的 host（小写）与有效端口；不聚合 eTLD+1，不共享子域，`localhost:3000` 与 `localhost:5173` 是两个站点。一次 grant 覆盖该 origin 在同 profile 内多个 tab/window、多个 Session 的普通用途（tab 归属仍受 Session 限制）。
   - `about:blank` 不算站点（作为新 tab 起点）；一旦导航到 http(s) 就按目标 origin 授权。`file://` 需要 Chrome 允许文件访问 + 显式授权，另行处理；无痕和 `chrome://` 等继续拒绝（05）。
2. **四个选项的语义（Codex 式）**
   - `Allow once`：只允许本次 tool call，不落盘。
   - `Allow for this site`：写 **DSH profile 级持久 grant**（精确 origin），跨 tab/window/Session、跨 DSH 重启有效，直到用户撤销；覆盖普通读 + 普通交互。
   - `Allow for all sites`：写 profile 级全局 grant，覆盖所有 origin 的普通读 + 交互；题面必须显著标注 **Elevated Risk**。
   - `Decline`：只拒绝本次调用，不持久化；不等于加入 blocklist。
   - 5 类高风险（history / 上传 / 下载 / JS 求值 / 完整 CDP）**永不进入 site grant**，每次单独走两选项确认（05）。
   - blocklist 是 profile 级持久设置；命中即 deny、不弹选项；由 `/chrome-sites block/unblock` 维护。
3. **动作分级：Codex 式**
   - 站点 grant 覆盖：只读快照/截图/DOM 文本，以及普通点击、输入、选择、滚动、同 origin 导航（页面级敏感动作除外，见下）。
   - 每次确认（走 `ctx.approval`，只 Allow once / Decline）：history、上传、下载、JS 求值、完整 CDP（已由 05 定为默认关 + 每次确认）。
   - 页面级敏感动作采用 Codex Confirmations 四档：**Hand-off Required**（改密码最终步、绕过浏览器安全屏障）、**Always Confirm at Action-Time**（删除、改权限/账号、CAPTCHA、安装软件/扩展、发送消息/提交表单/评论、订阅、付款、改系统设置、传输敏感数据等）、**Pre-Approval**（登录、浏览器权限弹窗、上传、文件管理、年龄验证等）、**No Confirm**（cookie 同意/ToS、下载文件等）。是否预批准仍以用户初始指令为准；第三档未预批则确认。
   - 强制与防伪造：`tools/pre-execute` 从桥的权威上下文取 `origin` 与动作类别（工具名 + 桥解析的 DOM/元素信息，例如 submit 按钮、password/file input、跨 origin 导航、下载信号），不信任模型自报的 origin；能在非模型层硬判的走上 `ctx.approval`，其余语义型敏感动作靠工具 description + 系统提示约束并记为已知边界。绑定到 `callId` / `exec.signal`，执行前重验 origin；导航/重定向导致 origin 变化即撤销旧授权的本次生效。
   - 超时、跳过、自定义文本、未知选项、无应答器、桥断开、guard 拒绝 → 一律 fail-closed；不得自动重试被拒绝的调用。
4. **最小管理入口：DSH 人类 slash 命令 `/chrome-sites`**（用 `ctx.commands` 注册，不经模型）
   - `list`（显示 profile 的 site grants / blocklist）、`revoke <origin>`、`block <origin>`、`unblock <origin>`、`clear-audit`。不加 Client 插件/管理页面；popup 保留 04/05 的 Connected/Paused/Forget 与能力开关。
5. **审计：最小结构化**
   - 每次 `chrome_*` 调用的 `tool/result.meta` 记 `{at, sessionId, callId, tool, origin, actionClass, decision, reasonCode}`；grant/blocklist 另行 `storageDomain` 持久化；走 `ctx.approval` 的路径自动有 `approval/asked|decided`。
   - 独立审计存 profile `storageDomain` 的环形缓冲：**最多 1000 条或 30 天，先到先删**；`/chrome-sites clear-audit` 清除。**不记**页面正文、截图、cookie、密码、token。

**权限状态机**：`tools/pre-execute` 先过滤 `chrome_*` → 桥权威上下文（失败即 deny）→ blocklist? deny → 高风险开关是否开启/是否需两选项确认 → 有 site/all grant? allow → 否则 `ctx.userQuestions.ask` 四选项 → 精确匹配 label 后持久化/拒绝（异常一律 deny）→ 硬门 `ctx.tools.guard` → 执行 → `tool/result` 写 meta。所有决定回写 Session 内存状态与（如适用）storageDomain。
