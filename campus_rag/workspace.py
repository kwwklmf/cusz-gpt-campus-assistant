"""Keep each index and its source manifest in one owned directory."""

from contextlib import contextmanager
import fcntl
import json
import os
from pathlib import Path
import tempfile

SCHEMA = "campus-rag/1"
MANIFEST = "sources.json"
LOCK = ".campus-rag.lock"


def write_json(path: Path, data: dict | list) -> None:
    with tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8", dir=path.parent, delete=False
    ) as handle:
        pending = Path(handle.name)
        try:
            json.dump(data, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
            pending.replace(path)
        finally:
            pending.unlink(missing_ok=True)


@contextmanager
def open_workspace(root: Path, *, create: bool):
    if not root.exists() and not create:
        raise ValueError(f"No campus_rag workspace at {root}")
    for parent in (root, *root.parents):
        if (parent / "graph_chunk_entity_relation.graphml").exists():
            raise ValueError(f"Choose a workspace outside the existing graph at {parent}")
    root.mkdir(parents=True, exist_ok=True)
    manifest_path = root / MANIFEST
    if not manifest_path.exists() and (
        not create or any(entry.name != LOCK for entry in root.iterdir())
    ):
        raise ValueError(f"Choose an empty directory or a campus_rag workspace: {root}")
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if manifest.get("schema") != SCHEMA:
            raise ValueError(f"Unrecognized workspace manifest at {manifest_path}")
    with (root / LOCK).open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise RuntimeError(f"Workspace is busy: {root}") from error
        manifest = (
            json.loads(manifest_path.read_text(encoding="utf-8"))
            if manifest_path.exists() else None
        )
        if manifest is not None and manifest.get("schema") != SCHEMA:
            raise ValueError(f"Unrecognized workspace manifest at {manifest_path}")
        previous = Path.cwd()
        os.chdir(root)
        try:
            yield manifest
        finally:
            os.chdir(previous)
