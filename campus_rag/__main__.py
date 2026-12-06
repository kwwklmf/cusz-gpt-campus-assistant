"""Build or query an independent campus_rag workspace."""

import argparse
import asyncio
import json
from pathlib import Path
import sys

from .documents import prepare_documents
from .workspace import open_workspace


def parse_args():
    endpoints = argparse.ArgumentParser(add_help=False)
    endpoints.add_argument("--workspace", type=Path, required=True)
    endpoints.add_argument("--extract-url", required=True, help="OpenAI-compatible base URL")
    endpoints.add_argument("--extract-model", default="Qwen3.8-27B")
    endpoints.add_argument("--query-url", help="Defaults to --extract-url")
    endpoints.add_argument("--query-model", help="Defaults to --extract-model")
    endpoints.add_argument("--embedding-url", required=True, help="BGE-M3 API base URL")
    endpoints.add_argument("--concurrency", type=int, default=4)
    endpoints.add_argument("--llm-timeout", type=int, default=240, help="LLM timeout in seconds")
    endpoints.add_argument("--qwen-no-thinking", action="store_true")

    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    build = commands.add_parser("build", parents=[endpoints])
    build.add_argument("--input", action="append", type=Path, required=True, help="JSON/JSONL input")
    build.add_argument("--batch-size", type=int, default=32)
    build.add_argument("--batch-commit", action="store_true", help="Commit index files once per batch with rollback on restart")
    query = commands.add_parser("query", parents=[endpoints])
    query.add_argument("question")
    query.add_argument("--mode", choices=["naive", "mix"], default="mix")
    query.add_argument("--answer", action="store_true", help="Generate an answer with citations")
    args = parser.parse_args()
    if min(args.concurrency, args.llm_timeout, getattr(args, "batch_size", 1)) < 1:
        parser.error("Concurrency, LLM timeout and batch size must be positive")
    return args


async def run(args, manifest, documents):
    # Imported from inside the new workspace so LightRAG cannot load the legacy .env.
    from .pipeline import build, index, query

    if args.command == "build":
        return await build(args, documents, manifest)
    if not manifest or not manifest.get("ready"):
        raise ValueError("Finish building this workspace before querying")
    sources = manifest["sources"]
    async with index(args, sources) as (rag, _):
        return await query(
            rag, args.question, args.mode, sources, answer=args.answer,
            resolver_version=manifest["profile"]["resolver_version"],
        )


def main():
    args = parse_args()
    create = args.command == "build"
    try:
        documents = prepare_documents(args.input) if create else None
        with open_workspace(args.workspace.resolve(), create=create) as manifest:
            result = asyncio.run(run(args, manifest, documents))
        print(json.dumps(result, ensure_ascii=False, indent=2))
    except (ValueError, OSError, RuntimeError) as error:
        print(f"campus_rag: {error}", file=sys.stderr)
        raise SystemExit(1) from error


if __name__ == "__main__":
    main()
