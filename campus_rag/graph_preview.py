"""Read the live graph snapshot through the bundled LightRAG Web UI."""

import argparse
import base64
from collections import deque
import hashlib
import hmac
import json
from pathlib import Path
import secrets
import socket
from threading import Lock
from time import monotonic, sleep, time

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
import networkx as nx
from starlette.middleware.trustedhost import TrustedHostMiddleware
import uvicorn

if __package__:
    from .entities import SRIBD_ALIASES, SRIBD_NAME, name_key
else:
    from entities import SRIBD_ALIASES, SRIBD_NAME, name_key

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--job", required=True, type=Path)
parser.add_argument("--assets", required=True, type=Path)
parser.add_argument("--port", required=True, type=int)
parser.add_argument("--bind", default="127.0.0.1")
parser.add_argument("--allowed-host", action="append", default=[])
parser.add_argument("--max-nodes", type=int, default=2000, help="Maximum nodes per graph response")
parser.add_argument("--handoff-ready", type=Path, help="Preload and wait for the serving port")
args = parser.parse_args()
if args.max_nodes < 1:
    parser.error("--max-nodes must be positive")
path = args.job / "workspace/index/graph_chunk_entity_relation.graphml"
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", *args.allowed_host]
)
app.mount("/webui/assets", StaticFiles(directory=args.assets / "assets"), name="assets")
key = secrets.token_bytes(32)
lock = Lock()
graph = None
loaded_mtime = 0
last_check = float("-inf")
max_preview_nodes = args.max_nodes
graph_controls = Path(__file__).resolve().with_name("graph_controls.js").read_text(encoding="utf-8")


def snapshot():
    global graph, loaded_mtime, last_check
    with lock:
        now = monotonic()
        if graph is not None and now - last_check < 10:
            return graph
        try:
            with path.open("rb") as data:
                from os import fstat
                mtime = fstat(data.fileno()).st_mtime_ns
                if graph is None or mtime != loaded_mtime:
                    loaded = nx.read_graphml(data)
                    if SRIBD_NAME in loaded:
                        # The old acronym node mixed unsupported claims and links into one entity.
                        loaded.remove_nodes_from([name for name in loaded if name_key(name) == "sribd"])
                    graph = loaded
                    loaded_mtime = mtime
        except FileNotFoundError:
            raise HTTPException(503, "Graph snapshot is not ready")
        last_check = monotonic()
        return graph


def resolve_label(g, label):
    if SRIBD_NAME in g and name_key(label) in SRIBD_ALIASES:
        return SRIBD_NAME
    return label


def guest_token():
    def encode(value):
        return base64.urlsafe_b64encode(value).rstrip(b"=")
    header = encode(b'{"alg":"HS256","typ":"JWT"}')
    claims = encode(json.dumps({"sub":"guest","username":"guest","role":"guest",
                                "exp":int(time())+86400,"auth_mode":"disabled"}).encode())
    signed = b".".join((header,claims))
    return b".".join((signed,encode(hmac.new(key,signed,hashlib.sha256).digest()))).decode()


@app.get("/")
@app.get("/webui")
def open_ui():
    return RedirectResponse("/webui/")


@app.get("/webui/")
def ui():
    content = (args.assets/"index.html").read_text()
    runtime = {
        "apiPrefix": "", "webuiPrefix": "/webui/",
        "webuiTitle": "校园知识图谱 · 入库预览",
    }
    script = f"""<script>
window.__LIGHTRAG_CONFIG__ = {json.dumps(runtime,ensure_ascii=False)};
document.title = window.__LIGHTRAG_CONFIG__.webuiTitle;
try {{
  if (!localStorage.getItem("settings-storage")) {{
    localStorage.setItem("settings-storage", JSON.stringify({{version:22,state:{{
      currentTab:"knowledge-graph",language:"zh",languageUserSelected:true,
      queryLabel:"*",graphMaxNodes:120
    }}}}));
  }}
}} catch (_error) {{}}
</script>"""
    script += f"\n<script>{graph_controls}</script>"
    return HTMLResponse(content.replace("<!-- __LIGHTRAG_RUNTIME_CONFIG__ -->",script),
                        headers={"Cache-Control":"no-store"})


@app.get("/webui/favicon.png")
def favicon():
    return FileResponse(args.assets/"favicon.png")


