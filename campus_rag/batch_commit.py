"""Commit LightRAG scheduling batches with a restart checkpoint."""

import logging
import os
from pathlib import Path
import shutil
from time import monotonic

from lightrag import LightRAG


LOG = logging.getLogger("lightrag")


def sync_directory(path: Path) -> None:
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


class BatchCheckpoint:
    """Pin the previous atomic JSON and GraphML files without copying them.

    The campus workspace lock must be held while using the checkpoint.
    """

    def __init__(self, index: Path):
        self.index = index
        self.active = index.parent / ".batch-checkpoint"
        self.staging = index.parent / ".batch-checkpoint-staging"
        self.retired = index.parent / ".batch-checkpoint-retired"
        self.restore_file = index / ".batch-checkpoint-restore"

    def index_files(self) -> dict[str, Path]:
        return {
            path.name: path for path in self.index.iterdir()
            if path.suffix in {".json", ".graphml"} and path.is_file()
        }

    def begin(self) -> None:
        if self.active.exists():
            raise RuntimeError("Recover the unfinished batch before starting another")
        self.staging.mkdir()
        for name, path in self.index_files().items():
            os.link(path, self.staging / name)
        sync_directory(self.staging)
        self.staging.replace(self.active)
        sync_directory(self.active.parent)

    def _retire(self) -> None:
        self.active.replace(self.retired)
        sync_directory(self.active.parent)
        shutil.rmtree(self.retired)

    def commit(self) -> None:
        for name, path in self.index_files().items():
            old = self.active / name
            if not old.exists() or not path.samefile(old):
                with path.open("rb") as handle:
                    os.fsync(handle.fileno())
        sync_directory(self.index)
        self._retire()

    def recover(self) -> bool:
        for directory in (self.staging, self.retired):
            if directory.exists():
                shutil.rmtree(directory)
        if not self.active.exists():
            return False

        self.restore_file.unlink(missing_ok=True)
        saved = {path.name: path for path in self.active.iterdir()}
        current = self.index_files()
        for name, path in saved.items():
            dest = self.index / name
            if name not in current or not dest.samefile(path):
                os.link(path, self.restore_file)
                self.restore_file.replace(dest)
        for name in current.keys() - saved.keys():
            current[name].unlink()
        sync_directory(self.index)
        self._retire()
        return True


class BatchCommitLightRAG(LightRAG):
    """Publish completion for a group after its derived indexes are durable."""

    _batch_completions = None

    async def _insert_done(self, *args, **kwargs):
        if self._batch_completions is None:
            await super()._insert_done(*args, **kwargs)

    async def _require_tracking_commit_landed(self):
        if self._batch_completions is None:
            await super()._require_tracking_commit_landed()

    async def _upsert_doc_status_transition(self, doc_id, status, *args, **kwargs):
        if self._batch_completions is not None and status == "processed":
            self._batch_completions[doc_id] = (status, args, kwargs)
            return
        await super()._upsert_doc_status_transition(doc_id, status, *args, **kwargs)

    async def _run_pipeline_batch(self, to_process_docs, **kwargs):
        count = len(to_process_docs)
        if count > self.pipeline_scheduling_page_size:
            raise RuntimeError(f"Scheduled {count} pages in one commit batch")

        checkpoint = BatchCheckpoint(Path(self.working_dir))
        started = monotonic()
        checkpoint.begin()
        self._batch_completions = {}
        try:
            await super()._run_pipeline_batch(to_process_docs, **kwargs)
            await self._raise_if_cancelled(kwargs["pipeline_status"], kwargs["pipeline_status_lock"])
            if self._batch_completions.keys() != to_process_docs.keys():
                raise RuntimeError("Batch did not finish all pages; restart to recover its checkpoint")

            flush_started = monotonic()
            await super()._insert_done()
            await super()._require_tracking_commit_landed()
            await self._raise_if_cancelled(kwargs["pipeline_status"], kwargs["pipeline_status_lock"])
            for doc_id, (status, args, status_kwargs) in self._batch_completions.items():
                await super()._upsert_doc_status_transition(doc_id, status, *args, **status_kwargs)

            rows = await self.doc_status.get_by_ids(list(to_process_docs))
            if any(not row or row["status"] != "processed" for row in rows):
                raise RuntimeError("Batch completion was not recorded; restart to recover its checkpoint")

            checkpoint.commit()
            LOG.info("Campus batch committed: %d pages in %.2fs (save and publish %.2fs)",
                     count, monotonic() - started, monotonic() - flush_started)
        finally:
            self._batch_completions = None
