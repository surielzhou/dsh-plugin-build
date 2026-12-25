# 评估案例集与数据格式

Type: grilling
Status: open
Blocked by: 02

## Question

确定 `dsh-chrome/evals/` 下案例集的形态：

- 目录结构：每 case 一个目录还是 manifest 数组？`evals/cases/`、`evals/reports/` 等路径名字；哪些入库、哪些本地 gitignored。
- case schema：id / title / 类别 / start URL / setup（初始 tab、site grant、blocklist、capability 开关、fixture server）/ 任务 prompt 或固定步骤 / 期望结果与 assertion / cleanup / timeout，哪些是必填。
- 覆盖：除了 `新中式` 小红书搜索，还需要哪些代表场景（只读读取、点击/填表、ref 过期、拒绝授权、blocklist、高风险确认、多 Session、断连恢复等）；fixture 与真实站点的初始比例、每类最少几个。
- 负样本：是否需要「无需 Chrome 插件」的常规任务，以及看插件 prompt/tool 描述有没有造成误调用或退化（Gemini 概述的建议，见 02）。
- 真实站点：选哪几个、是否需要登录态、如何记录“页面可能变化”与可重试/跳过规则；不得存 cookie / 个人内容 / 原始截图。
- 数据版本：case id 稳定性、版本号、基线如何引用 case 集快照。
- 初步倾向：`evals/cases/<case-id>/case.md`（或 YAML）+ 可选 fixture 文件入库；`evals/runs/<run-id>/` 本地 gitignored；每个 case 自带机器可校验的 assertion。
