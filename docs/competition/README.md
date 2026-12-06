# CUSZ-GPT · 校园问答与知识图谱

**校园生活 · The Chinese University of Hong Kong, Shenzhen**

一位新生想和同学订一间学习室。预约入口告诉她用什么账户登录，另一份规定才写明最少几人、能提前几天。CUSZ-GPT 帮港中大（深圳）师生和申请者把分散在校园网站上的规定查到一起，回答具体问题，并给出可以逐条核对的网页出处。

[校园问答](./index.html#qa) · [知识图谱](./index.html#graph) · [演示短片](./campus-demo.mp4) · [AI 协作日志](./AI_COLLABORATION.md) · [English](#english) · [本地复现 / Reproduce locally](#reproduce)

## 评委体验

打开「知识图谱」，从「丘成桐班」点进「人工智能」或「数学科学」，再查看分别由哪所大学开设。也可从「永平书院」或暂定校历出发，探索活动和学期。线上图谱包含试点的 337 个实体和 384 条关系，支持按名称搜索。30 条关系另经原文核对，每条关系都附校方来源。

在「校园问答」里输入一个新的中文问题。浏览器从 46 个校方网页整理出的 93 段资料中匹配依据，在答案旁附上来源。需要时可用本机中文阅读模型标出依据中的重点。原系统的问答实录可在提问框下方展开。也可打开「动手检索」。选择一道校历题，浏览器会用项目保存的 BGE-M3 向量给 18 篇样本网页重新排序；也可以输入「学习室」等关键词检索 22 篇资料的标题与摘要。原项目的生成式问答使用独立的模型服务。

本地体验请解压材料包，从包根目录运行 `python3 -m http.server 8000 --directory docs`，然后打开 `http://localhost:8000/competition/`。若从 GitHub 进入并看到 HTML 源码，请通过报名表中的已发布作品链接访问网页。

| 试问 | 到原文核对什么 |
| --- | --- |
| **30 秒体验**　我们两名本科生想约大学图书馆的小组学习室，用什么账户？几个人起约？最早能提前多久？ | 预约页说明使用自己的校园账户。学习室规则列明至少 2 人组团、可提前 7 天。同一条款还区分了本科生和研究生每次可预约的时长。[小组学习室](https://library.cuhk.edu.cn/zh-hans/study-room-reservation) · [学习室使用规则](https://library.cuhk.edu.cn/zh-hans/study-room-regulations) |
| **进阶案例**　学生社团办一场 60 人分享会，该约图书馆哪间培训教室？怎么约？散场后要做什么？ | 209 室容纳 60 人，309 室容纳 40 人。学生以团体预约，可由分管老师代订，或至少提前三天提交表单。散场时需将家具设备归位。房间容量和预约手续分别见两页。[培训教室](https://library.cuhk.edu.cn/zh-hans/training-room) · [培训教室规则](https://library.cuhk.edu.cn/zh-hans/training-room-regulations) |

## 回答从哪里来

系统为收录的网页保存标题、网址和正文，将正文拆成片段。BGE-M3 根据问题的含义查找片段，LightRAG 还可以沿着实体和关系检索。比如「第二学期」每年都有，系统读取校历标题里的学年，把不同年份的学期分开建模。同样的处理也用于区分不同学位项目的「申请费」。

语言模型根据取回的原文组织答案。回答指令要求保留学年、适用对象和例外，资料不足时说明缺少的依据。问答服务将引用映射回网页，读者可以查看原文的完整条款。知识库按批次更新，实际办事请以相关部门最新公布的规则为准。

## 已验证的范围

| 验证对象 | 结果 | 如何理解 |
| --- | --- | --- |
| 2026 年 12 月 2 日完成的主索引 | 已处理 29,261 份网页文档，来自 46 个不同主机名，生成 63,727 个文本片段 | 描述该次主索引的规模。浏览器评审版使用较小的资料集。 |
| 36 页试点上的 30 道检索题 | 混合检索有 29 题将预期来源排在第一，30 题均在前三项中找到预期来源 | 指标按来源网址计算。生成答案的正确性需对照原文另行判断。[逐题排名与主索引统计](./evaluation.json) |
| 项目规则测试 | 12 项通过 | 涵盖来源处理、学年和项目区分、机构别名等规则。文末命令可复查。 |

<a id="english"></a>

## English

**CUSZ-GPT Campus Q&A Assistant** helps students, staff and applicants at The Chinese University of Hong Kong, Shenzhen find campus rules and check the pages behind each answer. A first-year student booking a study room, for example, needs one page for the sign-in instructions and another for the minimum group size and booking window. The assistant brings both into the answer.

### Try it

The Knowledge Graph is a second entry point. Follow either major from 丘成桐班 to the university that offers it, or start with a college or the tentative academic calendar. Search the 337 pilot entities by name and explore all 384 source-linked relationships. The interface identifies the 30 relationships separately reviewed against university pages.

Ask a new question in Chinese in the Q&A tab. The browser searches 93 passages from 46 university pages. Each supported answer links to the relevant university pages, and an optional local reading model can highlight a span in the first supporting passage. Recorded cases appear below. You can also open the retrieval tab (动手检索). Choose a calendar question to rank 18 sample pages using the project's stored BGE-M3 vectors, or enter a keyword such as 学习室 (study room) to search the titles and summaries of 22 documents. The full model-backed workspace also retrieves evidence and generates cited answers to new questions.

To try every feature locally, run `python3 -m http.server 8000 --directory docs` from the extracted package root and open `http://localhost:8000/competition/`. If GitHub shows the HTML source, use the published project link on the entry form. [Campus Q&A](./index.html#qa) · [Knowledge graph](./index.html#graph) · [Demo video](./campus-demo.mp4) · [AI collaboration log](./AI_COLLABORATION.md)

| Ask | Check the evidence |
| --- | --- |
| **30-second walkthrough.** Two undergraduates want to reserve a group study room. Which account should they use, how many people do they need, and how far ahead can they book? | The booking page specifies a personal campus account. The rules require at least two people and allow booking up to seven days ahead. The same section lists different session lengths for undergraduates and postgraduates. [Group study rooms](https://library.cuhk.edu.cn/zh-hans/study-room-reservation) · [Study room rules](https://library.cuhk.edu.cn/zh-hans/study-room-regulations) |
| **Second case.** A student society is hosting a talk for 60 people. Which library training room fits, how can students reserve it, and what should they do afterwards? | Room 209 seats 60, while Room 309 seats 40. A student group can ask its supervising staff member to book or submit the form at least three days in advance. The group must return furniture and equipment to their original positions. [Training rooms](https://library.cuhk.edu.cn/zh-hans/training-room) · [Training room rules](https://library.cuhk.edu.cn/zh-hans/training-room-regulations) |

### How answers are produced

The system keeps each indexed page’s title, URL and text. BGE-M3 retrieves passages by meaning. LightRAG can also retrieve related entities and relationships. The index takes the academic year from a calendar title so that “second term” in two different years gets two distinct entries. It also keeps application fees attached to their respective degree programmes.

The language model writes from the retrieved passages. Its instructions call for preserving scope, exceptions and academic years, and for identifying gaps when evidence is missing. The service maps citations back to source URLs so readers can check the full wording. The index is updated in batches. For an actual booking or application, consult the department’s current rules.

### Validation

| Scope | Result | Interpretation |
| --- | --- | --- |
| Main index build completed on 2 December 2026 | 29,261 processed web documents across 46 distinct hostnames, yielding 63,727 text chunks | These are counts for the main build. The browser edition uses a smaller collection. |
| 30 retrieval questions on a 36-page pilot | Hybrid retrieval ranked an expected source first for 29 questions and within the first three results for all 30 | The metric checks source URLs. Answer correctness requires a separate comparison with the cited text. [Per-question rankings and main index counts](./evaluation.json) |
| Project rule tests | 12 passed | Tests cover source handling, academic years, programme scope and institutional aliases. The command below reruns them. |

<a id="reproduce"></a>

## 本地复现 / Reproduce locally

从上传包或完整源码仓库的根目录运行。第一条命令可独立检查项目规则。若要重新生成回答，使用 Python 3.11+，准备一个兼容 OpenAI 接口的语言模型服务和 BGE-M3 向量服务，再执行第二段 Bash 命令。示例服务参数沿用项目指南，可替换为实际地址和模型名。[模型服务配置](../../campus_rag/README.md)

Run these commands from the root of the submission package or source checkout. The first command checks the project rules on its own. To generate a fresh answer, use Python 3.11+ and start an OpenAI-compatible language model service and a BGE-M3 embedding service. The Bash example uses the sample service settings from the project guide. Substitute your actual endpoints and model name as needed. [Model service setup](../../campus_rag/README.md)

```bash
python -m unittest campus_rag.test_pipeline
```

样本是 2026 年 11 月 24 日采集的四条图书馆网页原文节选，保留了校园账户、学习室预约规则、培训室容量和团体预约流程。下列命令用它们建一个独立索引。查询结果中的 `cited_references` 列出生成答案引用的原始网址。[查看四条演示节选](../../examples/library.jsonl)

The sample contains excerpts from four library pages captured on 24 November 2026, covering campus accounts, study room rules, training room capacity and group bookings. The commands below use them to build a separate index. The query result’s `cited_references` field lists the source URLs cited in the generated answer. [View the four sample excerpts](../../examples/library.jsonl)

```bash
python -m pip install -r campus_rag/requirements.txt
case_dir=$(mktemp -d)

model_args=(
  --workspace "$case_dir/index-workspace"
  --extract-url http://127.0.0.1:34817/v1 --extract-model Qwen3.8-27B
  --embedding-url http://127.0.0.1:43053/v1 --qwen-no-thinking
)
python -m campus_rag build "${model_args[@]}" --input examples/library.jsonl
python -m campus_rag query "${model_args[@]}" --mode mix --answer \
  '大学图书馆的小组学习室需用什么账户预约，至少几人，能提前几天？'
```
