"""Periodically publish a fresh campus query snapshot on an idle local port."""

import argparse
from datetime import datetime, timezone
import fcntl
import json
import logging
import os
from pathlib import Path
import shutil
import signal
import subprocess
import tempfile
import time
from urllib.request import ProxyHandler, build_opener

from .workspace import MANIFEST, write_json

ACTIVE = "active-backend.json"
SNAPSHOT = "query-snapshot.json"
DOC_STATUS = Path("index/kv_store_doc_status.json")
LOGGER = logging.getLogger(__name__)


def load_json(path):
    with path.open(encoding="utf-8") as stream:
        return json.load(stream)


def signature(paths):
    return [(s.st_dev, s.st_ino, s.st_size, s.st_mtime_ns) for s in (p.stat() for p in paths)]


def capture(source, snapshot):
    names = [Path(MANIFEST), *sorted(
        path.relative_to(source) for path in (source / "index").iterdir()
        if path.suffix in {".json", ".graphml"} and not path.name.startswith(".")
        and path.name != "kv_store_llm_response_cache.json"
    )]
    originals = [source / name for name in names]
    targets = [snapshot / name for name in names]
    (snapshot / "index").mkdir()
    # LightRAG 1.5.8 publishes these files by atomic replacement. Pin the
    # published inodes before loading so the writer can keep replacing them.
    for _ in range(10):
        before = signature(originals)
        for original, target in zip(originals, targets, strict=True):
            target.unlink(missing_ok=True)
            target.hardlink_to(original)
        if before == signature(targets) == signature(originals):
            break
        time.sleep(0.1)
    else:
        raise RuntimeError("Index files changed throughout the snapshot capture")

    status = load_json(snapshot / DOC_STATUS)
    manifest = load_json(snapshot / MANIFEST)
    metadata = {
        "documents": sum(row["status"] == "processed" for row in status.values()),
        "status_mtime_ns": (snapshot / DOC_STATUS).stat().st_mtime_ns,
        "captured_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "complete": bool(manifest.get("ready")),
    }
    sources = manifest["sources"]
    for filename in ("kv_store_text_chunks.json", "vdb_chunks.json"):
        path = snapshot / "index" / filename
        content = load_json(path)
        for chunk in content["data"] if filename == "vdb_chunks.json" else content.values():
            if source_record := sources.get(chunk.get("file_path")):
                chunk["file_path"] = source_record["url"]
        write_json(path, content)  # Replaces only the snapshot's link.
    write_json(snapshot / SNAPSHOT, metadata)
    return metadata


def wait_ready(worker, port, metadata):
    opener = build_opener(ProxyHandler({}))
    deadline = time.monotonic() + 180
    while worker.poll() is None and time.monotonic() < deadline:
        try:
            with opener.open(f"http://127.0.0.1:{port}/health", timeout=2) as response:
                if json.load(response).get("index_snapshot") == metadata:
                    return
        except (OSError, ValueError):
            pass
        time.sleep(1)
    raise RuntimeError(f"Query worker on port {port} did not load the captured index")


def worker_matches(record):
    try:
        args = Path(f"/proc/{record['pid']}/cmdline").read_bytes().decode().split("\0")
        return "campus_rag.web" in args and record["snapshot"] in args
    except FileNotFoundError:
        return False


def retire(record, root):
    if not record:
        return
    snapshot = Path(record["snapshot"])
    if snapshot.parent != root or not snapshot.name.startswith("snapshot-"):
        raise ValueError(f"Unexpected managed snapshot path: {snapshot}")
    if worker_matches(record):
        try:
            os.kill(record["pid"], signal.SIGTERM)
        except ProcessLookupError:
            pass
    for _ in range(270):
        if not worker_matches(record):
            shutil.rmtree(snapshot, ignore_errors=True)
            return
        time.sleep(1)
    LOGGER.warning("Worker on port %s is still draining", record["port"])


def refresh(args):
    pointer = args.root / ACTIVE
    previous = load_json(pointer) if pointer.exists() else None
    if previous and worker_matches(previous) and (
        (args.source / DOC_STATUS).stat().st_mtime_ns == previous["index"]["status_mtime_ns"]
        and bool(load_json(args.source / MANIFEST).get("ready")) == previous["index"]["complete"]
    ):
        return

    port = args.ports[1] if previous and previous["port"] == args.ports[0] else args.ports[0]
    snapshot = Path(tempfile.mkdtemp(prefix="snapshot-", dir=args.root))
    worker = None
    try:
        metadata = capture(args.source, snapshot)
        with (args.root / f"query-worker-{port}.log").open("wb") as output:
            worker = subprocess.Popen(
                ["bash", str(args.launcher), "--workspace", str(snapshot), "--port", str(port)],
                stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT,
                start_new_session=True,
            )
        wait_ready(worker, port, metadata)
        write_json(pointer, {
            "port": port, "pid": worker.pid, "snapshot": str(snapshot), "index": metadata,
        })
    except BaseException:
        if worker and worker.poll() is None:
            worker.terminate()
            worker.wait(timeout=30)
        shutil.rmtree(snapshot)
        raise

    LOGGER.info("Published %s documents on port %s", metadata["documents"], port)
    retire(previous, args.root)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True, help="Building campus workspace")
    parser.add_argument("--root", type=Path, required=True, help="Dedicated query runtime directory")
    parser.add_argument("--launcher", type=Path, required=True, help="Existing web launcher")
    parser.add_argument("--ports", type=int, nargs=2, required=True, help="Two local worker ports")
    parser.add_argument("--interval", type=int, default=600, help="Seconds between refreshes")
    args = parser.parse_args()
    if args.interval < 1 or len(set(args.ports)) != 2:
        parser.error("Use a positive interval and two distinct ports")
    args.root, args.source, args.launcher = (p.resolve() for p in (args.root, args.source, args.launcher))
    args.root.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    with (args.root / ".web-refresh.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        while True:
            try:
                refresh(args)
            except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
                LOGGER.exception("Query index refresh failed. The active worker is unchanged.")
            time.sleep(args.interval)


if __name__ == "__main__":
    main()
