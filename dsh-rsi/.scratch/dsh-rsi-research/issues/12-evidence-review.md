# 自改进效果的证据与争议

Type: research
Status: resolved
Blocked by: 11

## Question

用户要求推进前先广泛调研高价值论文、社区讨论和高星开源项目。在 [11](11-rsi-reading-list.md) 的资料基础上，哪些效果有对照实验支持，实践中有哪些争议和失败案例，可以查哪些项目的实现？分别列出证据和限制。只调研，保留 07–10 的决定。

## Answer

2027-01-02 已完成[证据导读](../../../docs/research/11-rsi-evidence-guide.md)和[仓库快照](../../../docs/research/12-github-snapshot.md)。本轮覆盖 20 篇论文、5 个平台的 20 个讨论串，以及 14 个新增、16 个复查的高星仓库。

- 同一轮多试几次、把经验带到新任务、提高下一轮寻找改法的效率，各需要单独的对照。见 [AHE 重评表 1、3](https://arxiv.org/html/2607.12227v4)和 [AIDE²](https://arxiv.org/html/2609.26457v1)。
- 失败经历可以用于诊断，保留为成功做法还需要验证最终结果。例见 [Hermes 报告与后续处理](https://github.com/NousResearch/hermes-agent/issues/72269)。
- 影响选版的样本已被用于验证，泛化结果要另看未参与选择的新题。[skill-creator](https://github.com/anthropics/skills/blob/719bc4d770751e89b8937629f83a2f87bcdef070/skills/skill-creator/scripts/run_loop.py#L194-L222)提供了可查的选版例子。

研究分支 `research/dsh-rsi-evidence` 的底稿固定在 `6dd307b`，分别为[论文](https://github.com/surielzhou/dsh-plugin-build/blob/6dd307bc9bcacada584f0d6186f6f98635b5b5b1/dsh-rsi/docs/research/11-evidence-papers.md)、[讨论](https://github.com/surielzhou/dsh-plugin-build/blob/6dd307bc9bcacada584f0d6186f6f98635b5b5b1/dsh-rsi/docs/research/12-community-debates.md)、[源码](https://github.com/surielzhou/dsh-plugin-build/blob/6dd307bc9bcacada584f0d6186f6f98635b5b5b1/dsh-rsi/docs/research/13-open-source-practice.md)。主线回收结论和出处。未做安装、复现实验或产品决定。
