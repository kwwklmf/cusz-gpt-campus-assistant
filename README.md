# CUSZ-GPT 校园问答助手

CUSZ-GPT 帮助香港中文大学（深圳）的学生查清校园里的具体问题。它从图书馆、教务处等部门的网站检索资料，把分散在不同页面的规定放进同一个回答里，并附上校方原文，方便核对。

**[在线体验 · Try the demo](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/)**　·　[观看演示短片](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/campus-demo.mp4)　·　[English](#english)

[![学习室预约问答实录，画面中可见学生的问题、模型回答，以及分别说明账户和人数要求的两份图书馆原文。](docs/competition/assets/readme-preview.png)](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/)

## 快速体验

打开网站即可使用，无需登录或安装。

| 在网站上试什么 | 可以看到什么 |
| --- | --- |
| 在「问答实录」选 **办一场 60 人分享会** | 图书馆哪间教室坐得下？学生如何预约？回答把 209 室的 60 个座位与学生团体的两种预约途径连起来，房间介绍和预约规则各有出处。 |
| 选 **比较两份校历** | 对照两个学年的「第二学期」，查看各自的开学日期，核对哪一份校历标为暂定。 |
| 切到 **动手检索** | 输入「成绩单」搜索官网资料，或从 15 道试点题中选择 TA108 自助终端问题，查看浏览器算出的前三条来源和相似度。 |

## 工作原理

在完整系统中，BGE-M3 根据问题的含义找到相关网页片段，LightRAG 再利用实体之间的关系补充上下文。例如，系统把学年保存在学期名称中，让两份校历里的「第二学期」各自对应正确的原文。语言模型据此生成回答，并把引用映射回网页。公开演示提供已保存的真实问答，以及可在浏览器中运行的样本检索。

主索引收录了 **29,261 份网页文档**。另一次使用 36 页资料的检索试点中，30 道题有 29 道将预期来源排在首位，全部 30 道都在前三项内找到预期来源。这组数字衡量的是查找出处的表现。[逐题评测记录](docs/competition/evaluation.json) · [AI 协作日志](docs/competition/AI_COLLABORATION.md)

## English

**CUSZ-GPT** helps students at The Chinese University of Hong Kong, Shenzhen find answers to everyday campus questions and check the university pages behind them. A student planning a talk for 60 people, for example, needs two pieces of information. The library’s room directory gives the seating capacity, while its booking policy explains how a student group can reserve the room. The assistant brings both into one answer.

[Open the demo](https://kwwklmf.github.io/cusz-gpt-campus-assistant/competition/) and choose **办一场 60 人分享会** to follow that case, or **比较两份校历** to compare term dates. In **动手检索**, search for a keyword or select a pilot question to see the three highest-ranked sources. The public demo runs in the browser and includes recorded answers. The full system uses BGE-M3 and LightRAG to retrieve evidence and generate cited answers to new questions.

The main index contains 29,261 web documents. In a separate 30-question retrieval pilot on 36 pages, the expected source ranked first for 29 questions and in the top three for all 30. [Evaluation results](docs/competition/evaluation.json) · [AI collaboration log](docs/competition/AI_COLLABORATION.md)

## 本地运行 · Run locally

下载并解压仓库，用浏览器打开 `docs/competition/index.html` 即可离线体验。要用模型回答新问题，可用仓库附带的四条图书馆资料建立一个小索引。[模型配置与运行命令](docs/competition/README.md#reproduce)

To try the demo offline, download and extract the repository, then open `docs/competition/index.html` in your browser. To generate fresh answers, follow the model setup and indexing commands using the four included library excerpts. [Model-backed quick start](docs/competition/README.md#reproduce)
