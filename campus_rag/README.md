# Campus RAG 独立入库与查询

入库和查询使用 Python 3.11 或更高版本，依赖见 `campus_rag/requirements.txt`。命令从独立工作区加载 LightRAG，并显式接收模型服务地址。

## 本地模型服务

使用 OpenAI-compatible 的 LLM 服务和 BGE-M3 dense 嵌入服务。下面是单卡、四路并发的试点参数。BGE-M3 服务环境需要 PyTorch、Transformers、FastAPI 和 Uvicorn。

```bash
llama-server --model models/Qwen3.8-27B-Q8_0.gguf --alias Qwen3.8-27B \
  --host 127.0.0.1 --port 34817 --n-gpu-layers 999 --ctx-size 32768 \
  --parallel 4 --jinja --reasoning off

python -m campus_rag.bge --model-dir models/bge-m3 --port 43053
```

## 入库和查询

在项目根目录运行。输入支持 JSONL、JSON 数组或按键组织的 JSON 对象，每条记录包含 `url`、`title` 和 `content`。多个输入文件重复传入 `--input`。同一 URL 的内容有变动时，使用爬虫记录的 `crawl_time` 选择较新版本。

```bash
python -m campus_rag build \
  --workspace .cache/campus-rag-example --input /path/to/documents.jsonl \
  --extract-url http://127.0.0.1:34817/v1 --extract-model Qwen3.8-27B \
  --embedding-url http://127.0.0.1:43053/v1 --qwen-no-thinking

python -m campus_rag query \
  --workspace .cache/campus-rag-example \
  --extract-url http://127.0.0.1:34817/v1 --extract-model Qwen3.8-27B \
  --embedding-url http://127.0.0.1:43053/v1 --qwen-no-thinking \
  --mode mix --answer '按暂定校历，2026–27 学年第二学期哪天开学？'
```

用 `--query-url` 和 `--query-model` 单独指定问答与关键词模型。`--mode naive` 使用纯向量检索。`--answer` 同时生成问答。需要鉴权时可设置 `CAMPUS_RAG_LLM_KEY` 和 `CAMPUS_RAG_EMBEDDING_KEY`。

工作区包含索引、`sources.json` 和 `last-build.json`。来源表把稳定的来源键映射到原网页链接、标题和正文哈希，查询返回带原网址的引用和文本片段。重复提交同一批输入会跳过已处理文档，并恢复未完成的任务。数据版本或索引配置改变时，使用新的工作区。

入库按网页主机名分组，用固定随机种子打乱站内页面，每轮从各站点取一页。续跑沿用同一顺序，并以工作区里已有的文档状态为准。

用 `--batch-commit --batch-size 32` 可以每批保存一次图谱和向量索引。批次提交前会保留上一个完整检查点，重启入库时恢复尚未提交的批次。已提交的页面按原文档状态跳过。

## 实体规则

`entities.py` 在合并前同步归一实体名和关系端点，保留原来的出处。院校别名依据已核实的写法和站点上下文，校历节点带原文注明的学年，招生费用和申请事件带项目范围。带课程代码的写法依据官方课程表归一。通用名称 `CUHK` 需要额外的上下文才能归并。

修改影响节点命名的规则时，更新 `RESOLVER_VERSION`，并在新工作区构建。可运行以下检查。

```bash
python -m unittest campus_rag.test_pipeline
```
