"""Build and query a campus index with LightRAG 1.5.8."""

from collections import Counter
from contextlib import asynccontextmanager
from dataclasses import replace
from functools import partial
from importlib.metadata import version
import os
from pathlib import Path
import re

import numpy as np
from openai import AsyncOpenAI

from lightrag import LightRAG, QueryParam
from lightrag.llm.openai import openai_complete_if_cache
from lightrag.llm_roles import RoleLLMConfig
from lightrag.utils import EmbeddingFunc

from .batch_commit import BatchCheckpoint, BatchCommitLightRAG, LOG
from .bge import MODEL as EMBED_MODEL, TOKEN_LIMIT
from .documents import Document, interleave_sites
from .entities import EntityResolver, SRIBD_ENGLISH, SRIBD_NAME, sribd_question
from .workspace import MANIFEST, SCHEMA, write_json

LIGHTRAG_VERSION = "1.5.8"
CHUNK_SIZE = 750
CHUNK_OVERLAP = 80
CHUNKER = "R"
RESOLVER_VERSION = 4
LEGACY_RESOLVER_VERSION = 3
SOURCE_INSTRUCTIONS = (
    "根据 Retrieved Chunks 中的网页原文直接回答问题，每条事实带出处编号。"
    "保留必需、可选、任选其一和适用范围，网页原文优先于知识图谱描述。"
)
ANSWER_INSTRUCTIONS = SOURCE_INSTRUCTIONS + (
    "回答控制在一至三句。遇到能否/是否类问题，只答能否和对应的条款，不列其他材料或分数要求。"
)
WEB_ANSWER_INSTRUCTIONS = (
    "你是熟悉港中大（深圳）校园资料的问答助手。像熟悉校园的人在给同学解释，语气自然、友善、实在。"
    "用提问者给出的身份、时间、人数或顾虑来判断什么信息最有用。可以自然地用‘你’，"
    "不冒充在校生，不替校方承诺。"
    "\n\n第一句话就给和对方处境有关的答复。让友好体现在切实帮忙，"
    "省掉‘欢迎加入’‘很棒的主意’‘以下是具体解答’之类的开场。"
    "把推荐和理由放在一起，只有条件或资料支持时才排序、推荐，直接排除不适用的选项。"
    "办事题把会影响行动的条件、步骤、时间和入口讲清楚。有多个小问就都覆盖。"
    "只有确实能帮对方行动且有资料支持时，才补一个具体的下一步。"
    "\n\n篇幅由问题决定。简单问题给答案和必要背景，复杂问题讲到对方能理解或照着做。"
    "按用户指定的篇幅和格式回答。能用连贯段落说清楚，就不用层层标题。"
    "按事项分段，有平行选项才列点。每个事实说一次，尤其是人数、资格、时间和结论。"
    "省掉复述问题、重复结论的总结、‘祝你顺利’和‘随时再问’之类的固定收尾。"
    "\n\n以检索到的官方网页原文为准，图谱关系用来理解线索。引用贴在相关句段后，"
    "同一来源支持的一组相邻事实可共用一个引用编号。保留原文的限制、例外和义务程度。"
    "涉及处罚或后果时沿用原文的说法。有来源分歧时说明各自时间和适用范围。"
    "资料缺一部分时，先告诉对方已经能确认什么，再说明还缺哪项。"
)
QUERY_PROMPT_PREFIX = (
    "请用提问者的语言回答，按原文区分学年、招生轮次和学位项目。"
    "只回答所问，保留原文的适用条件及互为选项的要求，避免把任选其一说成必交。"
    "在原文依据不足时明确说明，保留支持答案的引用编号。\n\n"
)
SRIBD_ANSWER_INSTRUCTIONS = (
    f"在本校知识库中，SRIBD 指{SRIBD_NAME}（{SRIBD_ENGLISH}）。"
    "用正文核对研究院的英文全称、机构性质和任职信息。优先引用研究院概述和管理团队页中直接支持答案的段落。"
    "仅询问缩写、机构名称或院长时，用一至三句回答。任职问题按原文区分院长、执行院长和副院长。"
)


def build_profile(args, resolver_version: int = RESOLVER_VERSION) -> dict:
    return {
        "lightrag": LIGHTRAG_VERSION, "extract_model": args.extract_model,
        "embedding_model": EMBED_MODEL, "embedding_dimensions": 1024,
        "chunker": CHUNKER, "chunk_size": CHUNK_SIZE, "chunk_overlap": CHUNK_OVERLAP,
        "resolver_version": resolver_version, "qwen_no_thinking": args.qwen_no_thinking,
    }


