"""Serve the LightRAG campus workspace alongside the live graph preview."""

import argparse
from contextlib import asynccontextmanager
from dataclasses import replace
import json
from pathlib import Path
import secrets

import httpx
import uvicorn
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .web_refresh import SNAPSHOT, load_json
from .workspace import open_workspace

TITLE = "CUSZ-GPT 校园问答"
DESCRIPTION = "根据已入库的香港中文大学（深圳）校园资料回答问题"
GRAPH_ROUTES = (
    "/webui/", "/webui/favicon.png", "/graph/label/list", "/graph/label/popular",
    "/graph/label/search", "/graph/entity/exists", "/graphs", "/preview/status",
)
QUERY_LIMITS = {
    "top_k": 24, "chunk_top_k": 12, "max_entity_tokens": 1600,
    "max_relation_tokens": 2200, "max_total_tokens": 9500,
}
ANSWER_STYLE = (
    "用自然的句子把结论和理由合在同一处，开头不单列一段重述情况。"
    "少用“位置、容量、配置”这种每条一句的标签，多问句可以用每个事项一个短段落来回答。"
    "可以这样组织（只是写法示意，不是资料）：“按你给的条件，先选合适的场地。"
    "学生需要按哪种方式预约，取决于……[1]。用完离开时，把……[2]。”\n"
    "具体做法在对应的段落已经写了，正文就在最后一条所问事项处结束，直接进入引用。"
    "正文禁止附加“总结”“总结建议”“温馨提示”“下一步”小节来重述答案。"
    "引用紧跟各段事实，末尾每个来源只列一次。"
)


def answer_template(mode):
    from lightrag.prompt import PROMPTS

    key = "naive_rag_response" if mode == "naive" else "rag_response"
    return PROMPTS[key].rstrip() + "\n\n---Answer style---\n\n" + ANSWER_STYLE


class CampusQuery:
    def __init__(self, sources, answer_instructions, resolver_version):
        self.sources = sources
        self.answer_instructions = answer_instructions
        self.resolver_version = resolver_version
        self.rag = None

    def parameters(self, question, param):
        from .pipeline import prepare_query

        limits = {
            name: min(getattr(param, name) or limit, limit)
            for name, limit in QUERY_LIMITS.items()
        }
        param = replace(
            param, **limits, mode="mix" if param.mode == "bypass" else param.mode,
            enable_rerank=False, disable_user_prompt_prefix=False,
            user_prompt="\n".join(filter(None, (self.answer_instructions, param.user_prompt))),
        )
        return prepare_query(question, param, self.resolver_version)

    def link_sources(self, result):
        data = result.get("data", {})
        for group in ("references", "chunks"):
            for row in data.get(group, []):
                if source := self.sources.get(row.get("file_path")):
                    row["file_path"] = source["url"]
        return result

    async def aquery_llm(self, question, param, **kwargs):
        question, param = self.parameters(question, param)
        result = await self.rag.aquery_llm(
            question, param=param, system_prompt=answer_template(param.mode), **kwargs,
        )
        return self.link_sources(result)

    async def aquery_data(self, question, param):
        question, param = self.parameters(question, param)
        result = await self.rag.aquery_data(question, param=param)
        return self.link_sources(result)


