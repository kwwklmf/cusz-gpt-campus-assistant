# CUSZ-GPT · 校园问答与知识图谱

CUSZ-GPT 帮助香港中文大学（深圳）的学生用两种方式了解校园。有具体问题，可以在**校园问答**里查清办事条件和规则。对某个项目或书院感兴趣，可以在**知识图谱**里从一个名字出发，逐步探索相关的专业、机构和活动。两种方式都能回到校方原文核对。

**[体验校园问答](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#qa)**　·　**[探索知识图谱](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#graph)**　·　[问答演示短片](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/campus-demo.mp4)　·　[English](#english)

## 系统实拍 · Screenshots

**校园问答 · Campus Q&A**

学生在原系统中一次问了三个预约条件。工作台在同一条回答里给出校园账户、至少两人和可提前七天，并列出参考条目。[图书馆预约页](https://library.cuhk.edu.cn/zh-hans/study-room-reservation) · [学习室使用规则](https://library.cuhk.edu.cn/zh-hans/study-room-regulations)

![原系统问答工作台的真实记录：学生询问学习室预约条件，系统回答并列出参考条目。](docs/competition/screenshots/campus-qa.png)

**知识图谱 · Knowledge Graph**

在原系统的 LightRAG 图谱浏览器中选中「丘成桐班」，一跳视图显示 21 个节点和 24 条关系。图上能看到「数学科学」和「中大合作办公室」等相邻实体，右侧列出所选节点的属性与邻接关系。[在公开演示中探索丘成桐班](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#graph)

![原系统图谱实拍：丘成桐班与周围实体的连线及关系标签，右侧可见节点详情。](docs/competition/screenshots/campus-graph.png)

## 快速体验

打开网站即可操作，无需登录或安装。

| 入口 | 可以怎样用 |
| --- | --- |
| **校园问答** | 选「办一场 60 人分享会」。图书馆 209 室坐得下 60 人，但房间介绍只回答了容量问题。问答同时找出另一页的学生团体预约规则，你可以分别打开两份原文。 |
| **知识图谱** | 从「丘成桐班」点进「人工智能」，再看哪所大学开设这项主修。回到丘成桐班，沿「数学科学」探索另一条路径，就能理解两校在这个双主修项目中各自承担什么。[学院项目介绍](https://sai.cuhk.edu.cn/page/259) |

想自己找资料，还可以打开「动手检索」，输入「成绩单」搜索收录的网页，或选一道试点题查看来源排名。

## 数据与实现

- **问答**使用 BGE-M3 检索相关网页片段，结合 LightRAG 找到的实体和关系生成带出处的回答。线上评审版保留了真实问答记录，检索示例在浏览器内运行。
- **图谱**将大学、项目、专业等实体表示为节点，将资料中能够核对的关系连成边。36 页资料的已验证试点图谱包含 **337 个节点、384 条边**。公开样例精选了其中的 **27 个节点和 30 条关系**，支持逐节点探索和查看官网依据。
- 主索引共收录 **29,261 份网页文档**。单独在 36 页资料上测试 30 道来源检索题，29 题的预期网页排在第一，全部 30 题都能在前三项中找到预期网页。[逐题检索结果](docs/competition/evaluation.json) · [AI 协作日志](docs/competition/AI_COLLABORATION.md)

## English

**CUSZ-GPT** gives students at The Chinese University of Hong Kong, Shenzhen two ways to explore campus information. Use **Campus Q&A** to answer a practical question, or use the **Knowledge Graph** to follow connections between programmes, majors and institutions. Both lead back to the university pages that support what you see.

| Try it | What to explore |
| --- | --- |
| [Campus Q&A](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#qa) | Choose the 60-person student event. One library page identifies a room with enough seats, while another explains how student groups can reserve it. The recorded answer brings them together. |
| [Knowledge Graph](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#graph) | Start at 丘成桐班 and select 人工智能 (Artificial Intelligence) or 数学科学 (Mathematical Sciences). Follow each major to the university that offers it, then open the source for that relationship. |

The full Q&A system uses BGE-M3 and LightRAG. The public site includes recorded answers, browser-based retrieval and an interactive graph of 27 entities and 30 relationships drawn from a 36-page pilot graph with 337 nodes and 384 edges. The main index contains 29,261 web documents. In a separate 30-question retrieval pilot, the expected source ranked first for 29 questions and in the top three for all 30. [Evaluation results](docs/competition/evaluation.json)

## 本地运行 · Run locally

下载并解压仓库，在浏览器中打开 `docs/competition/index.html`，即可离线体验问答、检索和图谱。要运行模型生成新回答，可使用随附的四条图书馆资料建立一个小索引。[模型配置与运行命令](docs/competition/README.md#reproduce)

To explore the demo offline, download and extract the repository and open `docs/competition/index.html` in a browser. To generate fresh answers, follow the model setup and indexing commands using the four included library excerpts. [Model-backed quick start](docs/competition/README.md#reproduce)