def role(model: str, endpoint: str, args, *, max_tokens: int) -> RoleLLMConfig:
    kwargs = {"temperature": 0, "max_tokens": max_tokens}
    if args.qwen_no_thinking:
        kwargs["extra_body"] = {"chat_template_kwargs": {"enable_thinking": False}}
    return RoleLLMConfig(
        func=partial(
            openai_complete_if_cache, model, base_url=endpoint,
            api_key=os.environ.get("CAMPUS_RAG_LLM_KEY", "local"),
        ),
        kwargs=kwargs, max_async=args.concurrency, timeout=getattr(args, "llm_timeout", 240),
        metadata={"binding": "openai", "model": model, "host": endpoint},
    )


@asynccontextmanager
async def index(args, sources: dict, *, enable_llm_cache: bool = True, query_max_tokens: int = 768,
                commit_batch_size: int | None = None, resolver_version: int = RESOLVER_VERSION):
    installed = version("lightrag-hku")
    if installed != LIGHTRAG_VERSION:
        raise RuntimeError(f"Use lightrag-hku=={LIGHTRAG_VERSION}; found {installed}")

    resolver = EntityResolver(sources, resolve_sribd=resolver_version > LEGACY_RESOLVER_VERSION)
    extract = role(args.extract_model, args.extract_url, args, max_tokens=4096)
    query_endpoint = args.query_url or args.extract_url
    query_model = args.query_model or args.extract_model

    async with AsyncOpenAI(
        base_url=args.embedding_url,
        api_key=os.environ.get("CAMPUS_RAG_EMBEDDING_KEY", "local"),
        timeout=90,
    ) as client:
        async def embed(texts):
            response = await client.embeddings.create(
                model=EMBED_MODEL, input=texts, encoding_format="float"
            )
            rows = sorted(response.data, key=lambda item: item.index)
            if response.model != EMBED_MODEL or [r.index for r in rows] != list(range(len(texts))):
                raise RuntimeError("Unexpected embedding model or response indices")
            return np.asarray([r.embedding for r in rows], dtype=np.float32)

        rag_class = BatchCommitLightRAG if commit_batch_size is not None else LightRAG
        batch_options = {"pipeline_scheduling_page_size": commit_batch_size} if commit_batch_size is not None else {}
        rag = rag_class(
            working_dir=str(Path("index").resolve()),
            kv_storage="JsonKVStorage", doc_status_storage="JsonDocStatusStorage",
            graph_storage="NetworkXStorage", vector_storage="NanoVectorDBStorage",
            config_storage="JsonKVStorage",
            embedding_func=EmbeddingFunc(
                embedding_dim=1024, max_token_size=TOKEN_LIMIT, model_name=EMBED_MODEL, func=embed,
            ),
            llm_model_func=extract.func, llm_model_name=args.extract_model,
            enable_llm_cache=enable_llm_cache,
            role_llm_configs={
                "extract": extract,
                "keyword": role(query_model, query_endpoint, args, max_tokens=256),
                "query": role(query_model, query_endpoint, args, max_tokens=query_max_tokens),
            },
            max_parallel_insert=args.concurrency, llm_model_max_async=args.concurrency,
            embedding_batch_num=16, embedding_func_max_async=2,
            cosine_better_than_threshold=0.2,
            addon_params={"language": "Chinese", "chunker": {
                "recursive_character": {
                    "chunk_token_size": CHUNK_SIZE, "chunk_overlap_token_size": CHUNK_OVERLAP,
                },
            }},
            entity_extraction_use_json=False, entity_extract_max_gleaning=0,
            kg_extraction_validator=resolver,
            user_prompt_prefix=QUERY_PROMPT_PREFIX,
            **batch_options,
        )
        try:
            await rag.initialize_storages()
            yield rag, resolver
        finally:
            await rag.finalize_storages()


