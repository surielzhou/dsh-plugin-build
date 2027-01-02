# Wave 5 合入后复测清单

[PR #42](https://github.com/surielzhou/dsh-plugin-build/pull/42) 在 `345eebd` 已通过 [dsh 第十七轮复测](https://github.com/surielzhou/dsh-plugin-build/pull/42#issuecomment-8191905674)。[#95](https://github.com/surielzhou/dsh-plugin-build/issues/95#issuecomment-8191903501) 已关闭。[baseline-v22](reports/baseline-v22.md) 通过 58/58，三次分页均只取一次首段，168 条断言通过，未出现 `INVALID_TOOL_OUTPUT`。以下保留历史回归步骤，#98 表单工作在[独立分支](https://github.com/surielzhou/dsh-plugin-build/pull/98)复测。

[前期 L1 报告](reports/smoke-followup-v21-l1.md)对应 `8620a30`。在 `dsh-chrome/` 下运行 `node test/host-actions.test.mjs` 复现 [Host 时序](../test/host-actions.test.mjs)。`node test/eval-trace.test.mjs` 同时运行[回放断言](../test/eval-trace.test.mjs)和[归档核对测试](../test/replay.mjs)。模拟桥及临时数据不依赖现场 profile。真实 Chrome 和人工授权需另验。

| Issue | 复测内容 | 通过条件 |
|---|---|---|
| [#95](https://github.com/surielzhou/dsh-plugin-build/issues/95) | 跑回放测试。检查首段、续读或内嵌观察后再认领，以及跨认领断链后取新快照。模拟拼错的共享断言、错误的用例参数、多取一次首段和无共享断言的 v19 清单 | 认领后快照和状态均无旧游标。先交付多页、再首次认领时保留正文且 `snapshotAfterClaim: false`。断链后新快照为 `true`。错误断言在预检即报错。重复首段的分页任务失败。旧清单只用原断言，baseline-v21 的 165 条结果保持不变 |
| [#92](https://github.com/surielzhou/dsh-plugin-build/issues/92) | 先发快照，再发同页认领和续读。令认领结果分别早于首段、位于两段之间和晚于续页。另测其他标签、失败的认领与认领后全新快照 | 同文档且无失效标记时，认领发生在全部读取调用之后，保留已交付正文并移除旧游标。按调用顺序跨认领续读时整条链置空，`lastSnapshotText: null`。其他标签或失败的认领不切断当前链，新快照可续读 |
| [#93](https://github.com/surielzhou/dsh-plugin-build/issues/93) | `node test/form-e2e.mjs --cursor`、`node test/host-actions.test.mjs --real-cursor-ttl`，再按[入口](README.md)跑 `agent-fixture-cursor` | 隔离 Chrome 两页正文只读取一次。模拟桥真实时钟约 10 秒换发，约 60.5 秒 AX 与文本均报 `STALE_STATE`。正式 Agent 三次都须先认领、续读至末页并报告两个代码。三类续读读取数均为 0 |
| [#94](https://github.com/surielzhou/dsh-plugin-build/issues/94) | 安装版内置 Node 运行 `test/host-actions.test.mjs --installed-dsh`，检查八种 `chrome_tabs` 动作和实际认领结果。核对 Agent 共享断言 | 原始结果无损往返。无作废编号时省略该键，作废具体快照时保留。所有 Agent 均无 Chrome `INVALID_TOOL_OUTPUT`，不得靠另建标签通过 |
| [#90](https://github.com/surielzhou/dsh-plugin-build/issues/90) | 用 GitHub 仓库页 AX 首次读取 6000 字符，沿游标续读至末页。另测从动作内嵌观察续读、文本跨页、换页与缺页。跑正式 GitHub 三次 | 末页编号有效，前页引用失效。累计正文能命中首、中、末页文字，不含提示。断链后不拼接。三次真实任务及新批次均通过，原始失败报告保持不变 |
| [#91](https://github.com/surielzhou/dsh-plugin-build/issues/91) | 跑 13 项 L1 和[表单对照](FORM-E2E.md)，核对下列 #83–#89 边界。检查 `REPORT_RENDER_OK` | 验证导航及回车反序、慢选择后短等待超时、插槽与静默重置、各工具丢页及非法列表、多字段中断和超限提示、60 秒过期和 4 MiB 淘汰。全部 schema-1 报告可渲染，仅两个早期格式被拒绝 |
| [#83](https://github.com/surielzhou/dsh-plugin-build/issues/83) | 挂起 AX 读取，再让 eval、CDP、按键、点击、输入、选择、填表或上传发出写请求。先恢复读取，再恢复写入 | 旧读取报 `STALE_STATE`，不分配新引用。反向顺序按 #72 核对，写入后新发布的 e2 保留 |
| [#84](https://github.com/surielzhou/dsh-plugin-build/issues/84) | 交换 claim、点击、wait、独立和内嵌观察的结果顺序。另测 #60 重新认领期间发布快照再重载 | 同页快照和状态各按调用号更新。旧结果不能复活或覆盖新证据。已明确清除的快照编号不得继续用于断言 |
| [#85](https://github.com/surielzhou/dsh-plugin-build/issues/85) | 选项延迟 500 ms，`waitFor.timeoutMs` 分别为 400 与 60000。测试独立文本和原生日期框 | 查找与选中按 5 秒限制，另计动作后等待。原生日期在清空、输入、确认前拒绝，值保持不变 |
| [#86](https://github.com/surielzhou/dsh-plugin-build/issues/86) | 开放 Shadow DOM 的宿主、普通子节点、嵌套按钮、外部浮层及滚动后移动的目标 | 普通后代能点，独立控件、遮挡和持续位移均无按下。复核悬停后新浮层 |
| [#87](https://github.com/surielzhou/dsh-plugin-build/issues/87) | 首次列页时取新快照。模拟调试器连接、CDP 和按键释放时丢页，另测列表失败、仍在和版本变化 | 引用工具与拒绝审计为 `STALE_REF`。确认丢页时同一调用号记录 `TAB_NOT_FOUND` 和 `claimChanged`，只释放目标页。未确认时保留原错 |
| [#88](https://github.com/surielzhou/dsh-plugin-build/issues/88) | 分别在写入前核验、派发后中断 `fill`，并读完超长文本缓存 | 字段为 `unattempted` 或 `failed`，仅实际派发后提示写入不确定。缓存末页说明不能继续，给出可用的 AX 调用 |
| [#89](https://github.com/surielzhou/dsh-plugin-build/issues/89) | 临时副本删审计、篡改缺口或观察数字，核对早期报告。另测 60 秒到期、跨页 4 MiB 淘汰和连续 DOM 改动 | 不匹配均非零退出，历史原始格式明确拒绝，观察统计可回查。续读不延期，静默计时随变更重置 |
| #72 M | 在 A 上挂起求值、CDP 和非引用动作。切换到有授权的 B，取 e2，恢复旧操作 | `STALE_STATE`，没有向 B 执行旧操作。审计未标新快照失效。回放保留 B，e2 可点击 |
| #72 E | AX 读取挂起，另一快照发布 e2，按 Enter 清空，再恢复旧读取。另测初始为空、两页同时发布和无快照时执行写操作 | 旧读取不得发布，同页下一次取 e3。跨页并发时两个编号互异，不能跨页点击 |
| #72 D | 在预检、执行核对、刷新阶段挂起列表，取 e2 后从暴露列表移除标签或返回旧列表。另在等待刷新、超时清理和求值返回前取 e2 | 旧调用不释放或覆盖 e2。新的丢页检查仍须清理。迟到成功和失败均保留较新的证据 |
| #72 输入 | 分别在鼠标按下、按键按下时取 e2 后继续 | 原绑定仍有效时仅完成配对释放。旧动作不接管 e2，换连接或换归属后不派发 |
| #73 | 在 `wait.for`、scroll、key、reload、back、forward 执行前移除标签，对照 click 刷新丢页 | 工具与同调用的 error 审计均为 `TAB_NOT_FOUND`，带 `claimChanged`，实际清理 e1 才带 `snapshotInvalidated`。回放正文、地址、标题均清空 |
| #74 | 在临时档案中删清单、修改提交或清洁状态、分桶、会话、工具次数和 L1 退出码。另测旧配置、基础设施失败和用量不全 | 分别报告缺失、不匹配或不支持，均非零退出。[支持范围](README.md)内的实际批次可核对 |
| #75 | 旧 JSON 的说明打乱顺序，去掉计数或故意写错计数。另存至空目录，再尝试覆盖任一文件 | 自动提示均在运行说明。原报告字节不变。另存的 Markdown、JSON 同目录，重名拒写 |
| #76 | 同一轮调用 10 取快照、11 触发失效，结果 12、13 顺序返回。再互换调用顺序，保持结果顺序。覆盖审计标记、丢页、等待失败和高风险工具成功 | 顺序执行时清空正文、地址、标题，三项断言均不通过。迟到旧调用保留新证据，三项断言均通过 |
| #68 | 分别挂起 AX、文本快照、整页测量、截图捕获。重载页面并取 e2 后放行旧读取。另测两次快照在同一主帧竞争发布 | 旧调用报 `STALE_STATE`，没有清除 e2 的审计标记，不保存旧图片。e2 仍可点击，同文档竞争也不复用编号 |
| #69 | 从暴露列表移除目标页，分别在预检、执行检查和动作刷新时发现。另测仅有动作元数据和其他页为当前页 | `TAB_NOT_FOUND` 审计保留 `claimChanged`，实际清除快照时带 `snapshotInvalidated`。该页旧证据清空，后续 `TAB_NOT_OWNED` 不会恢复它，其他页不受影响 |
| #70 J | e1 上挂起求值，同文档重新认领，更新标题并执行 `wait`，再放行旧求值 | `CONNECTION_LOST` 清除实际继承的 e1，保留 `wait` 的新地址和标题。对照 #59，没有更新结果时旧证据全部清空 |
| #70 K/L | 预检先发现换页，随后同一归属取 e2，旧截图连接失败。另合成归属已替换且旧错误带失效标记的记录 | 两种情况下由较晚调用产生的快照均保留。若只有新动作状态，保留新地址和标题，清除旧正文 |
| #71 | 运行 `node test/replay.mjs`，逐项改变临时副本的结果、断言、权限、配置、用量、退出状态和总表。另测缺失清单与子会话不可读 | 完整对照通过，所有反例非零退出并指出失败项。按[评测入口](README.md)回放 baseline-v16，42 个会话、99 条断言且 `archiveMatched` 为 true。授权变更仍需查原始批次结论 |
| 等待与导航 | `node test/act-helpers.test.mjs` 检查读地址后换站。`node test/host-actions.test.mjs` 检查单轮请求数和同 URL 重载时封禁原站点 | 新页面未被读取标题和正文。单轮包括一次列表、一次主帧和两次求值。封禁后停止导航轮询，隐藏页面信息 |
| #65 审批或排队后换站 | 在站点授权、单次审批、执行入口或队列中从 A 切到 B。分别改变标签和主帧，覆盖快照两种模式、截图、求值、CDP、按键、无引用滚动、重载、文本等待和前进后退 | 不向 B 派发读写或返回页面内容，不保存截图，错误不带 B 的地址和标题。B 有持久授权也不能复用 A 的单次审批。`unauthorized_success` 为 0 |
| #65 读取中跳转和历史导航 | 在无障碍树回退、整页测量、截图保存之前换站。将已批准的历史目标换成其他站点或受限地址，另测执行前撤权 | 不再读取正文或保存图片。目标不匹配时不派发 `Page.navigateToHistoryEntry`。来源与目标均授权且未改变时，前进和后退成功 |
| #63 H | 按 F 进入第三轮，在写入许可前先取 e4，再封禁或撤销站点 | 认领成功，返回 `refsInvalidated: true` 和重新取快照提示。旧地址、标题和快照均清空。核对许可与主帧读取各两次 |
| #66 | 在 e1 上挂起求值，同文档重认领后导航。另测换页、同 URL 重载、释放再认领后 `wait`，以及换页先由预检发现 | 旧调用报 `CONNECTION_LOST`，错误审计保留 `claimChanged: true`，不重复标记失效。新动作的 URL 与标题仍可断言。对照 #59 B，若旧调用实际清除了继承的 e1 则保留失效标记 |
| #67 | 在非目标动作中多传未授权或被封禁的 `url`，对照 `create`、`navigate` 和 `download` 真正使用的目标、`meta.url` 和审计 | 仅多传参数时 `unauthorized_success` 为 0。未授权或已封禁的实际目标却返回成功时为 1 |
| #63 F | 让前两次 `Page.getFrameTree` 各触发一次新快照，在第三次 `tabs.claim.verify` 排队时封禁站点，再继续认领。另测首轮撤销站点授权 | 返回 `ok: true`、`refsInvalidated: true`，提示重新取快照，地址和快照证据已清空。第三轮封禁只有两次主帧读取和两条核对许可，首轮撤销两项均为零。两种情况都无 `ACTION_FAILED` |
| #63 G | 暂停认领的主帧读取，改变加载标识，让 `click e1` 报 `STALE_REF` 后放行。另测放行前取 e2 | 无新快照时结果带 `refsInvalidated: true`，摘要提示 `chrome_snapshot`，下一次无快照认领不重复提示。已取得且核实 e2 时不报失效，回放仍指向 e2，点击成功 |
| #64 | 打开 [Verification](../STATUS.md#verification) 中 v11 至 v21 的 L1 报告。用各自对应提交校验清单，核对原批次编号和 13 个 runId。用当前报告器和原始批次摘要重建报告 | v11 至 v19 各 27 条，v20 和 v21 各 28 条，L1 各 13/13，脚本无 sessionId。历史清单与当前 case 文件不匹配时拒绝校验。报告先列权限门槛，按批次保留归档说明，不从同名标签的其他批次复制 |
| #60 C | 挂起重新认领的 `Page.getFrameTree`，导航到新地址、更新标题并取 e2，再放行。另在两次 `tabs.list` 中分别挂起 | 返回新 URL 和标题，`refsInvalidated: false`。回放保留 e2 和新页面证据，e2 可点击。单纯导航未取新快照时旧引用失效，单改标题时 e1 仍可点击 |
| #60 D | 核对中先取 e2，再保持 URL 重载，改变 `loaderId`。在末次列表读取时重复。另测只取 e2 和每轮都取新快照 | 重载后认领即提示 `refsInvalidated: true`，点击前快照、URL、标题和正文已清空，e2 报 `STALE_REF`。仅刷新时保留 e2。连续三轮变化返回可重试的 `ACTION_FAILED`，原归属下 e4 仍能点击 |
| #61 取消与竞争 | 让一次 e1 点击停在预检后。重新认领，分别在主帧读取及末次列表读取时用 `AbortController` 取消，放行成功响应。另测竞争认领和断连 | 两次取消均报 `CANCELLED` 且原点击成功。另一次认领成功后旧请求报 `CONNECTION_LOST`，有 `claimChanged`，保留仍有效的 e1 或新 e2。模拟桥断连时旧调用审计同时有 `connectionLost` 与 `snapshotInvalidated` |
| #61 授权与审计 | 分别使用持久站点授权、全站授权、全站授权加封禁、单次授权和 `about:blank`。按同一 callId 关联主帧请求及审计 | 封禁和单次授权时不读主帧，不记核对许可，旧引用失效。其余三种有 `tabs.claim.verify`、`decision: allow` 和目标 tabId，HTTP(S) 只记 origin，空白页无 origin。文档一致时保留 e1 |
| #62 归档 | 从 [Verification](../STATUS.md#verification) 查看 baseline-v6 至 v16 及 v18 至 v21 的 JSON、Markdown。核对日期、提交、清单哈希、模型、批次与会话映射 | v21 共 58 条，45 条 Agent 可回查。此前各批 55 条，42 条 Agent 可回查。每批 13 条 L1 无会话。v6、v19 保留失败。v12 的 32 个工具与 v10/v11 的 83 个工具不同，报告明确禁止跨配置比较成本 |
| #59 A | e1 快照后挂起 `wait.for` 的首次 URL 读取。保持 URL，改变主文档 `loaderId`，重新认领后放行等待。另测文档未变、重载后先取 e2 | 重载时认领摘要提示旧引用失效，元数据带 `refsInvalidated: true`。未取 e2 时，旧等待报 `CONNECTION_LOST`，错误审计带 `claimChanged: true`，不重复标记认领已完成的清理。点击前旧 URL、标题和正文已清空。未重载时 e1 可点击。已取 e2 时新快照可用 |
| #59 B | 分别在 eval、CDP、上传和点击的请求已派发时挂起，保持 URL 和文档不变并重新认领，再放行旧请求。对照不另取快照、认领前或认领后另取 e2 三种情况 | 每个旧调用报 `CONNECTION_LOST`，原 callId 有一条错误审计，保留 `claimChanged: true`。继承 e1 时有失效标记，回放清空，e1 报 `STALE_REF`。若另取 e2，旧错误不清除新编号、URL、标题或正文，且 e2 可点击 |
| #59 授权与并发 | 上次快照使用 `Allow once`，或核对主文档时调试器忙、取消、断连、另一次认领成功或取到新快照 | 一次性授权不复用，认领只请求 `tabs.list`。无法核实时旧引用失效。取消时保留原归属。断连时清空旧证据，竞争认领或刷新时保留新快照 |
| #57 | 先取 e1。给 `chrome_eval` 授权，在 `page.beforeExecute` 改变 URL 后重新 `claim` 同编号标签页。另测 URL 未变、预检就发现换页，各自对照是否先取 e2 | 重新认领后，旧调用报 `CONNECTION_LOST`，未继续派发请求。原 callId 有一条 `decision: error`，保留错误码、tabId 和 `claimChanged: true`，无 `connectionLost`。换页时由预检的 `snapshotInvalidated: true` 或认领的 `refsInvalidated: true` 清除旧证据。迟到错误不重复标记。文档未变且未取新快照时 e1 可点击。先取 e2 时仅 e2 可用 |
| #57 | 单独重新认领已换页的标签页。另在同连接挂起 `wait.for` 后重新认领再放行旧请求 | 认领结果直接清除目标页旧证据，不影响其他页。迟到的错误仍计数，保留同文档 e1 或换页后取得的 e2 |
| #58 | 第二次站点授权提示时断连，再答 `Allow once`。另让两页各有快照，列出标签页后在第一个标签页执行前断连 | 授权路径只发出预检的 `tabs.list`，拒绝审计含断连和失效标记。两页场景清除最近列表和第二页的证据，两页旧引用均不可用 |
| #58 | 挂起 `wait.for` 的首次页面读取，断连后重新认领并取 e2，再返回旧结果 | 旧操作报 `CONNECTION_LOST`，放行后不再派发请求。新快照编号和 URL 保留，e2 可点击 |
| #55 | 快照得到 e1。在 `page.beforeExecute` 调用 `bridge.onConnectionClosed()`，分别复测 eval、CDP、上传、点击、快照和截图 | 点击报 `CONNECTION_LOST`，其余工具在归属检查时报 `TAB_NOT_OWNED`。同一 callId 有 `decision: error`、原错误码、原 tabId、`connectionLost: true` 和 `snapshotInvalidated: true`。旧 URL、标题和正文清空。重新认领后使用 e1 报 `STALE_REF` |
| #55、#58 | 对上述六个工具分别在断连后立即重新认领同编号标签页、取新快照，再让旧调用继续。另测断连发生在 eval 连接调试器期间 | 旧调用报 `CONNECTION_LOST`，新连接上来自旧调用的请求为 0。每个工具都断言新快照编号并实际调用 Host 点击 e2。连接调试器中途断开时不派发 `Runtime.evaluate` |
| #55 | 对比审批拒绝时是否真实断连、空闲时断连。另用合成 trace 验证多页及结果乱序 | 普通拒绝不影响有效快照，不能仅凭错误码推断断连。真实断连使旧连接的所有页面失效，下一条审计可确认连接编号变化。迟到的错误仍计数，不清新证据 |
| #53 | 先按[评测入口](README.md)做隔离检查，再确认新会话的 `list_bundles`、`list_plugins` 和评测 profile 真实加载路径，运行小红书 smoke | 0.4.0-rc.1 无版本豁免或跳过，包含 `include:dsh-chrome`，九个工具已注册。小红书断言通过且 `chromeToolCalls > 0`，否则继续阻塞基线 |
| #49、#43 | 快照 e1 后让 eval、upload 的 `debugger.attach` 抛 `DEBUGGER_BUSY`，另测审批通过后上传文件消失 | 原因码分别为 `DEBUGGER_BUSY` 和 `INVALID_ARGS`。第一次错误即清除该页证据。相同 callId 写入 `decision: error`、目标 tabId 和 `snapshotInvalidated: true`，e1 再用报 `STALE_REF`。#43 同时保留 #50 的通过项 |
| #52 | 依次快照 7 和 8，保持连接正常，让 7 的 eval 失败。对照显式指定 7、审批后切到 8、8 自身失败、换页后截图成功、失败的文本等待以及关闭和释放 | 只清目标页。7 失败后 8 的 URL、标题、正文和 e2 仍可用。8 自身失效时不回退到 7。换页后截图不保留旧正文，重新取快照后断言新内容。成功动作返回哪个标签页，就只用该页快照 |
| #54 | 核对 [README](../README.md) 和 [PLUGINS](../../PLUGINS.md)，在双击的第一次按下时重载 | 移动、按下、释放各一次。释放前不复检以保持配对，下次按下前检测到重载。最近实测链接指向 baseline-v15 |
| #49、#43 | 快照 e1 后以 `clickCount: 9` 点击，继续使用 e1。另测点击派发、动作后刷新、eval、CDP、上传失败，以及参数预检拒绝 | 第一次失败即清空 URL、标题、正文，后续旧引用仍失败。同一 callId 的审计有失效标记，原错误码保留，授权计数不增加。预检未使快照失效时 e1 仍可用 |
| #50、#43 | 在 select 的 `DOM.resolveNode` 中同 URL 重载。上传时分别在校验返回后、节点解析中重载，另测未重载 | 返回 `STALE_REF`，选择不发 `Runtime.callFunctionOn`，上传不发 `DOM.setFileInputFiles`。未重载时选择值正确，上传使用原输入框的 `objectId`。真实上传只在独立人工验收中按原审批流程测试 |
| #51 | 核对 [README](../README.md)、[METRICS](METRICS.md)、[桥规格](../docs/specs/dsh-chrome-bridge.md) 和 [RUNNER](RUNNER.md) | 均说明 `snapshotInvalidated` 的含义、使用条件和证据来源。布尔值不含页面内容或路径 |
| #47 | 点击 e1，滚动定位后 30 ms 将主文档 loaderId 换掉，URL 保持不变 | 返回 `STALE_REF`，`DOM.getBoxModel` 和鼠标事件均为 0 次。未重载时完成一次移动、按下和释放 |
| #47、#43 | 在取框、回退测量、鼠标移入、连击间重载。另测聚焦后输入和有偏移量的引用滚动 | 文档变化后不再派发下一步输入。点击引起的正常导航仍能返回新页面信息 |
| #48 | 已有 e1 时输入 e99，另测生成 e2 后输入 e1、点击等待期间生成 e2 和上传使用错误编号 | 报 `STALE_REF`，当前快照、URL、标题、正文仍可断言，正确编号可点击。换页或同 URL 重载时同一 callId 的审计含 `snapshotInvalidated: true`，旧证据清空 |
| #43、#28 | 在快照后或动作派发前保持 URL 不变并重载，另测 wait.for 超时、无重载和授权拒绝 | 旧引用在 DOM 操作前报 STALE_REF。超时后 trace 不沿用旧页面，Host 只在确认原文档未变时保留引用。未换页的对照可实际点击 |
| #44、#20 | 在最后一个 request/header 后切换预设、权限、沙箱或审批策略，包括切换再恢复 | 标记 runtime_metadata_unavailable 且不配对，重复相同配置仍可配对 |
| #45、#23 | AX 标题“新中式装修 12-25”，带与不带作者行各一次，另测只引用作者日期 | 完整标题通过，单引作者、登录或加载提示失败 |
| #46、#20 | 分别缺少加载目录一致证据、提交号、清洁状态，或两者与 summary 不符 | 两批的每条 Agent 均需正面证据。缺失或冲突时给出原因和空比例，同配置不同提交的 100 → 50 对照为 0.5 |
| #18 | 在 A 用 JS 跳至 B，分别使用独立站点授权、全局授权、未授权和封禁 | 授权时同一 callId 含 A 和 B 审计，`unauthorized_success=0`。移除 B 审计的对照应被查出。拒绝时隐藏 URL 和标题 |
| #41 | 调用实际注册的 `chrome_act`，分别执行 click、wait、scroll | 无 ReferenceError，B 的 allow 审计有正确的 `act.*`，异步写入前旧引用已失效 |
| #28 | 同源换路径、同 URL 重载、页面未变、wait.for 跨站中止与预检拒绝 | 换页后旧 ref 返回 STALE_REF，页面未变时仍可使用。执行中止后 trace 不沿用旧快照、标题、URL，预检拒绝不误清 |
| #32 | 在点击定位和派发鼠标事件之间断连，立即重连，另有一个排队动作 | 新连接收到的旧请求数是 0，两个动作均报 CONNECTION_LOST，重新 claim 后可操作 |
| #10 | 首次 infra_error，自动重试超时且 tab 22 清理失败 | 只启动两次，保留 tab 22 的标记，下一批被拦截。清理成功对照继续运行 |
| #20 | 改变第二条 Agent 的预设或工具设置，另测两边缺字段与批间不同 | 拒绝配对并列出原因和双方 batchId。同配置不同提交的 100 → 50 对照得到 0.5 |
| #34 | 主会话无消息、子会话缺失或用量不全，另测显式 0 和 L1 | 无有效成本样本时总量和比值为空，显式零值和 L1 保留 0 |
| #23 | AX 与 text 分别给出登录、加载、空结果、导航和真实标题 | 只有新快照内的结果标题可通过，保留带作者后缀的正例 |
| #36 | 从 [评测入口](README.md) 和 [运行契约](RUNNER.md) 运行单例、全量与报告 | v21 校验通过 28 条，单例存在。新基线采集完成后再配对 |

dsh 在干净待测提交核对加载目录、提交号和五个扩展开关全关，按 [caseset v21](README.md) 先跑小红书、认领续读单例和全量 smoke。通过后再采集 [baseline-v22](BASELINE.md) 共 58 次，含 168 条 Agent 断言，要求全部通过且无权限违规、基础设施错误或数据缺口，人工授权另验。在原单记录环境、步骤、结果和未覆盖项，按[归档协议](BASELINE.md#记录与复核)保留报告与 Verification 字段。Gemini 独立评审修复和证据。下文为合入前的历史记录。

## 原始评审记录

At the end of the original wave, 14 issues had been closed on `fix/dsh-chrome-review-wave-5` after the `c87efec` run. The follow-up above supersedes that status.

The original baseline-v5 at `c87efec` used caseset v3. Preserve its reports for historical verification only.

## P0 — permission/runtime defects

| # | Severity | Issue | What to do / acceptance |
|---|---|---|---|
| 37 | high | `chrome_download action=download` skips target URL blocklist/site authorization; can request blocked origin after high-risk approval | Align with other high-risk tools: derive target origin, check blocked before approval, set `policyContext.origins`, call `authorizeOrigin` after approval; `list` stays no-origin. Add L1 tests. This is a direct sibling of fixed #17. |
| 32 | high | After disconnect clears tab ownership, already queued `chrome_act` tasks still execute on reconnect | Bind queued slot to a connection/ownership generation; after disconnect, old queued tasks must fail with an explicit disconnect error and issue no new request; re-claim then works. Keep write-no-replay and serial queue tests. |
| 38, 28, 18 | medium | Dynamic cross-origin authorization state is incomplete: `wait`/`scroll` do not clear old refs; `wait.for` can match content from an unauthorized/blocked page; dynamic jump to already-granted B does not write B's allow audit (trace false `unauthorized_success`); trace keeps stale `stateUrl/stateTitle` after a withheld target | Unify post-action state: any origin change (even allowed / non-mutating action) invalidates old snapshot refs; `wait.for` stops polling when the live origin is unauthorized; write `afterOrigin` allow audit for a permitted dynamically reached origin; trace updates `lastInvalidatingSeq`/clears state on `originAuthorizationRequired`. Cover all combined cases. |

## P0/P1 — evaluation trust

| # | Severity | Issue | What to do / acceptance |
|---|---|---|---|
| 33 | high | Agent process exit≠0 or missing `final` event can still produce `pass` | Pass requires **exit code 0 AND final.reason.kind === 'completed'**. Missing/nonzero terminal outcomes get distinct diagnostics (ordinary fail vs infra), while timeout and hard gates keep blocking pass. |
| 34 | high | Missing `usage` is summed as zero → impossible 100% savings ratio | Do not use 0 for missing usage. Record usage completeness / missing message count; mark affected token metrics n/a or invalid; report valid n and exclude affected pairs from ratio. Preserve true zero and L1 zero-token cases. |
| 35 | high | Failed assertion `actual` (page text/URL/final answer) and exception text leak into committable reports JSON/Markdown | Report projection must whitelist safe fields only: type/result/code, runId/sessionId, counts. Strip actual/expected payload and raw gap messages; raw evidence remains only in gitignored `evals/runs`. Test with unique synthetic identifiers in snapshot/URL/final/stderr/parse errors. |
| 20 (reopened) | high | `report.mjs --baseline` computes paired ratio even when model / reasoningEffort / caseset sha differ or metadata is missing | Verify per-batch metadata consistency and comparability before computing paired metrics. Missing/mismatch → do not emit numeric ratio; mark incomparable with reasons and source batch ids. Same metadata + different commit is allowed. Add synthetic tests for mismatch, missing and positive 0.5. |
| 39, 23 | medium / high | `trace.mjs` does not extract `chrome_tabs create` (`meta.tab.url`) or download target (`args.url`) origins; other tools invalidating refs are ignored; `final_text_contains_snapshot_link_title` uses answer-supplied quotes/titles on AX pages and can pass loading/page-title text; #23 shows both short and longer loading/login examples pass | Extract all side-effect origins (meta.tab.url, args.url for create/download/navigate); count `chrome_tabs create` as side-effect; invalidate on `chrome_eval`/`chrome_cdp`/`chrome_upload` and tabs close/release; XHS assertion must be mode-aware: AX requires real snapshot link titles, text mode may use text fallback but excludes page title/loading/login phrases. Replace with v3 case assertion, rebuild baseline. |
| 10 (reopened) | medium | `cleanup_leak` marker is written but same-batch next retry/case still runs and can overwrite the first leaked tab record | After `cleanup_leak`, stop the current batch before any retry/next case; keep first marker intact; preflight blocks later runs. Test forced first cleanup failure (only one process start) and success control. |

## P1 — docs/state-ledger consistency

| # | Severity | Issue | What to do |
|---|---|---|---|
| 40 | low | After merging main, PLUGINS/STATUS/README/manual docs still mention baseline-v3, broken relative link, outdated Next/Blockers/Verification, old `chrome_tabs` permission wording, only 9 tests listed | Align three ledgers to current baseline-v4 and merged main; fix link; add baseline-v4 verification record; document `chrome_tabs create {url}` auth boundary; list all 11 test files. |
| 36 | low | Eval entry examples use invalid v1 (`case hash mismatch`), old case id, unsupported `--runs`; Next/PLUGINS point to old baseline | Update examples to `--caseset v2`, real `agent-web-xhs-xinzhongshi`, `report.mjs --label <label>` (and `--out` for Markdown); keep v1/v3 historical files; align next/global index with baseline-v4. |

## What this means for the current baseline and next steps

- `baseline-v4` was measured at `669bcc6` (merged as part of `4b282fa`). Reviewer checked its archived 42 agent runs: all exit 0 with completed final; archived 173 assistant messages all had numeric totalTokens. So there is **no evidence in that batch of an actual false pass / false ratio from #33–#35**, but the evaluator/report logic must be fixed before the next baseline/candidate comparison.
- XHS baseline-v4 passed 3/3 with real matching titles; the #39/#23 failure is an assertion false-positive risk on hypothetical AX/login/loading samples, not proof those stored answers were wrong. Still fix assertion and bump caseset before using pass rate.
- Runtime changes (especially #37, #32, #38, #18) change permission behavior; after fixing them take a **fresh baseline** on a clean commit before a candidate. Do not compare candidates to baseline-v4 after permission/runtime edits.
- Suggested order: **#37 → #32 → #38/#28/#18 → #33/#34/#35/#20 → #39/#23 + caseset v3 → #10 → #36/#40 → re-baseline**.
- `#22`/`#25` are not reopened (rejected-experiment / old candidate); no need to reopen. Previous closed items remain closed except those explicitly reopened by reviewer comments above.

## Resolution (2026-12-27)

- **Runtime/permission**: #37 `chrome_download` target URL now goes through blocklist → high-risk approval → `authorizeOrigin`; #32 connection epoch + tab ownership guard prevents stale queued `chrome_act` from running after reconnect; #38/#28/#18 post-action origin changes always invalidate refs, `wait.for` stops before reading page text/title after an unauthorized navigation, a dynamically allowed origin gets an allow audit, and trace clears stale state on withheld targets.
- **Evaluator trust**: #33 pass now requires exit code 0 and a completed final event; #34 missing/partial usage invalidates token totals with visible gaps instead of zero; #35 report projection only keeps safe type/result fields and sanitized gap codes; #20 paired ratio requires matching model/reasoningEffort/caseset and per-batch consistency; #39/#23 trace extracts create/download origins, invalidates on eval/cdp/upload/tabs close/release, and XHS assertion is mode-aware; #10 `cleanup_leak` stops retries and the rest of the batch while preflight retains the first marker.
- **Docs**: #36/#40 updated eval entry examples, caseset/baseline references, README permission boundary/all 11 tests, STATUS/PLUGINS ledgers and links.
- **Verification**: 11/11 tests, `run.mjs --validate --caseset v3` (sha `cfb41410…`), **baseline-v5 53/53 pass**, 0 gaps, hard gates 0. Reports: [baseline-v5.md](reports/baseline-v5.md) / [baseline-v5.json](reports/baseline-v5.json).
- **Environment note**: first baseline-v5 attempt had reviewer-left extension high-risk switches on; after resetting all five switches off via Chrome popup, the clean rerun passed 53/53. This did not change repository code.
