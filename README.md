<a id="chinese"></a>

# CUSZ-GPT · 校园问答与知识图谱

**[进入校园问答与知识图谱（需连接校园网）](http://10.27.127.9:37013/webui/) · [原系统截图](#original-screenshots) · [AI 协作日志](docs/competition/AI_COLLABORATION.md) · [English](#english)**

在香港中文大学（深圳），查第二学期哪天开学要找教务处校历，了解一位老师的研究方向要找学院主页，判断某个研究生项目是否适合自己，还要翻课程介绍。CUSZ-GPT 把这些分散的公开资料做成了两个可以一起使用的工具。

- **校园问答**适合已经有具体问题的学生。用中文提问，系统查找相关网页片段，组织回答，并列出可核对的出处。
- **知识图谱**适合还在探索的学生。从「计算社会科学」这样的学科名称出发，可以查看相关学院、数据科学、机器学习等相邻节点，再沿感兴趣的关系向下探索。

### 数据来自哪里

主索引使用 **2026 年 11 月 24 日**采集的公开网页，覆盖 **46 个主机名**。其中 43 个来自港中大（深圳）的大学、学院、书院和服务部门。其余三个是香港中文大学主站、前海国际事务研究院和深圳市大数据研究院。以下是实际收录的来源。

| 来源 | 收录内容举例 | 官网 |
| --- | --- | --- |
| 大学与学院 | 学校公告、师资、研究方向、硕博项目。人文社科学院主站收录 1,153 份文档，其研究生项目站另有 211 份。 | [大学官网](https://www.cuhk.edu.cn/zh-hans) · [人文社科学院](https://hss.cuhk.edu.cn/) · [HSS 研究生项目](https://hsspg.cuhk.edu.cn/) · [数据科学学院](https://sds.cuhk.edu.cn/) |
| 教务与校园服务 | 学年校历、成绩单办理、图书馆空间及预约规定。 | [教务处](https://registry.cuhk.edu.cn/) · [图书馆](https://library.cuhk.edu.cn/zh-hans) |
| 其他大学与研究机构官网 | 大学信息、研究团队、科研项目及学术活动。 | [香港中文大学](https://www.cuhk.edu.hk/) · [前海国际事务研究院](https://www.qiia.org/zh-hans) · [深圳市大数据研究院](https://www.sribd.cn/) |

### 网页怎样变成答案和图谱

1. **采集与去重。** 爬虫提取网页标题和正文，并记录网址与抓取时间。入库时清理网址片段和跟踪参数，同一网址有多个日期版本时保留较新的一份。标题和正文完全相同的页面合为一份文档，所有来源网址仍可追溯。34,281 个来源网址最终整理为 **29,261 份文档**。
2. **切分与检索。** 系统把长文递归切成有重叠的段落，目标长度为 750 个 token，相邻段重叠 80 个 token。BGE-M3 将 **63,727 个文本片段**编码为 1,024 维向量，让不同措辞的问题也能找到意思相近的原文。
3. **构建图谱。** LightRAG 使用 Qwen3.6-35B-A3B 抽取人物、机构、项目及其关系。入库时统一校名别称，并用校历标题区分不同学年的「第二学期」。主图谱有 **40 万余个节点和 63 万余条关系**。
4. **回答与溯源。** 提问时，系统结合文本检索和图谱中的相关实体与关系，取回支持答案的网页片段。模型依据原文回答，来源表把引用编号映射回网页。实测中，旧新闻曾让系统报出过时的教师职称。查询现任职务时，可以用引用里的信息与学院最新教师页核对。[文档处理代码](campus_rag/documents.py) · [索引与查询代码](campus_rag/pipeline.py)

### 在线体验与验证

连接香港中文大学（深圳）校园网后，打开原系统，在「检索」中提问，或在「知识图谱」中搜索节点、展开相邻关系。下方截图来自这套使用主索引的系统。

我们在收录了 36 个网页的试点索引上用 30 道题检查来源检索。29 题的预期网页排在第一，30 题均排在前三。这项测试衡量找回正确网页的能力，生成答案的准确性仍需逐项对照原文。开发期间，团队使用 OpenAI Codex 对比模型、调试实体合并规则，并测试索引的分批保存和断点恢复。[逐题结果与 46 个主机名的统计](docs/competition/evaluation.json)

### 真实用户反馈与改进

| 试用者 | 遇到的问题 | 团队的改进与核验 |
| --- | --- | --- |
| 匿名用户 1 | 查孙若愚时，发现同一位老师因称呼不同出现在多个节点中。 | 我们回查了每个称呼对应的原文，发现一篇经管学院专访中的“孙教授”实际指孙聪。团队调整了图谱构建流程：对已核实的别名统一名称，并同步更新关系指向。孙若愚个案已完成原文核查，节点合并结果仍待验证。 |
| 匿名用户 2 | 搜索 SRIBD 时，图上看不到它和院长罗智泉的连线。 | 原有的院长关系挂在“深圳市大数据研究院”全名下。我们统一了机构全名和缩写，让问答检索也能识别 SRIBD，并用研究院管理团队页面核对了院长关系。修复后，我们分别用图谱和问答复查了结果。 |

<a id="original-screenshots"></a>

### 原系统截图

#### 校园问答

**HSS 的现任院长是谁？**　系统查到学院领导页，回答为唐文方教授。 [学院领导](https://hss.cuhk.edu.cn/page/840)

![HSS 的现任院长是谁？ 系统查到学院领导页，回答为唐文方教授。](docs/competition/screenshots/hss-dean.png)

**哪些学生可以在同声传译实验室练习，能练什么？**　翻译专业的本科生和研究生可以在这里练习口译和同声传译。 [同声传译实验室](https://hss.cuhk.edu.cn/article/522)

![哪些学生可以在同声传译实验室练习，能练什么？ 翻译专业的本科生和研究生可以在这里练习口译和同声传译。](docs/competition/screenshots/hss-interpreting-lab.png)

**本科毕业生周末返校，去哪里打印正式成绩单？**　教务处正门旁的自助终端全天开放，周末和法定节假日也可使用。 [毕业生正式成绩单申请指南](https://registry.cuhk.edu.cn/page/387)

![本科毕业生周末返校，去哪里打印正式成绩单？ 教务处正门旁的自助终端全天开放，周末和法定节假日也可使用。](docs/competition/screenshots/registry-transcript-hours.png)

#### 知识图谱

**校园知识图谱总览**　这张图展示了主索引中连接较多的 120 个节点，以及它们之间的 1,775 条关系。图中的绿色节点包括人文社科学院、学勤书院等机构，蓝色节点代表人物或角色。连线表示两个节点之间的关系。

![校园知识图谱总览，120 个节点用连线连成网络，其中有学院、书院、人物和研究方向。](docs/competition/screenshots/campus-graph-overview.png)

**计算社会科学**　相邻节点包括人文社科学院、机器学习和大数据。

![计算社会科学 相邻节点包括人文社科学院、机器学习和大数据。](docs/competition/screenshots/hss-computational-social-science.png)

**计算机视觉**　图谱连接到吴保元等研究人员，也显示相关学院。 [吴保元教师主页](https://sai.cuhk.edu.cn/zh-hans/teacher/121)

![计算机视觉 图谱连接到吴保元等研究人员，也显示相关学院。](docs/competition/screenshots/research-computer-vision.png)

**自助打印终端**　从这台设备可以找到教务处、正式成绩单和排名证明。

![自助打印终端 从这台设备可以找到教务处、正式成绩单和排名证明。](docs/competition/screenshots/registry-self-service-terminal.png)

### 本地运行

项目使用 Python 3.11 或更高版本。`python -m campus_rag build` 将采集的网页写入索引，`python -m campus_rag query --answer` 使用语言模型和 BGE-M3 嵌入服务检索并回答问题。可在仓库根目录运行以下命令检查文档与实体处理规则。[模型配置、建库与查询命令](campus_rag/README.md)

```bash
python3 -m unittest campus_rag.test_pipeline
```

<a id="english"></a>

## English

**[Open Campus Q&A and Knowledge Graph (campus network required)](http://10.27.127.9:37013/webui/) · [Original system screenshots](#english-screenshots) · [AI collaboration log](docs/competition/AI_COLLABORATION.md#english) · [中文](#chinese)**

At The Chinese University of Hong Kong, Shenzhen, the Registry publishes semester dates, schools maintain faculty profiles, and graduate programmes describe their courses on separate sites. CUSZ-GPT brings these public pages together in two tools students can use side by side.

- **Campus Q&A** is for students who have a specific question. Ask in Chinese to retrieve relevant passages, read an answer, and check the pages behind it.
- **The Knowledge Graph** is for students exploring a topic. Start with *computational social science*, for example, to find neighbouring nodes such as schools, data science and machine learning, then follow a connection that interests you.

### Data sources

The main index uses public pages collected on **24 November 2026** from **46 hostnames**. Of these, 43 belong to the university, its schools, residential colleges and service offices in Shenzhen. The other three are the CUHK main site in Hong Kong and the two research institutes listed below.

| Source | Examples of indexed material | Official sites |
| --- | --- | --- |
| University and schools | Announcements, faculty profiles, research interests and postgraduate programmes. The School of Humanities and Social Science (HSS) accounts for 1,153 documents on its main site and a further 211 on its postgraduate site. | [University](https://www.cuhk.edu.cn/zh-hans) · [HSS](https://hss.cuhk.edu.cn/) · [HSS postgraduate programmes](https://hsspg.cuhk.edu.cn/) · [School of Data Science](https://sds.cuhk.edu.cn/) |
| Registry and campus services | Academic calendars, transcript procedures, library spaces and booking rules. | [Registry](https://registry.cuhk.edu.cn/) · [Library](https://library.cuhk.edu.cn/zh-hans) |
| Other university and research institute sites | University information, research teams, projects and academic events. | [CUHK](https://www.cuhk.edu.hk/) · [Institute for International Affairs, Qianhai](https://www.qiia.org/zh-hans) · [Shenzhen Research Institute of Big Data](https://www.sribd.cn/) |

### From a web page to an answer or a graph node

1. **Collect and deduplicate.** The crawler extracts each page’s title and body and records its URL and capture time. During indexing, the system strips URL fragments and tracking parameters and keeps the newer dated version of a page. Pages with identical titles and text share a document, with every source URL retained. This produced **29,261 documents** from 34,281 source URLs.
2. **Split and retrieve.** Long documents are split recursively into passages with a target of 750 tokens and an overlap of 80 tokens. BGE-M3 encodes the **63,727 passages** as 1,024-dimensional vectors, so questions can retrieve relevant text even when the wording differs.
3. **Build the graph.** LightRAG uses Qwen3.6-35B-A3B to extract people, organisations, programmes and their relationships. Indexing rules reconcile university aliases and use calendar titles to keep the *second semester* in different academic years distinct. The main graph contains **over 400,000 nodes and 630,000 relationships**.
4. **Answer with sources.** At query time, the system combines passage retrieval with related graph entities and relationships. The model answers from the retrieved text, and a source map resolves citations to the original pages. In testing, an older news article led to an outdated faculty title. For current appointments, readers can compare the cited information with the school’s latest faculty page. [Document processing](campus_rag/documents.py) · [Indexing and queries](campus_rag/pipeline.py)

### Online edition and evaluation

Connect to the CUHK-Shenzhen campus network and open the original system. Choose **检索** (Retrieval) to ask a question, or **知识图谱** (Knowledge Graph) to search for a node and explore its neighbours. The screenshots below come from this system running the main index.

We tested source retrieval with 30 questions on a pilot index of 36 web pages. The expected page ranked first for 29 questions and in the top three for all 30. This measures retrieval of the expected source. The accuracy of generated answers requires a separate check against the cited text. During development, the team used OpenAI Codex to compare models, debug entity resolution and test batch writes and recovery after interruptions. [Per-question results and counts by hostname](docs/competition/evaluation.json)

### User feedback and improvements

| Tester | What they found | What we changed and checked |
| --- | --- | --- |
| Anonymous tester 1 | When looking up Sun Ruoyu (孙若愚), the tester found several nodes for the same professor under different forms of his name. | We traced each name to its source. In one business school interview, “Professor Sun” referred to Sun Cong (孙聪). We updated graph construction so that verified aliases share a name and their relationships point to the same node. We completed the source review for Sun Ruoyu. The resulting node merge still needs verification. |
| Anonymous tester 2 | Searching for SRIBD showed no connection to its director, Luo Zhiquan (罗智泉). | The director relationship was attached to the institute’s full Chinese name, 深圳市大数据研究院. We unified the full name and acronym, added acronym recognition to Q&A retrieval, and checked the director relationship against the institute’s leadership page. We then tested the result in both the graph and Q&A. |

<a id="english-screenshots"></a>

### Original system screenshots

#### Campus Q&A

**Who is the dean of HSS?** The answer identifies Professor Wenfang Tang and cites the school’s leadership page. [School leadership](https://hss.cuhk.edu.cn/page/840)

![Who is the dean of HSS? The answer identifies Professor Wenfang Tang and cites the school’s leadership page.](docs/competition/screenshots/hss-dean.png)

**Who can train in the simultaneous interpreting lab, and what can they practise?** Undergraduate and postgraduate translation students can use the lab to practise interpreting, including simultaneous interpreting. [Interpreting lab](https://hss.cuhk.edu.cn/article/522)

![Who can train in the simultaneous interpreting lab, and what can they practise? Undergraduate and postgraduate translation students can use the lab to practise interpreting, including simultaneous interpreting.](docs/competition/screenshots/hss-interpreting-lab.png)

**Where can undergraduate alumni print an official transcript at the weekend?** The self-service terminal beside the Registry’s main entrance is open 24 hours a day, including weekends and public holidays. [Official transcript guide for graduates](https://registry.cuhk.edu.cn/page/387)

![Where can undergraduate alumni print an official transcript at the weekend? The self-service terminal beside the Registry’s main entrance is open 24 hours a day, including weekends and public holidays.](docs/competition/screenshots/registry-transcript-hours.png)

#### Knowledge graph

**Campus knowledge graph overview** This view shows 120 highly connected nodes from the main index and the 1,775 relationships among them. Green nodes include institutions such as the School of Humanities and Social Science and Diligentia College. Blue nodes represent people or roles. A line connects two related nodes.

![Overview of 120 interconnected campus graph nodes, including schools, residential colleges, people and research fields.](docs/competition/screenshots/campus-graph-overview.png)

**Computational social science** Neighbours include HSS, machine learning and big data.

![Computational social science Neighbours include HSS, machine learning and big data.](docs/competition/screenshots/hss-computational-social-science.png)

**Computer vision** The graph connects this field to researchers such as Baoyuan Wu and shows related schools. [Baoyuan Wu’s faculty profile](https://sai.cuhk.edu.cn/zh-hans/teacher/121)

![Computer vision The graph connects this field to researchers such as Baoyuan Wu and shows related schools.](docs/competition/screenshots/research-computer-vision.png)

**Self-service printing terminal** This device connects to the Registry, official transcripts and certificates of class rank.

![Self-service printing terminal This device connects to the Registry, official transcripts and certificates of class rank.](docs/competition/screenshots/registry-self-service-terminal.png)

### Run locally

The project uses Python 3.11 or later. `python -m campus_rag build` indexes the collected web pages. `python -m campus_rag query --answer` uses the language model and BGE-M3 embeddings to retrieve evidence and answer questions. Run the command below from the repository root to test the document and entity processing rules. [Model setup, indexing and query commands](campus_rag/README.md)

```bash
python3 -m unittest campus_rag.test_pipeline
```
