# CUSZ-GPT · 项目开发 AI 协作日志

[中文](#chinese) · [English](#english) · [项目主页](../../README.md)

<a id="chinese"></a>

## 中文

2025 年 11 月，项目已有学校网站爬虫和问答数据生成脚本。12 月，我们把 LightRAG 接入了检索和建图流程。到了 2026 年 11 月，网页资料已近一年没有更新，同一位老师还可能在图里出现好几个节点。

下面七轮来自 2026 年 11 月 24–28 日的开发对话。引号内是我们当时发给 OpenAI Codex 的提示节选。我们提出问题、选模型、决定何时切换在线任务，Codex 帮我们改代码和做对照实验。系统运行时，BGE-M3 将文本编码成向量，Qwen 用于抽取关系和生成回答。

### 1. 刷新校方网页时，旧网址也要重新检查｜11 月 24 日

> “那万一去年爬的网页现在有更新怎么办”

- **遇到的问题**　爬虫原先用“已访问网址”避免重复工作。如果沿用去年的断点，同一网址换了新内容也会被跳过。本科招生站的同一个入口，去年存的是 2026 年澳门保送生招生简章，这次已经换成了 2027 年版。
- **Codex 的修改**　为本轮抓取建立独立快照，保留旧数据用于比较。主批次得到 27,540 条网页记录，补抓新增站点和指定页面又得到 6,743 条。新覆盖的来源包括永平书院、第八书院和人文社科学院研究生项目站。
- **我们的判断**　决定哪些站点值得长期收录时，我们看内容是否与师生有关。腾讯实验室站有大量与学校无关的内容，我们要求把它排除，把抓取范围留给学院、书院和办事部门。[主索引各站点的收录统计](evaluation.json)

### 2. 用学校自己的问题选模型｜11 月 24–25 日

> “好的，先用一小部分数据在lightrag任务上来比较一下他们吧”
>
> “再稍微测试多一点数据，多一倍吧”

- **遇到的问题**　图谱抽取和网页检索考验的是两件事。抽取模型可能记住了“需要雅思”，却漏掉分数和有效期；检索模型则要在很相似的招生页面中找对那一页。
- **Codex 的实验**　先取 18 段校园原文，再扩到 36 段。逐项检查 54 条参考事实，Qwen3.8-27B 完整保留 47 条，Qwen3.6-35B-A3B 保留 45 条。后者处理新增 18 段用了 2 分 30 秒，前者用了 4 分 36 秒。在另一项 30 题的纯向量检索对照中，BGE-M3 有 29 题把预期网页排第一，Qwen3-Embedding-4B 有 27 题。
- **我们的判断**　我们要求把小样本扩大后再选。独立试点先用 27B 和 BGE-M3 跑通，启动全量任务时，我们明确改用 Qwen3.6-35B-A3B Q8_0，并沿用 BGE-M3。这些数字记录的是校园样本上的取舍。[模型服务与建库配置](../../campus_rag/README.md)

### 3. “孙教授”能不能直接并入“孙若愚”？｜11 月 24–25 日

> “重点处理同一实体的别名合并和同名节点区分。先用那 36 段在独立索引里跑通入库、引用和查询”

- **遇到的问题**　我们在图里看到了“孙若愚”“孙若愚教授”和“孙教授”三个节点。Codex 回查关系对应的段落，发现一篇经管学院专访里的“孙教授”实际指孙聪。如果按字面把三者合并，就会把另一个人的关系也迁过去。反过来，不同学年的“第二学期”却已经被合成了一个节点。
- **Codex 的修改**　在新版 `campus_rag` 中，先按来源处理名称，再同步修改节点和关系两端。能核实的校名别称归到同一节点，校历里的学期和考试带上各自学年。36 段资料全部入库，再提交同一批时，36 段全部跳过。混合检索的 30 道试题中，预期网页 29 次排第一、30 次进入前三。
- **我们的判断**　保留原文出处，按证据决定何时合并、何时拆分。“姓＋职称”需要逐段确认。我们要求这一轮先用独立索引验收入库、引用和查询，验证通过后才同意跑全量。[实体处理代码](../../campus_rag/entities.py) · [按学年分开的回归测试](../../campus_rag/test_pipeline.py#L146) · [逐题检索结果](evaluation.json)

### 4. 全量入库变慢，能不能每 32 页写一次？｜11 月 25–26 日

> “再测下中途退出能不能恢复、引用会不会丢。现在跑的任务先别停，也别动现有索引。”

- **遇到的问题**　按抓取顺序入库时，开头 442 页都来自本科招生站。我们希望建库期间就能查到不同领域的资料。随着图谱变大，逐页保存整张图和向量索引也越来越耗时。
- **Codex 的修改**　改成站内打乱、各站轮流取页，新顺序的首批 32 页来自 32 个站点。写盘策略另用 32 个真实网页做对照。在两种写法都复用已缓存模型结果的三组配对回放中，逐页写与整批写的中位耗时分别为 5.51 秒和 2.19 秒。四种中断情形都能从检查点恢复，抽查的原网页引用一致。
- **我们的判断**　看过对照和恢复结果后，我们才要求在线任务切到每 32 页提交一次。等当前批次落盘，再从同一索引续跑，保留了已完成的 4,736 页。5.51 秒和 2.19 秒是隔离回放实验的结果。[轮流取页](../../campus_rag/documents.py#L121) · [批次保存与恢复](../../campus_rag/batch_commit.py#L23)

### 5. 探索一个节点时，别让全校的邻居占满屏幕｜11 月 26 日

> “搜到大节点就保留它和连线，这条分支到此为止，其他分支继续搜到第 3 层。”
>
> “我希望就是这个功能可以开也可以关”

- **遇到的问题**　我们锁定一个主题向外查三层，很多路径都会经过“香港中文大学（深圳）”。在 500 个显示名额里，学校节点的大量邻居挤掉了主题本身的其他分支。
- **Codex 的修改**　在图谱设置中加入“限制大节点展开”开关和邻居数滑块。遍历途中遇到超过阈值的节点时，保留节点和连线，其他分支继续探索。在相同起点、三层深度、500 节点上限的对照中，学校节点仍在，开启后有 353 个显示名额换成了其他分支的节点。[图谱遍历](../../campus_rag/graph_preview.py#L174) · [开关与滑块](../../campus_rag/graph_controls.js)
- **我们的判断**　三层只是当时用的例子。我们要求规则适用于使用者选定的深度，开关默认关闭，阈值可以自己调。想看全校关系和想追一条具体研究线索的人，都能选择合适的视图。

### 6. 为什么搜 SRIBD，看不到院长罗智泉？｜11 月 27 日

> “为什么sribd没有和院长罗智泉连接。我问答提问的时候也没有正确回答sribd。”

- **遇到的问题**　我们把实际收到的错误回答贴回开发对话。旧图谱把缩写 `SRIBD` 和“深圳市大数据研究院”拆成两个节点，院长关系挂在中文全名下。缩写节点的描述还混入了模型根据网站标题猜测的其他机构释义。
- **Codex 的修改**　用研究院正文核实中英文名称，在查询时展开缩写。抽取院长关系时，要求管理团队页正文明确给出职务和姓名，并保留对应来源片段。只有网站标题和邮箱后缀的样本会被过滤。[实体与身份核验](../../campus_rag/entities.py#L63) · [正反样本测试](../../campus_rag/test_pipeline.py#L104)
- **我们的判断**　修复要经得住同一个问题的两种问法。在图谱里搜缩写，要能找到与罗智泉的院长关系。在问答里直接问院长，要能从回答回到证明这项任职的网页。当时的复测在两处都得到了对应结果。[研究院管理团队](https://www.sribd.cn/page/157)

### 7. 问答要用上新资料，也要让同学看得懂｜11 月 25–28 日

> “这个问答是不会更新吗，为什么我图谱加了很多，但问答没有新的信息”
>
> “别让他回答太少了，但是也别很机械式地重复信息”

- **遇到的问题**　网页问答还在读只有 351 份文档的旧快照，图谱却已经继续入库。资料同步后，我们又发现一个体验问题：学生社团问 60 人分享会怎么订教室，回答先复述需求，最关心的“学生能不能订”要读到下一节。
- **Codex 的修改**　先让问答定期载入已提交的索引快照。切换到 1,986 份文档时，网页端已能查到新增的图书馆培训教室资料。随后调整提示词，要求首句回答提问者的具体处境，再补充条件和出处。用同一问题复测，新回答先给出“学生可以团体申请”，接着选出能容纳 60 人的 209 室。[快照更新](../../campus_rag/web_refresh.py#L117) · [问答提示词](../../campus_rag/pipeline.py#L43)
- **我们的判断**　我们要求简单问题直接作答，复杂事项保留足够细节。同题复测时模型仍把老师代约标成“推荐”，而图书馆列出了两种预约途径。核对答案时，办理条件和模型给出的建议要分别看。

**12 月 2 日的建库结果。** 全量任务完成了 29,261 份文档的入库，生成 63,727 个文本片段。以上引用的 30 题成绩来自 36 段试点，衡量的是能否检索到预期来源。[主索引统计和试点结果](evaluation.json)

**开发记录来源。** 当时的项目对话包括《重新爬取学校网站数据》《合并同义节点》《跳过大节点继续搜索》和《开启网页端问答功能》。

## English

**CUSZ-GPT development log.** By November 2025, the project had a university website crawler and a script for generating question–answer data. In December we integrated LightRAG for retrieval and graph construction. By November 2026, the web data was almost a year old, and a single faculty member could appear as several graph nodes.

The seven rounds below come from our development conversations on 24–28 November 2026. The quotations are translated from our requests to OpenAI Codex. We reported problems, selected models and decided when to switch the live build. Codex helped us change the code and run comparisons. In the system itself, BGE-M3 encodes text into vectors and Qwen extracts relationships and generates answers.

### 1. Refresh pages even when their URLs stay the same | 24 November

> “What if a page we crawled last year has been updated?”

- **Problem.** The crawler remembered visited URLs. Resuming last year’s crawl would skip pages whose content had changed in place. The same undergraduate admissions URL had carried the 2026 Macao admissions notice in the old snapshot and the 2027 notice in the new one.
- **What Codex changed.** It started a separate snapshot and preserved the old one for comparison. The main crawl collected 27,540 page records and a supplemental crawl collected 6,743 more. The expanded coverage included Duan Family College, Eighth College and the HSS postgraduate programmes site.
- **Our decision.** We chose sites for their relevance to students and staff. We asked Codex to exclude the Tencent lab site because much of its content was unrelated to the university, and to include missing schools, colleges and campus services. [Source counts for the main index](evaluation.json)

### 2. Select models using campus questions | 24–25 November

> “Let’s compare them on a small amount of data in a LightRAG task first.”
>
> “Test a little more data. Double it and see how it does.”

- **Problem.** Extracting a fact and retrieving its source were separate tasks. An extraction could retain an IELTS requirement while losing the score or validity period. Retrieval had to distinguish between very similar admissions pages.
- **What Codex tested.** It expanded the sample from 18 to 36 campus passages. Across 54 reference facts, Qwen3.8-27B fully retained 47 and Qwen3.6-35B-A3B retained 45. The latter processed the second set of 18 passages in 2 minutes 30 seconds, versus 4 minutes 36 seconds for the 27B model. In a separate 30-question vector retrieval test, BGE-M3 ranked the expected page first 29 times and Qwen3-Embedding-4B did so 27 times.
- **Our decision.** We asked for a larger sample before choosing. We ran the isolated pilot with the 27B model and BGE-M3, then explicitly selected Qwen3.6-35B-A3B Q8_0 for the full build and kept BGE-M3. These comparisons applied to our campus sample. [Model and indexing configuration](../../campus_rag/README.md)

### 3. Does “Professor Sun” mean Ruoyu Sun? | 24–25 November

> “Focus on merging aliases for the same entity and distinguishing different nodes that have the same name. Use those 36 passages in a separate index to test ingestion, citations and queries.”

- **Problem.** We found separate nodes for “孙若愚”, “孙若愚教授” and “孙教授”. Codex traced the relationships to their passages. In one business school interview, “Professor Sun” referred to 孙聪, a different person. Meanwhile, the graph had merged the second terms of two academic years into a single node.
- **What Codex changed.** The new `campus_rag` pipeline used source context to resolve names before graph merging and applied the result to both ends of each relationship. Verified university aliases were unified. Terms and exams were qualified by academic year. All 36 pilot passages were indexed and all 36 were skipped on resubmission. Hybrid retrieval ranked the expected page first on 29 of 30 questions and in the top three on all 30.
- **Our decision.** We kept the original passages as evidence. A surname and title alone needed checking in context. We required ingestion, citations and queries to work in an isolated index before authorising the full build. [Entity resolution](../../campus_rag/entities.py) · [Academic year regression test](../../campus_rag/test_pipeline.py#L146) · [Per-question results](evaluation.json)

### 4. Can the full build write once every 32 pages? | 25–26 November

> “Test whether it can recover if it exits midway and whether citations are lost. Leave the running task and the existing index alone for now.”

- **Problem.** Following crawl order meant the first 442 pages all came from undergraduate admissions. We wanted useful coverage across subjects while the index was growing. Writing the whole graph and vector index after every page also became increasingly expensive.
- **What Codex changed.** It shuffled pages within each site and took turns across sites. The first 32 newly scheduled pages came from 32 sites. In a separate test on 32 real pages, three pairs of runs reused cached model results throughout. Their median time was 5.51 seconds with per-page writes and 2.19 seconds with batch writes. The index recovered from four interruption scenarios, and the sampled source links matched.
- **Our decision.** After seeing the comparison and recovery checks, we asked to switch the running build to 32-page commits. It waited for the current batch to reach disk and resumed with all 4,736 completed pages intact. The two timings above are for the isolated replay test. [Page scheduling](../../campus_rag/documents.py#L121) · [Batch checkpoints and recovery](../../campus_rag/batch_commit.py#L23)

### 5. Keep a university-wide hub from crowding out a topic | 26 November

> “When you reach a large node, keep the node and its edge and stop that branch there. Keep searching the other branches to depth three.”
>
> “I want to be able to switch this on or off.”

- **Problem.** Exploring three levels from a topic often led through the university node. Its many neighbours occupied much of the 500-node display, leaving little room for other branches of the original topic.
- **What Codex changed.** It added a toggle and a neighbour-count slider. A hub encountered above the threshold stays visible with its edge, while the search continues along other branches. With the same starting node, depth of three and 500-node cap, the university remained visible and 353 places were filled by nodes from other branches when the option was enabled. [Graph traversal](../../campus_rag/graph_preview.py#L174) · [Toggle and slider](../../campus_rag/graph_controls.js)
- **Our decision.** Three levels was the example that exposed the issue. We asked for a control that worked at the selected depth, defaulted to off and let the reader set the threshold. A reader exploring the whole university could use a different view from someone following a single research topic.

### 6. Why was the SRIBD node missing its director? | 27 November

> “Why isn’t SRIBD connected to its director, Luo Zhiquan? The Q&A answer about SRIBD was wrong too.”

- **Problem.** We pasted the actual incorrect answer into the development chat. The old graph had separate nodes for the acronym and the Chinese name of the Shenzhen Research Institute of Big Data. Only the Chinese-name node carried the director relationship. The acronym node also mixed in guesses about other institutions, inferred from site titles.
- **What Codex changed.** It checked both names against the institute’s own text and expanded the acronym during retrieval. Extracting the director relationship required a management-page passage naming the office and its holder. The edge retained that source. A site title and email domain alone were filtered out. [Entity and identity rules](../../campus_rag/entities.py#L63) · [Positive and negative tests](../../campus_rag/test_pipeline.py#L104)
- **Our decision.** The fix had to work through both interfaces. Searching the acronym in the graph had to show its director relationship with Zhi-Quan Luo. Asking who the director was had to lead back to the page documenting his appointment. The development retest confirmed both. [Institute management team](https://www.sribd.cn/page/157)

### 7. Give students current answers they can act on | 25–28 November

> “Why is there new material in my graph but no new information in the answers?”
>
> “Don’t make the answers too short, but don’t mechanically repeat information either.”

- **Problem.** The Q&A page was reading a snapshot with only 351 documents while ingestion continued to update the graph. Once the data was in sync, we noticed a second issue. When a student society asked about booking a room for a talk for 60 people, the answer restated the request before saying whether students could book.
- **What Codex changed.** It made Q&A periodically load a snapshot of the committed index. After a refresh to 1,986 documents, the web app retrieved the newly added library training-room material. Codex then revised the prompt to answer the student’s immediate concern first and follow with conditions and sources. On the same question, the next answer opened with group-booking eligibility and identified Room 209 for its 60 seats. [Snapshot refresh](../../campus_rag/web_refresh.py#L117) · [Answer prompt](../../campus_rag/pipeline.py#L43)
- **Our decision.** We wanted simple questions answered directly and enough detail to act on complex ones. The second run still labelled booking through a teacher as “recommended”, although the library listed two ways to book. We checked the underlying rule separately from the model’s advice.

**Full build on 2 December.** The completed index contained 29,261 documents and 63,727 text chunks. The 30-question figures above describe source retrieval on the 36-passage pilot. [Main index counts and pilot results](evaluation.json)

**Development records.** Original project conversations included 《重新爬取学校网站数据》, 《合并同义节点》, 《跳过大节点继续搜索》 and 《开启网页端问答功能》.
