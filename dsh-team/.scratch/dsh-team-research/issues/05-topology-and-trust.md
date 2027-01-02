# 主拓扑与信任边界

Type: grilling
Status: open
Blocked by: 01, 02, 03, 04, 09

## Question

2027-01-02 已补充[票 10 的比较依据](../../../docs/research/10-team-reference-index.md)与[票 11 的三款竞品源码对照](../../../docs/research/14-architecture-comparison.md)。优先核对是否需要接收人在独立环境复测、是否需要自动接管，以及是否接受由人裁决重复认领。三个选项仍开放。

第一个可用版本面向哪种真实部署？

- A 单 Host 多人共享同一 DSH Host（同机或反向代理远程接入）；
- B 每人本机 DSH，经中央 Team Hub/Relay 协作；
- C 不新建中央服务，以 Git/现有 IM/Issue Tracker 为协作骨干的联邦模式。

各方案下谁掌握用户身份、代码、会话内容、模型密钥与执行环境？哪些数据可以跨人/跨机，哪些必须留在本机？在可接受的信任模型下，最小权限与审批是什么？请用户选择 v0 起点与非目标。