async def build(args, documents: list[Document], previous: dict | None) -> dict:
    sources = {doc.source_key: doc.metadata() for doc in documents}
    resolver_version = RESOLVER_VERSION
    if previous and previous.get("profile", {}).get("resolver_version") == LEGACY_RESOLVER_VERSION:
        # A resumed build must keep the normalization used for its saved documents.
        resolver_version = LEGACY_RESOLVER_VERSION
    manifest = {"schema": SCHEMA, "profile": build_profile(args, resolver_version), "sources": sources}
    if previous and any(previous.get(k) != value for k, value in manifest.items()):
        raise ValueError("The corpus or build profile changed; build in a new workspace")
    if not previous:
        write_json(Path(MANIFEST), {**manifest, "ready": False})

    if BatchCheckpoint(Path("index").resolve()).recover():
        LOG.info("Restored the last complete campus batch checkpoint")

    documents = interleave_sites(documents)
    ids = [doc.doc_id for doc in documents]
    commit_batch_size = args.batch_size if getattr(args, "batch_commit", False) else None
    async with index(
        args, sources, commit_batch_size=commit_batch_size, resolver_version=resolver_version,
    ) as (rag, resolver):
        before = await rag.doc_status.get_by_ids(ids)
        new = [doc for doc, status in zip(documents, before, strict=True) if status is None]
        unfinished = any(status and status["status"] != "processed" for status in before)
        if unfinished and (commit_batch_size is not None or not new):
            await rag.apipeline_process_enqueue_documents()
        tracks = []
        for start in range(0, len(new), args.batch_size):
            batch = new[start:start + args.batch_size]
            track = await rag.apipeline_enqueue_documents(
                [doc.text for doc in batch],
                ids=[doc.doc_id for doc in batch],
                file_paths=[doc.source_key for doc in batch],
                process_options=CHUNKER,
            )
            tracks.append(track)
            await rag.apipeline_process_enqueue_documents()

        after = await rag.doc_status.get_by_ids(ids)
        report = {
            "documents": len(documents),
            "already_processed": sum(bool(s and s["status"] == "processed") for s in before),
            "submitted": len(new), "track_ids": tracks,
            "status": dict(Counter(s["status"] if s else "missing" for s in after)),
            "chunks": sum(s.get("chunks_count", 0) or 0 for s in after if s),
            "failures": [
                {"url": doc.url, "status": s.get("status"), "error": s.get("error_msg")}
                if s else {"url": doc.url, "status": "missing"}
                for doc, s in zip(documents, after, strict=True) if not s or s["status"] != "processed"
            ],
            "resolver_changes": [
                {"url": sources[key]["url"] if key in sources else None,
                 "rule": rule, "before": orig, "after": canon}
                for key, rule, orig, canon in sorted(resolver.changes)
            ],
        }
        write_json(Path("last-build.json"), report)
    if report["failures"]:
        raise RuntimeError(f"{len(report['failures'])} documents did not finish; see last-build.json")
    write_json(Path(MANIFEST), {**manifest, "ready": True})
    return report


def add_sources(result: dict, sources: dict) -> dict:
    data = result.get("data", {})
    for group in ("chunks", "references"):
        for row in data.get(group, []):
            source = sources.get(row.get("file_path"))
            if source is None:
                raise RuntimeError(f"No source manifest entry for {row.get('file_path')!r}")
            row.update({key: source[key] for key in ("url", "title", "source_urls")})
    if answer := result.get("llm_response", {}).get("content"):
        references = data.get("references", [])
        mentioned = set(re.findall(r"\[(\d+)\]", answer))
        result["cited_references"] = [r for r in references if str(r["reference_id"]) in mentioned]
    return result


def prepare_query(question: str, param: QueryParam, resolver_version: int) -> tuple[str, QueryParam]:
    expanded = sribd_question(question)
    if expanded is None:
        return question, param
    # Older indexes have a separate SRIBD node whose generated summary contains false expansions.
    mode = "naive" if resolver_version <= LEGACY_RESOLVER_VERSION else param.mode
    prompt = "\n".join(filter(None, (param.user_prompt, SRIBD_ANSWER_INSTRUCTIONS)))
    return expanded, replace(param, mode=mode, user_prompt=prompt)


async def query(rag, question: str, mode: str, sources: dict, *, answer: bool = False,
                resolver_version: int = RESOLVER_VERSION) -> dict:
    param = QueryParam(
        mode=mode, stream=False, include_references=True, enable_rerank=False,
        response_type="一至三句简短直接的回答" if answer else "Multiple Paragraphs",
        user_prompt=ANSWER_INSTRUCTIONS if answer else None,
        top_k=12, chunk_top_k=5, max_entity_tokens=1000,
        max_relation_tokens=1300, max_total_tokens=5200,
    )
    request = rag.aquery_llm if answer else rag.aquery_data
    question, param = prepare_query(question, param, resolver_version)
    return add_sources(await request(question, param=param), sources)