@app.get("/auth-status")
def auth_status():
    return {"auth_configured":False,"api_key_configured":False,"access_token":guest_token(),
            "token_type":"bearer","auth_mode":"disabled","core_version":"1.5.8",
            "api_version":"preview","webui_title":"校园知识图谱 · 入库预览",
            "webui_description":"只读图谱 · 刷新图谱即可读取最近保存的数据",
            "ai_content_notice_enabled":False}


@app.get("/auth/verify")
def auth_verify():
    return {"status":"ok"}


@app.get("/health")
def health():
    return {"status":"healthy","core_version":"1.5.8","api_version":"preview",
            "auth_mode":"disabled","webui_available":True,"workspace_available":False,
            "webui_title":"校园知识图谱 · 入库预览","configuration":{"max_graph_nodes":max_preview_nodes}}


@app.get("/graph/label/list")
@app.get("/graph/label/popular")
def popular(limit: int = Query(150, ge=1, le=10000)):
    g = snapshot()
    return sorted(g,key=lambda name:(-g.degree(name),name))[:min(limit,500)]


@app.get("/graph/label/search")
def search(q: str, limit: int = Query(50, ge=1, le=1000)):
    g = snapshot()
    needle = q.casefold().strip()
    labels = [name for name in g if needle in name.casefold()]
    preferred = resolve_label(g, q)
    if preferred != q and preferred not in labels:
        labels.append(preferred)
    labels.sort(key=lambda name:(name != preferred, name.casefold()!=needle,-g.degree(name),name))
    return labels[:limit]


@app.get("/graph/entity/exists")
def exists(name: str):
    g = snapshot()
    return {"exists": resolve_label(g, name) in g}


@app.get("/graphs")
def subgraph(label: str = "*", max_depth: int = Query(3,ge=1),
             max_nodes: int = Query(150,ge=1),
             neighbor_threshold: int | None = Query(None, ge=0)):
    g = snapshot()
    label = resolve_label(g, label)
    limit = min(max_nodes,max_preview_nodes)
    if label == "*":
        selected = sorted(g,key=lambda name:(-g.degree(name),name))[:limit]
        truncated = len(g)>len(selected)
    elif label not in g:
        selected, truncated = [], False
    else:
        seen = {label}
        selected = []
        waiting = deque([(label,0)])
        depth_limit = min(max_depth, 8)
        while waiting and len(selected)<limit:
            name, depth = waiting.popleft()
            selected.append(name)
            if depth >= depth_limit:
                continue
            neighbors = g[name]
            if neighbor_threshold is not None and depth > 0:
                neighbor_count = len(neighbors) - (name in neighbors)
                if neighbor_count > neighbor_threshold:
                    continue
            ordered = sorted(neighbors, key=lambda item: (-g.degree(item), item))
            waiting.extend((item, depth + 1) for item in ordered if item not in seen)
            seen.update(ordered)
        truncated = bool(waiting)
    induced = g.subgraph(selected)
    return {
        "nodes":[{"id":name,"labels":[name],"properties":g.nodes[name]} for name in selected],
        "edges":[{"id":str(i),"source":left,"target":right,"type":"RELATED",
                  "properties":data} for i,(left,right,data) in enumerate(induced.edges(data=True))],
        "is_truncated":truncated,
    }


@app.get("/preview/status")
def info():
    g = snapshot()
    return {"nodes":len(g),"edges":g.number_of_edges(),"last_graph_write_ns":loaded_mtime,
            "job_status":(args.job/"run/status").read_text().strip(),"read_only":True}


def serve():
    if args.handoff_ready is None:
        uvicorn.run(app, host=args.bind, port=args.port, access_log=False)
        return

    snapshot()
    with socket.socket() as listener:
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        args.handoff_ready.touch()
        deadline = monotonic() + 60
        while True:
            try:
                listener.bind((args.bind, args.port))
                break
            except OSError as error:
                import errno
                if error.errno != errno.EADDRINUSE or monotonic() >= deadline:
                    raise
                sleep(0.025)
        listener.listen(2048)
        config = uvicorn.Config(app, host=args.bind, port=args.port, access_log=False)
        uvicorn.Server(config).run(sockets=[listener])


if __name__ == "__main__":
    serve()
