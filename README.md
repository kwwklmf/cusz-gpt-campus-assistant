# CUSZ-GPT · 校园问答与知识图谱

CUSZ-GPT 帮助香港中文大学（深圳）的学生用两种方式了解校园。有具体问题，可以在**校园问答**里查清办事条件和规则。对某个项目或书院感兴趣，可以在**知识图谱**里从一个名字出发，逐步探索相关的专业、机构和活动。两种方式都能回到校方原文核对。

**[体验校园问答](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#qa)**　·　**[探索知识图谱](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#graph)**　·　[问答演示短片](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/campus-demo.mp4)　·　[English](#english)

## 系统实拍 · Screenshots

**校园问答 · Campus Q&A**

三个本科生想约图书馆学习室。在网站输入这个问题，回答会同时列出本科生、交换生和其他读者的时长限制。截图中，本机阅读模型标出了「2 小时」。[学习室使用规则](https://library.cuhk.edu.cn/zh-hans/study-room-regulations) · [查看原系统问答记录](docs/competition/screenshots/campus-qa.png)

![网站实际运行画面，显示新输入的问题、学习室时长、校方出处及本机模型标出的片段。](docs/competition/screenshots/online-qa.png)

**知识图谱 · Knowledge Graph**

从「丘成桐班」出发，可以沿「人工智能」或「数学科学」探索两所大学各自开设的主修。图中的相邻实体可点击，关系面板给出学院的原文出处。[在网站中探索](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#graph) · [查看原系统 LightRAG 图谱](docs/competition/screenshots/campus-graph.png)

![网站实际图谱，中心为丘成桐班，周围展示双主修、所属院校等相邻实体，下方附关系与出处。](docs/competition/screenshots/online-graph.png)

### 更多校园问答 · Campus questions

**52 人的社团分享会，哪间培训室坐得下？** 图书馆 209 室有 60 个座位，309 室有 40 个。回答还找到另一份预约规则，说明学生团体可以请老师代订，或至少提前三天交表。[现场提问](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#qa) · [培训教室](https://library.cuhk.edu.cn/zh-hans/training-room) · [预约规则](https://library.cuhk.edu.cn/zh-hans/training-room-regulations)

<img src="docs/competition/screenshots/qa-training-room.png" width="500" alt="为 52 人活动选出 209 室，房间容量与团体预约办法分别附有图书馆出处。">

**两个学年的第二学期分别哪天开学？** 2025–26 学年的答案是 2026 年 1 月 5 日。2026–27 学年的答案是 2027 年 1 月 11 日，后一份校历标为暂定。两条答句各自链接到对应学年的原文。[2025–26 校历](https://registry.cuhk.edu.cn/page/250) · [2026–27 暂定校历](https://registry.cuhk.edu.cn/page/277)

<img src="docs/competition/screenshots/qa-calendar-comparison.png" width="500" alt="对照两个学年第二学期的开课日期，每个日期下都有对应的教务处校历。">

### 更多图谱节点 · Graph nodes

**永平书院面向哪些学生？** 从「永平书院」选中「研究生」，图谱会标出两者的关系。旁边的「全人培养」是另一个可继续探索的节点。[打开永平书院节点](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#graph/%E6%B0%B8%E5%B9%B3%E4%B9%A6%E9%99%A2) · [书院简介](https://duanfamily.cuhk.edu.cn/page/119)

<img src="docs/competition/screenshots/graph-yongping-college.png" width="660" alt="永平书院连接研究生、全人培养等实体，当前高亮的关系是核心学生群体。">

**正式成绩单可以在哪里打印？** 「自助打印终端」连接了可打印的文件和设备位置。选中「教务处正门旁」，下方就能打开教务处的办理指南。[打开自助打印终端节点](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#graph/%E8%87%AA%E5%8A%A9%E6%89%93%E5%8D%B0%E7%BB%88%E7%AB%AF) · [正式成绩单申请指南](https://registry.cuhk.edu.cn/page/387)

<img src="docs/competition/screenshots/graph-transcript-terminal.png" width="660" alt="自助打印终端连接正式成绩单、毕业证明信和两个地点，高亮教务处正门旁的位置关系。">

## 快速体验

打开网站即可操作，无需登录或安装。

| 入口 | 可以怎样用 |
| --- | --- |
| **校园问答** | 输入「我们两个本科生去图书馆小组学习室，一次能约多久？」或自己换个问法。回答会附上学习室规则。还可以让本机阅读模型在第一条依据里标出相关片段。 |
| **知识图谱** | 从「丘成桐班」点进「人工智能」，再看哪所大学开设这项主修。也可以搜索实体名称，沿相邻节点继续探索，查看每条关系的校方出处。[学院项目介绍](https://sai.cuhk.edu.cn/page/259) |

想自己找资料，还可以打开「动手检索」，输入「成绩单」搜索收录的网页，或选一道试点题查看来源排名。

## 数据与实现

- **问答**使用 BGE-M3 检索相关网页片段，结合 LightRAG 找到的实体和关系生成带出处的回答。线上版在浏览器内检索由 46 个校方网页整理出的 93 段资料，按提问提取有依据的答句，资料不足时提示缺口。可选的中文 ALBERT 阅读模型在本机标出相关片段，首次使用约下载 28 MB。
- **图谱**将大学、项目、专业等实体表示为节点，将资料中能够核对的关系连成边。36 页资料的已验证试点图谱包含 **337 个节点、384 条边**。线上版支持搜索全部试点实体。30 条关系另经原文核对，其余关系显示模型抽取标记，每条都附出处。
- 主索引共收录 **29,261 份网页文档**。单独在 36 页资料上测试 30 道来源检索题，29 题的预期网页排在第一，全部 30 题都能在前三项中找到预期网页。[逐题检索结果](docs/competition/evaluation.json) · [AI 协作日志](docs/competition/AI_COLLABORATION.md)

## English

**CUSZ-GPT** gives students at The Chinese University of Hong Kong, Shenzhen two ways to explore campus information. Use **Campus Q&A** to answer a practical question, or use the **Knowledge Graph** to follow connections between programmes, majors and institutions. Both lead back to the university pages that support what you see.

| Try it | What to explore |
| --- | --- |
| [Campus Q&A](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#qa) | Type a new question in Chinese, such as “两个本科生能约几小时的小组学习室？” (How long can two undergraduates book a study room?). Check the cited library rules or use the optional on-device reader to highlight a relevant span. |
| [Knowledge Graph](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/#graph) | Start at 丘成桐班 and select 人工智能 (Artificial Intelligence) or 数学科学 (Mathematical Sciences). Follow each major to the university that offers it, then open the source for that relationship. |

The screenshots show how to choose a room for 52 participants, compare two academic calendars, explore Yongping College, and locate a self-service transcript printer. [Q&A screenshots](#更多校园问答--campus-questions) · [Graph screenshots](#更多图谱节点--graph-nodes)

The full Q&A system uses BGE-M3 and LightRAG. The public site answers new questions against 93 passages from 46 university pages in the browser. An optional Chinese ALBERT reader runs locally and downloads about 28 MB on first use. The graph includes all 337 entities and 384 relationships from the 36-page pilot. Each relationship links to its source, and the interface distinguishes the 30 reviewed relationships. The main index contains 29,261 web documents. In a separate 30-question retrieval pilot, the expected source ranked first for 29 questions and in the top three for all 30. [Evaluation results](docs/competition/evaluation.json)

## 本地运行 · Run locally

下载并解压仓库即可本地运行。运行下方命令后，打开 `http://localhost:8000/competition/` 即可体验含模型精读的问答和图谱。若要复现原项目的生成式问答，可用附带的四条图书馆资料建立一个小索引。[模型配置与运行命令](docs/competition/README.md#reproduce)

From the repository root, serve the site locally and open `http://localhost:8000/competition/`. The browser reader and graph assets are included. To reproduce the original generative pipeline, index the four library excerpts using the setup guide. [Model-backed quick start](docs/competition/README.md#reproduce)


```bash
python3 -m http.server 8000 --directory docs
```