def create_app(args, manifest):
    from lightrag._version import __api_version__, __version__
    from lightrag.api.config import initialize_config

    initialize_config(argparse.Namespace(
        auth_accounts="", token_secret=secrets.token_hex(32), jwt_algorithm="HS256",
        token_expire_hours=24, guest_token_expire_hours=24, token_auto_renew=False,
        whitelist_paths="/health,/auth-status",
    ))
    from lightrag.api.auth import auth_handler
    from lightrag.api.routers.query_routes import create_query_routes
    from lightrag.api.routers.ui_customization_routes import create_ui_customization_routes
    from lightrag.api.utils_api import get_combined_auth_dependency

    from .pipeline import WEB_ANSWER_INSTRUCTIONS, index

    sources = manifest["sources"]
    snapshot = load_json(Path(SNAPSHOT)) if Path(SNAPSHOT).exists() else None
    query = CampusQuery(sources, WEB_ANSWER_INSTRUCTIONS, manifest["profile"]["resolver_version"])

    @asynccontextmanager
    async def lifespan(app):
        async with index(args, sources, enable_llm_cache=False, query_max_tokens=1400) as (rag, _), httpx.AsyncClient(
            base_url=args.graph_url, timeout=30, trust_env=False,
        ) as graph:
            query.rag = rag
            app.state.graph = graph
            yield

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", *args.allowed_host])
    app.include_router(create_query_routes(query, top_k=QUERY_LIMITS["top_k"]))
    app.include_router(create_ui_customization_routes(None, TITLE, DESCRIPTION))
    for prefix in ("workspace", "webui"):
        app.mount(f"/{prefix}/assets", StaticFiles(directory=args.assets / "assets"))

    @app.get("/")
    @app.get("/workspace")
    def workspace_redirect():
        return RedirectResponse("/workspace/")

    @app.get("/workspace/")
    def workspace():
        config = json.dumps({"apiPrefix": "", "webuiPrefix": "/webui/", "webuiTitle": TITLE})
        script = (
            f"<script>window.__LIGHTRAG_CONFIG__={config};"
            "document.title=window.__LIGHTRAG_CONFIG__.webuiTitle;</script>"
        )
        html = (args.assets / "workspace.html").read_text(encoding="utf-8")
        return HTMLResponse(
            html.replace("<!-- __LIGHTRAG_RUNTIME_CONFIG__ -->", script),
            headers={"Cache-Control": "no-store"},
        )

    @app.get("/workspace/favicon.png")
    def workspace_favicon():
        return FileResponse(args.assets / "favicon.png")

    @app.get("/webui")
    def graph_redirect():
        return RedirectResponse("/webui/")

    async def graph_response(request: Request):
        try:
            return await request.app.state.graph.get(request.url.path, params=request.query_params)
        except httpx.RequestError as error:
            raise HTTPException(502, "图谱预览暂时不可用") from error

    async def graph_page(request: Request):
        upstream = await graph_response(request)
        headers = {name: upstream.headers[name] for name in ("content-type", "cache-control")
                   if name in upstream.headers}
        return Response(upstream.content, status_code=upstream.status_code, headers=headers)

    for path in GRAPH_ROUTES:
        app.add_api_route(path, graph_page, methods=["GET"])

    @app.get("/auth-status")
    async def auth_status():
        return {
            "auth_configured": False, "api_key_configured": False, "auth_mode": "disabled",
            "access_token": auth_handler.create_token(
                "guest", role="guest", metadata={"auth_mode": "disabled"},
            ),
            "token_type": "bearer", "webui_title": TITLE, "webui_description": DESCRIPTION,
            "core_version": __version__, "api_version": __api_version__, "ai_content_notice_enabled": False,
        }

    @app.get("/auth/verify", dependencies=[Depends(get_combined_auth_dependency())])
    async def auth_verify():
        return {"status": "ok"}

    @app.get("/health")
    async def health():
        return {
            "status": "healthy", "workspace_available": True, "webui_available": True,
            "webui_title": TITLE, "auth_mode": "disabled", "core_version": __version__,
            "api_version": __api_version__, "index_snapshot": snapshot, "configuration": {
                "llm_model": args.extract_model, "max_graph_nodes": 300,
            },
        }

    return app


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workspace", type=Path, required=True, help="Dedicated query snapshot")
    parser.add_argument("--assets", type=Path, required=True, help="Bundled LightRAG Web UI")
    parser.add_argument("--llm-url", dest="extract_url", required=True)
    parser.add_argument("--model", dest="extract_model", required=True)
    parser.add_argument("--embedding-url", required=True)
    parser.add_argument("--graph-url", default="http://127.0.0.1:9798")
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--port", type=int, required=True)
    parser.add_argument("--allowed-host", action="append", default=[])
    args = parser.parse_args()
    args.assets = args.assets.resolve()
    args.query_url = args.query_model = None
    args.concurrency = 1
    args.llm_timeout = 240
    with open_workspace(args.workspace.resolve(), create=False) as manifest:
        if not Path("index/vdb_chunks.json").is_file():
            parser.error("Expected a campus_rag query snapshot with a saved index")
        args.qwen_no_thinking = manifest["profile"]["qwen_no_thinking"]
        uvicorn.run(create_app(args, manifest), host=args.bind, port=args.port, access_log=False)


if __name__ == "__main__":
    main()
