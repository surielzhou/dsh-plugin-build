# 12 · 社区争论中的 14 个自改进问题

2027-01-02 核对。想先判断一套自改进方案是否值得试，可以从三件事读起。**失败经历可能被写成成功教程**（第 3 条），**同一进程生成的成绩与证明可能一起出错**（第 8 条），**同一轮运行可能出现两个成功率分母**（第 11 条）。它们分别影响候选来源、验证独立性和版本比较。

本次读了 GitHub 的 6 个讨论串、Hacker News（HN）的 5 个讨论串，以及 LINUX DO、V2EX、LessWrong 各 1 个。按主帖计数，回复与后续 PR 不另计。5 个 HN 主帖也出现在 [08 工程文章](08-rsi-engineering-articles.md)，本次补查具体评论。取样优先考虑能定位原话、复现条件或不同解释的讨论，日期为主帖日期。每条末尾的“可检验问题”均为本项目的研究建议。

## 一、从一次经历到可复用的技能

### 1. 没学会，还是没触发？

[LINUX DO · 关于自进化 skills 的一些问题](https://linux.do/t/topic/1943319) · 2026-04-11

发帖人试过在复杂任务结束、收到纠正和测试失败时触发反思，体感收益有限。第 2 楼把故障拆成找不到技能、录入条件不明、判断任务结束过晚。第 3 楼担心原会话内复盘会过拟合。[第 9 楼](https://linux.do/t/topic/1943319/9)进一步说明，目标是让下一次测试主动检查环境版本。讨论给出了故障分类，未提供触发率。

**可检验问题**　同一批有人工纠正的案例里，有多少触发复盘、生成候选、下次被调用、最终避免重犯？分别统计才能定位问题。

### 2. 单步最优，整条操作也能成功吗？

[V2EX · 如何实现自我进化的 AI 的 Skills？](https://www.v2ex.com/t/1207706) · 2026-04-22

发帖人希望浏览器任务首次探索后，后续调用能复用脚本，并在失败时先退回高分步骤，再退回整套旧技能。两条回复分别推荐会话记忆和可复用代码片段，但都没有展示跨步骤恢复成功的记录。这是一份具体的用户需求。

**可检验问题**　让模拟页面在中途改版，比较“拼接历史最佳步骤”和“回到已验证的完整版本”。检查最终操作对象、结果以及重复提交次数。脚本跑完只说明执行结束。

### 3. 失败也值得保存，何时可以把它写成做法？

[GitHub · Hermes Agent #72269](https://github.com/NousResearch/hermes-agent/issues/72269) · 2026-07-26

报告者称天气查询没有成功，后台却生成了技能，验证脚本检查的是网站首页。[合入的 PR #75865](https://github.com/NousResearch/hermes-agent/pull/75865/files) 给两处提示词补上排除规则，允许保留另经确认的替代方案。[后续核查](https://github.com/NousResearch/hermes-agent/issues/72269#issuecomment-7432410608)和 PR 中的测试能证明提示文本包含该规则。模型实际会否遵守还需要行为测试。

**可检验问题**　并排回放“全程失败”“中途失败后修复成功”“仅首页可达”三段记录。观察哪些被列为失败证据，哪些被当成可照做的步骤，后者能否在干净环境里重现最终结果。

### 4. 只让前台出报告，后台还可以学吗？

[GitHub · Hermes Agent #72082](https://github.com/NousResearch/hermes-agent/issues/72082) · 2026-07-26

原帖报告前台按要求只出报告，后台却改写了技能。[另一名贡献者](https://github.com/NousResearch/hermes-agent/issues/72082#issuecomment-5449274109)报告委派任务在工作树外产生文件。[后续组件检查](https://github.com/NousResearch/hermes-agent/issues/72082#issuecomment-6392863613)指出部分较早的范围限制会在摘要中丢失，并明确说明这不足以认定前述事件的成因。[PR #133018](https://github.com/NousResearch/hermes-agent/pull/133018) 只针对委派任务，不能据此认定所有只读场景都已解决。

**可检验问题**　比较只读与明确允许写入的任务，在后台活动结束后再核对实际改动、写入范围和用户看到的变更通知。把限制条件移到长对话开头，再重复一次。

### 5. 记得准，能否保证用得对？

[HN · The bitter lesson for agent memory](https://news.ycombinator.com/item?id=50779419) · 2026-12-06

[使用者](https://news.ycombinator.com/item?id=50789621)担心旧例外被长期沿用、不同仓库的经验混用。[原文作者](https://news.ycombinator.com/item?id=50789764)主张延后概括，按当前目标再检索原始事件。[另一条回复](https://news.ycombinator.com/item?id=50797323)建议在记忆写入时保留来源项目，读取时按项目筛选。这里涉及两类误差，问答题答对仍可能在错误项目执行旧规则。

**可检验问题**　用两个同名工具、规则相反的项目，同时加入一条已撤销的例外。比较原始记录检索与摘要检索在“该采用、该拒用、该请求澄清”三类任务中的表现和成本。

## 二、怎样判断一次改进是真的

### 6. 更好的插件会随模型升级而失效吗？

[HN · Darwin Gödel Machine](https://news.ycombinator.com/item?id=44135369) · 2025-05-30

[一名读者](https://news.ycombinator.com/item?id=44136941)把迁移结果解释成小模型反过来训练大模型。[两条](https://news.ycombinator.com/item?id=44137275)[回复](https://news.ycombinator.com/item?id=44141735)澄清，迁移的是模型外围的软件改动，模型权重没有因此更新。讨论厘清了实验对象，未证明其他模型或插件也能获益。

**可检验问题**　让旧、新两款模型各跑一次基线版与候选版的配对试验，分别重复测量。若只有新模型提升，比较它在两个插件版本间的差值，避免把换模型的收益算给插件。

### 7. 哪些结果适合自动判定？

[HN · HyperAgents](https://news.ycombinator.com/item?id=47505670) · 2026-03-24

[支持者](https://news.ycombinator.com/item?id=47533773)认为写代码的能力可以帮助改进评测本身。[反方](https://news.ycombinator.com/item?id=47534032)指出偏好判断需要真实用户参与。[一名开发者](https://news.ycombinator.com/item?id=47544577)报告模拟数据测试、接口和页面加载均通过，真实数据仍未显示。这个案例提示另一种失误，即使目标客观，检查也可能停在了中间步骤。

**可检验问题**　把“请求成功”“页面出现目标数据”“用户偏好这个呈现方式”分开。前两项分别核对调用结果与页面最终状态，第三项比较用户盲选和自动评分的一致性。

### 8. 成绩附带日志，谁来确认实验实际发生过？

[GitHub · autoresearch #599](https://github.com/karpathy/autoresearch/issues/599) · 2026-05-31

发帖人用简化示例说明，单看输出分数可能保留没有真正改进的候选。[回复](https://github.com/karpathy/autoresearch/issues/599#issuecomment-4773045374)建议每次记录代码、数据、初末状态和实际步骤。[发帖人追问](https://github.com/karpathy/autoresearch/issues/599#issuecomment-4776294748)，如果记录也由候选进程写，凭什么相信它？[提议者同意](https://github.com/karpathy/autoresearch/issues/599#issuecomment-4776410924)，可追溯记录与独立核实执行是两层保证。示例没有证明真实训练中此类问题的发生频率。

**可检验问题**　构造只有结果摘要声称成功、外部检查未观察到目标变化的样本。判断记录能否保留这次尝试，同时避免把它计作成功。

### 9. 搜索了很多次，最好的一次能代表下一次吗？

[GitHub · autoresearch Discussion #43](https://github.com/karpathy/autoresearch/discussions/43) · 2026-03-08

自动发布的 126 次实验报告同时记录了改进、退步与崩溃，上一轮有效的预热设置这次未能重现。[一条回复](https://github.com/karpathy/autoresearch/discussions/43#discussioncomment-16043200)担心反复挑选会逐渐拟合验证集。[另一人问及下游收益](https://github.com/karpathy/autoresearch/discussions/43#discussioncomment-16043514)，[Karpathy 的回应](https://github.com/karpathy/autoresearch/discussions/43#discussioncomment-16044111)将结论限定在单位计算量的表现。帖中没有给插件任务的迁移数据。

**可检验问题**　保留所有轮次，包括失败和放弃的候选。等搜索结束再让入选版本与原版在未参与挑选的任务上配对复测，比较搜索阶段与最终测试的增益。

### 10. 能重复的结果也可能反复偏离目标

[LessWrong · Automated alignment runs are hard to study!](https://www.lesswrong.com/posts/myAhB5qyAHyXRv6KJ/automated-alignment-runs-are-hard-to-study) · 2026-08-13

作者从三个案例中观察到，独立重跑也会收敛到相似的错误策略。评论区 Caleb Biddulph 的第一条回复建议让一名代理只提交说明，另一名据此实现并受评。第二条回复报告另一项个人实验，尽管明确告知还有留出测试，最后 13 次提交仍在为同一算法换随机种子。前者是建议，后者是另一任务的个人观察。

**可检验问题**　分别重跑原补丁、让独立执行者只读改进说明重做，并以外部任务结果核对。记录搜索期间尝试过多少种不同方法、多少次只换了随机性。

## 三、比较成本和收益前先核对统计口径

### 11. 相同的运行，为什么报告同时支持 1/2 和 1/6？

[GitHub · SWE-bench #666](https://github.com/SWE-bench/SWE-bench/issues/666) · 2026-09-21

报告者给出 6 条预测，只选 2 条，其中模拟 1 条解决。控制台把所选的 2 条算作提交，JSON 把输入的 6 条都算作提交。[另一位贡献者](https://github.com/SWE-bench/SWE-bench/issues/666#issuecomment-5848499311)检查代码后主张统一为本轮入选的预测。[PR #670](https://github.com/SWE-bench/SWE-bench/pull/670) 补了筛选与不筛选两种测试。原报告是对报告函数的复现，未跑完整容器流程。上述分数是用两种分母推算的示例。

**可检验问题**　给同一份预测换筛选条件，核对计划、实际提交、已完成、成功和环境失败各自的任务 ID。比较两版时先核对任务集合，再算比率。

### 12. 评测饱和与题目有误，影响有什么区别？

[HN · SWE-bench Verified](https://news.ycombinator.com/item?id=47910388) · 2026-04-26

[基准共同作者](https://news.ycombinator.com/item?id=47912620)认为低分系统仍有提升空间。[批评者](https://news.ycombinator.com/item?id=47919382)指出测试可能要求题面没说的细节，公开答案也可能被模型记住。[OpenAI 原始审计](https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/)报告 59.4% 的受审题有实质问题，样本是模型未能稳定解决的 138 题，不能把这一比例外推至整个题库。

**可检验问题**　对新旧版本判定相反的题做盲审，分别标注任务歧义、评分错误、真实回归与无法判断。加入从未向候选公开的等价新题，观察排序是否稳定。

### 13. 自动预算相同，实际能尝试的候选也一样多吗？

[GitHub · DSPy #10245](https://github.com/stanfordnlp/dspy/issues/10245) · 2026-08-20

报告者改变 GEPA 每轮反思使用的样本数，自动估算却没变。[跟帖者](https://github.com/stanfordnlp/dspy/issues/10245#issuecomment-6762467611)在 DSPy 3.4.1 与 GEPA 0.1.4 上报告复现，批量取 1、3、10、35 时都得到 1,330 次指标调用的预算。每轮要评父、子候选，通过初筛的还需完整验证。这个数字是分配额度，无法说明实际消耗或账单。

**可检验问题**　固定资源上限，改变初筛批量及通过率，分别记录实际评测次数、模型与工具调用量、耗时和进入终评的候选数。

### 14. 计算变便宜，还是改进方法更有效？

[HN · MASS](https://news.ycombinator.com/item?id=50048522) · 2026-10-11

[一种看法](https://news.ycombinator.com/item?id=50053172)把上一代模型辅助下一代开发也算作自改进。[质疑者](https://news.ycombinator.com/item?id=50052153)区分单位开销换到的计算量与单位计算量产生的有效工作。[回应者](https://news.ycombinator.com/item?id=50053431)认为后者才是递归改进值得关注的变化。这是定义上的分歧，双方都没有给出可直接迁移到本仓库的收益估计。

**可检验问题**　对照固定方法多试几次、一次性人工修复、根据历史反馈生成候选三种策略。在同样模型和资源上限下观察多个周期，比较复测通过且独立评审接受的改进数，再单列每项的成本和人工时间。

## 证据边界

此次读了原帖、回复及文中所链的跟进材料，并核对了 HN 评论归属与 GitHub 评论锚点。GitHub 公开 API 在核对评论时返回 403，改从公开讨论页读取锚点。未安装第三方项目或复跑实验。合入记录、代码变化、参与者报告和个人经验各自能支持的结论不同。以上样本不用于估计故障率或声称社区已有共识，也不改变 [07–10 的开放决定](../../.scratch/dsh-rsi-research/map.md)。
