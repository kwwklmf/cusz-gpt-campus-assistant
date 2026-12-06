# CUSZ-GPT · AI 协作日志 / AI Collaboration Log

[中文](#chinese) · [English](#english) · [校园问答与知识图谱（需连接校园网）](http://10.27.127.9:37013/webui/)

<a id="chinese"></a>

## 中文

**2026 年 12 月 6 日整理。** 项目中的 Qwen 模型负责生成校园问答。本次参赛准备使用 OpenAI Codex 核对运行记录、在原系统中提问和取图。团队决定问题、展示方式和作品入口。前两轮依据项目留存的对照实验和提示词复盘，后三轮依据团队给 Codex 的要求和实测结果整理。

### 第一轮 · 两个学年的“第二学期”为何共用一个节点？

- **关键 Prompt**　试点里有两道校历题：“按暂定校历，2026–27 学年第二学期哪天开学？”“2025–26 学年的春季学期是几月几日开课的？”
- **遇到的问题**　原始图谱把两份校历连到同一个“第二学期”节点。一条节点描述里同时出现了两个开学日期，即使查到了校历，也容易把日期与学年配错。
- **修改与结果**　项目在合并实体前从校历标题提取学年，同步更新节点名和关系两端。对照运行中出现了“2025-26学年第二学期”和“2026-27学年第二学期”两个节点，各自指向一份来源。Codex 逐项比对了修改前后的记录。[学年识别与实体处理](../../campus_rag/entities.py#L199)
- **参赛者判断**　项目把“学期和考试都应保留所属学年”写进回归测试。试点评测中，这两道题都把对应学年的教务处校历排在首位。[回归测试](../../campus_rag/test_pipeline.py#L146) · [第 1、2 题检索结果](evaluation.json)

### 第二轮 · 学生社团要办 60 人分享会，第一句该回答什么？

- **关键 Prompt**　项目给问答模型的指令是“第一句话就给和对方处境有关的答复”。这次要解决的是学生能否申请、应选哪间培训教室，以及如何预约。
- **遇到的问题**　第一版先复述“举办 60 人分享会的需求”，读到下一节才知道学生必须以团体形式申请。两版的运行记录分别保存在 `tone-before.ndjson` 和 `tone-final-answer.ndjson`。
- **修改与结果**　新版提示词要求先回应提问者的身份和限制。再次运行时，首句直接写出团体申请条件，接着选出容纳 60 人的 209 室，并说明老师代约和至少提前三天提交表单这两条途径。[项目提示词](../../campus_rag/pipeline.py#L43) · [培训教室介绍](https://library.cuhk.edu.cn/zh-hans/training-room)
- **参赛者判断**　项目采用了“只有条件或资料支持时才排序、推荐”的规则。复核时仍发现，后一版把老师代约标成了“推荐”。图书馆规则列出了两种途径，材料据此保留两种选择，把模型给出的偏好记为仍需改进的地方。[培训教室规则](https://library.cuhk.edu.cn/zh-hans/training-room-regulations)

### 第三轮 · 哪些老师研究计算机视觉？HSS 的院长是谁？

- **关键 Prompt**　团队提出“做计算机视觉的教授有哪些？HSS的院长是谁之类的”。Codex 在原系统里分别试问，还追问了两位老师的研究方向和校方教师主页。
- **遇到的问题**　模型给出的一条教师主页地址是从邮箱推出来的。回答自己也说明，引用的原文没有给出这个网址。另一个问题问的是现任院长，检索结果里同时出现了过往任职记录。
- **修改与结果**　Codex 在图谱中打开“计算机视觉”节点，再用人工智能学院的教师页核对其中的吴保元。院长问题则按问答返回的学院领导页核对，该页把唐文方列为人文社科学院院长。[计算机视觉节点原图](screenshots/research-computer-vision.png) · [吴保元教师页](https://sai.cuhk.edu.cn/zh-hans/teacher/121) · [学院领导](https://hss.cuhk.edu.cn/page/840)
- **参赛者判断**　团队要求保留真实截图。最终材料用图谱展示如何找到研究方向相关的人，用问答展示如何核对现任职务。教师主页链接采用能在校方网站上确认的地址。[HSS 院长问答原图](screenshots/hss-dean.png)

### 第四轮 · 周末返校打印成绩单，应该去哪台机器？

- **关键 Prompt**　初问是“我是本科毕业生，周六想返校打印纸质正式成绩单，自助终端在哪里，几点可以用？”复问时加上了“请用一句话说明地点和开放时间”。
- **遇到的问题**　第一版已经回答了地点和时间，随后又讲了身份验证、邮寄和电子文件。对周末专程返校的毕业生，两台终端的开放时间差异更要紧。
- **修改与结果**　Codex 把复问发给原系统。回答用一句话指出教务处正门旁的终端全天开放，含周末和法定节假日。核对指南后可以看到，教务处前台的另一台终端周末停用。[实际回答](screenshots/registry-transcript-hours.png) · [教务处的终端开放时间表](https://registry.cuhk.edu.cn/page/387)
- **参赛者判断**　团队要求“问不同的问题”，也要求英文版与中文版使用相同截图。这个办事案例和前一轮的师资查询都得到保留，两种语言展示同一张实测原图，分别配上图注。

### 第五轮 · 除了一个节点的邻居，能看到整张网络是什么样吗？

- **关键 Prompt**　看过节点特写后，团队提出“展示一下节点总览，就是显示好多节点的图”。
- **遇到的问题**　“计算社会科学”“计算机视觉”和“自助打印终端”的特写能读出局部关系，却很难从中看出学院、书院、人物和研究方向如何同时出现在一张图里。
- **修改与结果**　Codex 回到原系统的“知识图谱”，打开总览和颜色图例，保留界面上的节点与边计数。此次视图显示 **120 个节点、1,775 条关系**。中英文两版都先放总览，再放三个节点特写。[图谱总览原图](screenshots/campus-graph-overview.png) · [双语 README 截图](../../README.md#original-screenshots)
- **参赛者判断**　团队将图谱与问答并列为作品的两个主要功能。总览用来读网络的结构，特写用来读具体关系。图注中的计数只对应这次视图。评委使用团队指定的校园网原系统。

**核验记录。** 团队还要求说明数据来自哪些网站、怎样处理。Codex 对照建库结果核实了主索引的 29,261 份文档和 63,727 个片段，并逐题比对了 36 页试点索引的 30 道检索题。29 题的预期网页排第一，30 题均排在前三。这个指标衡量网页检索。问答内容另行对照原文，例如历史上的一次图书馆学习室查询曾混入学勤书院的预约步骤。原项目的 12 项规则测试已重跑通过。[逐题排名与来源统计](evaluation.json) · [规则测试](../../campus_rag/test_pipeline.py)

## English

**Recorded on 6 December 2026.** Qwen generated the answers in the campus system. During submission preparation, we used OpenAI Codex to check saved runs, ask questions in the original interface and capture screenshots. The team chose the questions, presentation and access point. The first two rounds reconstruct changes from the project’s saved comparisons and prompts. The last three document the team’s requests to Codex and the results. Prompts below are translated from Chinese.

### Round 1 · Why did two academic years share a single “second term” node?

- **Key prompts.** Two pilot questions asked “According to the tentative calendar, when does the second term of 2026–27 start?” and “On what date do spring term classes begin in 2025–26?”
- **Problem.** The original graph linked both calendars to one “second term” node. Its description contained two start dates, making it easy to pair a date with the wrong year even after retrieving the calendars.
- **Change and result.** Before merging entities, the project read the year from each calendar title and updated both the node name and its relationship endpoints. The comparison run produced separate second-term nodes for 2025–26 and 2026–27, each with one source. Codex checked the two saved runs. [Academic year and entity handling](../../campus_rag/entities.py#L199)
- **Team judgement.** The project made it a regression test that both a term and its exams must retain their academic year. In the pilot, the correct Registry calendar ranked first for each question. [Regression test](../../campus_rag/test_pipeline.py#L146) · [Retrieval results for questions 1 and 2](evaluation.json)

### Round 2 · A student society is organising a talk for 60 people. What should the first sentence tell them?

- **Key prompt.** The project instructed the model to “give an answer relevant to the person’s situation in the first sentence.” The students needed to know whether they could book, which training room would fit and how to apply.
- **Problem.** The first answer restated the plan for a 60-person event. Students had to read into the next section to learn that they must apply as a group. The project saved the two runs as `tone-before.ndjson` and `tone-final-answer.ndjson`.
- **Change and result.** The revised prompt asked the model to address the user’s circumstances first. The next answer opened with the group-booking condition and selected Room 209 for its 60 seats. It explained that a supervising teacher could book the room or the group could submit a form at least three days ahead. [Project prompt](../../campus_rag/pipeline.py#L43) · [Training rooms](https://library.cuhk.edu.cn/zh-hans/training-room)
- **Team judgement.** The project’s rule allows the model to rank or recommend options only when the circumstances or sources support a preference. The revised answer still recommended asking a teacher. The library lists two routes, so we retained both and recorded the unsupported preference as an issue. [Training room rules](https://library.cuhk.edu.cn/zh-hans/training-room-regulations)

### Round 3 · Who works on computer vision? Who is the dean of HSS?

- **Key prompt.** The team asked for questions such as “Which professors work on computer vision?” and “Who is the dean of HSS?” Codex tried both in the original system and also asked for two researchers’ fields and university profile pages.
- **Problem.** The model inferred one profile URL from an email address and acknowledged that the cited page did not supply the URL. When asked for the current dean, the system also retrieved records of past appointments.
- **Change and result.** Codex opened the computer vision node and checked one of its neighbours, Baoyuan Wu, against his School of Artificial Intelligence profile. For the dean query, the cited HSS leadership page listed Wenfang Tang as dean. [Computer vision node](screenshots/research-computer-vision.png) · [Baoyuan Wu’s profile](https://sai.cuhk.edu.cn/zh-hans/teacher/121) · [HSS leadership](https://hss.cuhk.edu.cn/page/840)
- **Team judgement.** The team asked for original screenshots. The submission uses the graph to find researchers and the Q&A screen to check a current appointment. It links to a faculty profile confirmed on the university website. [Original dean query](screenshots/hss-dean.png)

### Round 4 · Which terminal can a graduate use to print a transcript at the weekend?

- **Key prompt.** The first question was “I’m an undergraduate alumnus coming back on Saturday to print an official paper transcript. Where is the terminal, and when can I use it?” The follow-up added “Please give the location and opening hours in one sentence.”
- **Problem.** The first reply gave the location and hours, then went on to cover authentication, postal delivery and electronic documents. For someone making a weekend trip, what mattered was that the two terminals kept different hours.
- **Change and result.** Codex submitted the narrower prompt. The system answered in one sentence that the terminal beside the Registry’s main entrance is open around the clock, including weekends and public holidays. The Registry’s timetable also confirms that the other terminal, at the front desk, closes at weekends. [Original answer](screenshots/registry-transcript-hours.png) · [Registry opening hours](https://registry.cuhk.edu.cn/page/387)
- **Team judgement.** The team wanted a range of questions and matching screenshots in both languages. It kept this practical task alongside the faculty query. Both README sections show the same captured answer with captions in the reader’s language.

### Round 5 · What does the network look like beyond a single node’s neighbours?

- **Key prompt.** After seeing the close-ups, the team asked, “Show a node overview, a view with lots of nodes.”
- **Problem.** The close-ups of computational social science, computer vision and the self-service printing terminal made individual connections readable. They gave little sense of how schools, residential colleges, people and research fields fit together in one view.
- **Change and result.** Codex opened the overview and colour legend in the original Knowledge Graph tab and kept the on-screen counters in the screenshot. The view showed **120 nodes and 1,775 relationships**. Both README sections now open their graph gallery with this overview, followed by the three close-ups. [Original graph overview](screenshots/campus-graph-overview.png) · [Bilingual README gallery](../../README.md#english-screenshots)
- **Team judgement.** The team gave the graph and Q&A equal prominence. The overview shows network structure, while close-ups let readers inspect individual relationships. The caption reports the counts for the displayed view. Judges access the original system on the campus network.

**Verification.** The team also asked where the data came from and how it was processed. Codex checked the main build’s 29,261 documents and 63,727 passages, then compared all 30 retrieval questions against the saved results from the 36-page pilot index. The expected page ranked first for 29 questions and in the top three for all 30. This measures page retrieval. Answers were checked separately against their sources. One historical library study-room answer, for instance, mixed in booking instructions for Diligentia College. All 12 existing rule tests passed on rerun. [Per-question rankings and source counts](evaluation.json) · [Rule tests](../../campus_rag/test_pipeline.py)
