# E2E 使用摩擦的优化目标

Type: grilling
Status: open
Blocked by: 02, 04

## Question

用户对 2026-12-26 小红书搜索 e2e 提出三个优化点：

1. **过多审核流程**
2. **拉起子 Agent 尝试操作 DSH（点审批 UI）**
3. **耗时很长**

初看当前 session turn 43 的 trace（`session-1511997b…`，后续应复算）：

- 从 `turn/start` 到 `turn/end` 约 **398.5s**；到搜「新中式」Enter 成功约 **263.5s**（4m23s）；22 个 assistant step、21 个 tool call。
- `approval/asked` **2 次**：`subagent`（auto review 拒绝后转人工）和 `cua_run_code`（`/chrome-sites revoke-all`）；另有 1 次 `Chrome site access` 站点授权（来自对话，未在 JSONL 类型里单列）。
- 1 个 UI 子 Agent（`ui-allow-xhs-site`）；`wait_agent` 两次共 **183.4s**；4 次 `cua_run_code` 共 **86.4s**。
- token：input 13,904 / output 11,122 / cacheRead 10,275,584 / total 10,300,610。

需要决定：

- 这些摩擦如何归因到 plugin（站点授权、工具/快照设计、提示词）、DSH auto-review/审批策略、Agent 工作流（自选 UI 子 Agent、重复 snapshot）？不能把平台 auto-review 和插件审批混为一谈。
- 哪些进目标：per-task 人工确认次数、等待/交互时长、UI 子 Agent 数、端到端耗时、steps、tool calls、tokens？是否把「为操作 DSH UI 而拉起子 Agent」定为反模式并设 target=0？
- 哪些不能动：站点授权/高风险审批的安全语义不能弱化；只减少不必要的摩擦（例如避免为授权再起 UI 子 Agent、避免重复提示、优化交互提示），不能绕过权限。
- baseline 之后，这三点各自怎样算「已优化」。
