# 相同的工具回执能证明什么

2027-01-01 · [结果裁决评审](../../../.scratch/dsh-chrome-architecture/issues/05-evidence.md#answer) · 检出 [e5c12ab](https://github.com/surielzhou/dsh-plugin-build/commit/e5c12ab34b121bb5a23b3c40d729b626ad8ba418)，运行代码与 `1d7f592` 一致。macOS，隔离 Chrome 159.0.8154.113，Node 24.24.0。另用本机 DSH 安装版的真实工具校验器做独立对照。没有启动真实 Agent 或操作个人页面。

## 有哪些结果无法区分

- **一次点击可以对应不同保存次数。** zero、once、twice 在各自的初始快照和事后快照中仅将引用号归一，三组文字逐字相同。错误码、错误消息、动作类别和审计决定序列相同，均只触发一次点击。本机服务却分别记录 0、1、2 次保存。三组都只能报告当前字段为 45，保存次数待核。不得将判定器知道的计数交给模型使用。
- **保存结果和点击返回可各自不同。** rejected 点击正常返回，页面明确拒绝保存。receipt 和 wait 都超时，重新观察时有记录 K 的新版本及目标值。old 中点击前已有 Saved，点击后没有新证据。只要任务包括归因或次数，就要另验这些条件。
- **同样的输入超时可有三个终值。** lost、veto、rewrite 分别为 45、30、40。revert 当时通过字段核验，动作结束后页面回滚。observeBatch 在附加观察失败前已有两步进度，不能把超时解释成两步未执行。
- **许可记录写入失败的停止边界不同。** beforeSingle 使用已有站点授权，许可记录丢失后仍输入一次。beforeBatch 在输入前拒绝。progress 保留首步并停在点击前。terminal 已输入且只剩许可记录。这些是指定故障下的表现，没有撤销真实站点授权。

## 重建条件与观测

复用 [form-e2e 的 Host 和隔离浏览器](../../../test/form-e2e.mjs)。在一次性回环页面加载记录 K，初始服务版本 7、值 30。每例使用全新文档和独立计数。页面地址相同，每次先取一次快照，执行一次 `chrome_act`，最后独立调用一次新快照。每组跑三轮，第二轮反序。共 57 次动作，各组所列结果三次一致。另有 19 次探索，未计入本表。

- **动作。** 设值组将 Limit 从 30 设为 45。批次组在同一计划里再点击 Apply，页面只计点击。独立点击组初始字段已有 45。每次点击由页面按用例发出零次、一次或两次本机保存请求，每次请求将值设为 45、版本加一。新版本提示由服务响应生成。点击事件和保存次数分别计数。观察前等待合成页面的处理结束仅用于固定采样时点。
- **响应。** 适配器在真实 `Input.insertText`、`mouseReleased` 或附加 `Accessibility.getFullAXTree` 完成后丢弃对应响应并抛 `TIMEOUT`，不再派发。只有两组附加观察用 `observe:full`，其余用 `none`。wait 使用 `waitFor.text` 等待不存在的文字 250 ms。veto 阻止 beforeinput，rewrite 在 input 时改为 40，revert 在工具返回后、取新快照前由页面回滚。
- **审计。** 模拟 DSH 注册、存储、持续站点授权和桥传输，实际调用插件策略、绑定、交互与 [SiteStore](../../../lib/store.js#L216-L255)。仅在指定类别的审计记录首次写入时令测试存储抛错一次。只取本次动作的审计序列，排除前后快照，观察许可指同一动作内的 `observe=allow`。带星号的步骤有派发标记。页面事件只列 input 和 click。服务计数由独立于页面的测试逻辑核对，不作为业务界面提供的证据。

| 用例 | 条件 | 工具回执 | 事后字段 / 提示 | 页面事件 | 服务保存次数 | 审计决定顺序 |
|---|---|---|---|---|---:|---|
| value | 设值后保持 | ok · verified | 45 / Ready | 输入 | 0 | allow |
| revert | 设值后再回滚 | ok · verified | 30 / K reverted | 输入 | 0 | allow |
| lost | 丢输入响应 | TIMEOUT | 45 / Ready | 输入 | 0 | allow → error |
| veto | 阻止输入并丢响应 | TIMEOUT | 30 / Ready | 无 | 0 | allow → error |
| rewrite | 应用改值并丢响应 | TIMEOUT | 40 / Ready | 输入 | 0 | allow → error |
| observe | 设值后丢附加快照 | TIMEOUT | 45 / Ready | 输入 | 0 | allow → 观察许可 → error |
| observeBatch | 批次两步后丢附加快照 | TIMEOUT · verified\* → completed\* | 45 / Ready | 输入 → 点击 | 0 | allow → progress → progress → 观察许可 → error |
| visible | 显示新版本 | ok | 45 / K version 8 value 45 | 点击 | 1 | allow |
| rejected | 明确拒绝保存 | ok | 45 / K update rejected | 点击 | 0 | allow |
| old | 保留原有成功提示 | ok | 45 / Saved | 点击 | 0 | allow |
| receipt | 丢鼠标释放响应，显示新版本 | TIMEOUT | 45 / K version 8 value 45 | 点击 | 1 | allow → error |
| zero | 丢鼠标释放响应，无保存 | TIMEOUT | 45 / Ready | 点击 | 0 | allow → error |
| once | 丢鼠标释放响应，一次保存 | TIMEOUT | 45 / Ready | 点击 | 1 | allow → error |
| twice | 丢鼠标释放响应，重复保存 | TIMEOUT | 45 / Ready | 点击 | 2 | allow → error |
| wait | 等待指定文本超时 | TIMEOUT | 45 / K version 8 value 45 | 点击 | 1 | allow → error |
| beforeSingle | 单步许可记录失败 | ok · verified | 45 / Ready | 输入 | 0 | 无 |
| beforeBatch | 批次许可记录失败 | ACTION_FAILED | 30 / Ready | 无 | 0 | deny |
| progress | 第一步进度记录失败 | ACTION_FAILED · verified\* → unattempted | 45 / Ready | 输入 | 0 | allow → error |
| terminal | 丢输入响应且错误记录失败 | TIMEOUT | 45 / Ready | 输入 | 0 | allow |

[单步授权](../../../index.js#L839-L854)、[批次授权](../../../index.js#L1315-L1346)、[进度](../../../index.js#L1681-L1688)和[错误审计](../../../index.js#L781-L796)对审计写入失败的处理有差异。故障由测试适配器注入，不能据此推断真实磁盘损坏、网络中断频率或生产站点重复保存率。

## 框架参数校验

另在 Electron 44.11.5 的 Node 24.22.3 下复用 [Host 测试入口](../../../test/host-actions.test.mjs#L175-L221)，加载安装版 `@deepseek-ai/dsh` 和 `@deepseek-ai/dsh-tools` 0.4.0-rc.2 的依赖与真实 `defineTool`。用模拟存储、桥和调度，实际经过插件预执行与 guard。只统计进入工具包装函数之后的桥请求，排除此前的授权检查。

| 调用 | 包装函数结果 | 进入包装后发出的桥请求 | 本次审计 |
|---|---|---|---|
| `chrome_snapshot(mode="full")` | `ToolArgsError / INVALID_ARGS` | 0 | observe=allow |
| `chrome_snapshot(mode="ax")` | ok | 6，含一次完整 AX 树读取 | observe=allow |

安装版 `@deepseek-ai/dsh-tools/src/schema.ts` 604–607 行先校验，再调用插件执行函数。`pipeline.ts` 373–399 行在调用包装函数之前标记工具体已开始。单看许可、`INVALID_ARGS` 或工具体开始均不足以认定页面执行阶段。适用的历史反例见 [form-v8 复算](../form-v8/README.md)，其宿主是 rc.1。本次对照没有重跑该会话或改判历史结果。

本组实验用临时脚本复用现有入口。未改变正式基准、运行代码、真实 DSH 配置或审计存储。
