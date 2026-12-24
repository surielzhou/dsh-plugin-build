# Agent 工具面与输出契约

Type: grilling
Status: claimed
Blocked by: 03, 05

## Question

基于 [DSH 接入形态与工具生命周期](03-dsh-integration-shape.md) 与 [扩展控制面与能力开关](05-control-surface-capabilities.md)，确定模型看到的工具面和输出契约：

- 工具的数量、名称、参数 schema 与分类；导航/点击/输入/填表/滚动/等待/多标签/标签组分别是什么工具；同一次观察里是否允许批量动作。
- 页面理解给模型的输出是什么：无障碍快照（a11y snapshot）优先？DOM 文本、selector、截图怎么配合？元素如何标识（ref/uid），刷新/导航后如何失效；输出截断/分页/token 预算。
- 全开能力的暴露方式：history、upload、download、JS eval、完整 CDP 是独立工具还是同一个 escape hatch；如何把“容易误用的高能力”与普通动作隔离。
- 错误/超时/取消/断连的返回语义与重试规则；禁止把页面内容当指令的提示放哪里。

给出首版必须工具清单、可后置项与输出 schema 草案，并请用户确认。
