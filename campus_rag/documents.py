"""Prepare source-traceable documents without rewriting the evidence."""

from collections import deque
from dataclasses import dataclass
from hashlib import sha256
import json
from pathlib import Path
from random import Random
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


def digest(text: str) -> str:
    return sha256(text.encode("utf-8")).hexdigest()


def canonical_url(url: str) -> str:
    parsed = urlsplit(url.strip())
    if (parsed.scheme not in {"http", "https"} or not parsed.hostname
            or parsed.username is not None or parsed.password is not None):
        raise ValueError(f"Expected an HTTP(S) source URL: {url!r}")
    default_port = {"http": 80, "https": 443}[parsed.scheme]
    host = parsed.hostname
    if ":" in host:
        host = f"[{host}]"
    if parsed.port is not None and parsed.port != default_port:
        host = f"{host}:{parsed.port}"
    query = urlencode([
        (key, value) for key, value in parse_qsl(parsed.query, keep_blank_values=True)
        if not key.lower().startswith("utm_") and key.lower() not in {"fbclid", "gclid"}
    ])
    return urlunsplit((parsed.scheme, host, parsed.path or "/", query, ""))


def visible_content(title: str, content: str, url: str) -> str:
    lines = [line.strip() for line in content.splitlines()]
    parsed = urlsplit(url)
    if parsed.hostname == "sse.cuhk.edu.cn" and parsed.path.startswith("/talentscheme/"):
        # These pages put the course menu before a standalone programme heading.
        heading = title.split("|", 1)[0].strip()
        if heading in lines and any(lines[lines.index(heading) + 1:]):
            lines = lines[lines.index(heading):]
    return "\n".join(lines).strip()


@dataclass(frozen=True)
class Document:
    url: str
    title: str
    content: str
    source_urls: tuple[str, ...]

    @property
    def source_key(self) -> str:
        # LightRAG canonicalizes file_paths to basenames before deduplicating.
        return f"web-{digest(self.url)}.txt"

    @property
    def doc_id(self) -> str:
        return f"doc-{digest(self.url)}"

    @property
    def text(self) -> str:
        return f"{self.title}\n\n{self.content}"

    def metadata(self) -> dict:
        return {
            "url": self.url, "title": self.title, "source_urls": list(self.source_urls),
            "doc_id": self.doc_id, "content_hash": digest(self.text),
        }


def read_records(path: Path):
    with path.open(encoding="utf-8") as handle:
        if path.suffix.lower() == ".jsonl":
            for line_number, line in enumerate(handle, 1):
                if line.strip():
                    try:
                        yield json.loads(line)
                    except json.JSONDecodeError as error:
                        raise ValueError(f"{path}:{line_number}: {error.msg}") from error
        else:
            data = json.load(handle)
            yield from data.values() if isinstance(data, dict) else data


def prepare_documents(paths: list[Path]) -> list[Document]:
    by_url: dict[str, tuple[str, str, str]] = {}
    for path in paths:
        for row in read_records(path):
            url = canonical_url(row["url"])
            title = row["title"].strip()
            content = visible_content(title, row["content"], url)
            if not title or not content:
                raise ValueError(f"Source is missing a title or body: {url}")
            captured = row.get("crawl_time") or ""
            if previous := by_url.get(url):
                old_title, old_content, old_captured = previous
                if (old_title, old_content) != (title, content):
                    if not captured or not old_captured or captured == old_captured:
                        raise ValueError(f"Conflicting versions of {url}; supply one or dated snapshots")
                    if captured < old_captured:
                        continue
                elif captured <= old_captured:
                    continue
            by_url[url] = (title, content, captured)

    # Group only byte-identical prepared texts, keeping every source URL for citations.
    by_text: dict[str, list[str]] = {}
    for url, (title, content, _) in by_url.items():
        by_text.setdefault(digest(f"{title}\n\n{content}"), []).append(url)
    documents = []
    for urls in by_text.values():
        primary = min(urls)
        title, content, _ = by_url[primary]
        documents.append(Document(primary, title, content, tuple(sorted(urls))))
    if not documents:
        raise ValueError("No input documents found")
    return documents


def interleave_sites(documents: list[Document]) -> list[Document]:
    """Shuffle pages within each site and draw one page per site in each round."""
    by_site: dict[str, list[Document]] = {}
    for document in documents:
        site = urlsplit(document.url).hostname or ""
        by_site.setdefault(site, []).append(document)

    # Keep the same schedule when resuming with the same corpus.
    rng = Random(0)
    sites = sorted(by_site)
    rng.shuffle(sites)
    active_sites = deque()
    for site in sites:
        pages = sorted(by_site[site], key=lambda document: document.url)
        rng.shuffle(pages)
        active_sites.append(pages)

    scheduled = []
    while active_sites:
        pages = active_sites.popleft()
        scheduled.append(pages.pop())
        if pages:
            active_sites.append(pages)
    return scheduled
