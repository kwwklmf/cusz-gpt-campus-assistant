"""Resolve verified campus aliases and names whose meaning depends on a source."""

from collections import defaultdict
import re
from time import time
import unicodedata
from urllib.parse import urlsplit

UNIVERSITY = "香港中文大学(深圳)"
HK_UNIVERSITY = "香港中文大学"
ENGINEERING_SCHOOL = f"{UNIVERSITY}理工学院"
CLINICAL_MSC = "临床医学理学硕士"
CLINICAL_RESEARCH = "临床医学哲学硕士-博士"
SRIBD_NAME = "深圳市大数据研究院"
SRIBD_ENGLISH = "Shenzhen Research Institute of Big Data"
SRIBD_IDENTITY = f"{SRIBD_NAME}（{SRIBD_ENGLISH}，简称 SRIBD）"
SRIBD_HOSTS = {"sribd.cn", "www.sribd.cn"}
SRIBD_MENTION = re.compile(r"(?<![a-z0-9_@./-])sribd(?![a-z0-9_@/-]|\.[a-z0-9])", re.I)
SRIBD_FULL_NAME = re.compile(rf"深圳市?大数据研究院|{SRIBD_ENGLISH}", re.I)
SRIBD_SITE_SUFFIX = re.compile(r"[ \t]*\|[ \t]*sribd(?:官网)?[ \t]*$", re.I | re.M)
SRIBD_ROLE = re.compile(r"院长|\b(?:director|dean)\b", re.I)
SRIBD_DEAN_HEADING = re.compile(r"^院长[ \t]+(?P<name>[一-鿿]{2,8})[ \t]*\n+(?P<bio>[^\n]+)", re.M)


def name_key(name: str) -> str:
    value = unicodedata.normalize("NFKC", name).casefold().strip()
    value = re.sub(r"[‐‑‒–—−]", "-", value)
    return re.sub(r"\s*([-(),])\s*", r"\1", re.sub(r"\s+", " ", value))


ALIASES = {
    name_key(alias): canonical
    for canonical, names in {
        UNIVERSITY: (
            UNIVERSITY, "港中大(深圳)", "港中大深圳", "CUHK-Shenzhen", "CUHK (SZ)",
            "The Chinese University of Hong Kong, Shenzhen",
            "The Chinese University of Hong Kong (Shenzhen)",
        ),
        HK_UNIVERSITY: (HK_UNIVERSITY, "The Chinese University of Hong Kong"),
        ENGINEERING_SCHOOL: (ENGINEERING_SCHOOL, "港中大(深圳)理工学院"),
        "雅思": ("雅思", "IELTS"),
        "雅思(学术)": ("雅思(学术)", "IELTS Academic", "Academic IELTS"),
        CLINICAL_RESEARCH: (CLINICAL_RESEARCH, "临床医学哲学硕士/博士"),
        "金融工程理学硕士": ("金融工程理学硕士", "Master of Science in Financial Engineering"),
        "数据科学理学硕士": ("数据科学理学硕士", "Master of Science in Data Science"),
    }.items()
    for alias in names
}

SRIBD_ALIASES = {
    name_key(name) for name in (
        "SRIBD", SRIBD_NAME, "深圳大数据研究院", SRIBD_ENGLISH,
        f"{SRIBD_NAME}(SRIBD)", f"{SRIBD_ENGLISH}(SRIBD)",
    )
}
LUO_ALIASES = {
    name_key(name) for name in (
        "罗智泉教授", "罗智泉院士", "罗智泉副校长", "院长 罗智泉", "Zhi-Quan Luo", "Zhi Quan Luo",
    )
}


def sribd_question(question: str) -> str | None:
    """Search with the institute's full name instead of site headers with the acronym."""
    normalized = unicodedata.normalize("NFKC", question)
    if not (SRIBD_MENTION.search(normalized) or SRIBD_FULL_NAME.search(normalized)):
        return None
    full_name = f"{SRIBD_NAME}（{SRIBD_ENGLISH}）"
    if normalized.strip().rstrip(" ?!.。").casefold() == "sribd":
        return f"{full_name}是什么机构？"
    asks_about_role = SRIBD_ROLE.search(normalized)
    replacement = SRIBD_NAME if asks_about_role or SRIBD_FULL_NAME.search(normalized) else full_name
    normalized = SRIBD_MENTION.sub(replacement, normalized)
    if asks_about_role:
        normalized += f"\n{SRIBD_NAME}管理团队"
    return normalized


def has_sribd_evidence(chunk_text: str, title: str, host: str | None) -> bool:
    text = SRIBD_SITE_SUFFIX.sub("", unicodedata.normalize("NFKC", f"{title}\n{chunk_text}"))
    return bool(SRIBD_FULL_NAME.search(text) or (host in SRIBD_HOSTS and SRIBD_MENTION.search(text)))


def is_sribd_management_page(url: str) -> bool:
    page = urlsplit(url)
    return page.hostname in SRIBD_HOSTS and page.path.rstrip("/") == "/page/157"


def sribd_dean(chunk_text: str) -> str | None:
    match = SRIBD_DEAN_HEADING.search(unicodedata.normalize("NFKC", chunk_text))
    if match and match["bio"].startswith(match["name"]) and f"{SRIBD_NAME}院长" in match["bio"]:
        return match["name"]
    return None


TERM_LABELS = {
    "第一学期": "第一学期", "第1学期": "第一学期",
    "第二学期": "第二学期", "第2学期": "第二学期",
    "暑期课程": "暑期课程", "独立探索期": "独立探索期",
}
ENGINEERING_HOSTS = {"sse.cuhk.edu.cn", "ssemsc.cuhk.edu.cn", "sse-mphil-phd.cuhk.edu.cn"}
ENGINEERING_ALIASES = {"理工学院", "school of science and engineering"}
COURSE_ROW = re.compile(r"^([A-Z]{2,4})[ -]?(\d{4})(?![\dA-Z])\s*[:：]?\s*(.*)$")

CALENDAR_EVENTS = {"加选/退选", "加选退选", "科目考试", "公众假期"}
PROGRAM_ALIASES = {
    "报名费": "申请费", "申请截止时间": "申请截止日期", "英语语言要求": "英语要求",
}
PROGRAM_LABELS = {
    "学费", "总学费", "学费标准", "申请费", "报名费", "住宿费", "入学奖学金",
    "申请期限", "申请时间", "申请开放时间", "申请截止日期", "申请截止时间",
    "第一轮申请", "第二轮申请", "第一轮", "第二轮", "第三轮",
    "英语要求", "英语语言要求", "语言要求",
}
INTAKE = re.compile(r"(?:(?:20\d{2})年)?(?:秋季|春季)(?:入学|招生)(?:申请(?:开放时间)?|批次)?")
CN_YEAR = re.compile(r"([二〇零一三四五六七八九]{4})年?至([二〇零一三四五六七八九]{4})年")
CN_DIGIT = str.maketrans("〇零一二三四五六七八九", "00123456789")
YEAR = re.compile(r"(20\d{2})\s*(?:-|至)\s*(20\d{2}|\d{2})")


def academic_year(title: str) -> str | None:
    normalized = name_key(title)
    if "校历" not in normalized:
        return None
    if match := CN_YEAR.search(normalized):
        start, end = (number.translate(CN_DIGIT) for number in match.groups())
    elif match := YEAR.search(normalized):
        start, end = match.groups()
        if len(end) == 2:
            end = start[:2] + end
    else:
        return None
    if int(end) == int(start) + 1:
        return f"{start}-{end[-2:]}"


def calendar_label(name: str, year: str) -> str:
    normalized = unicodedata.normalize("NFKC", name)
    for term, canonical in TERM_LABELS.items():
        if normalized.startswith(term):
            return f"{year}学年{canonical}{normalized[len(term):]}"
    if normalized in CALENDAR_EVENTS:
        return f"{year}学年{normalized}"
    return name


def programme(source: dict) -> str | None:
    host = urlsplit(source["url"]).hostname
    title = source["title"].split("|", 1)[0].strip()
    if host == "medpg.cuhk.edu.cn":
        canonical = ALIASES.get(name_key(title), title)
        if canonical in {CLINICAL_MSC, CLINICAL_RESEARCH}:
            return canonical
    if host == "hsspg.cuhk.edu.cn" and title.endswith("文学硕士"):
        return title
    return {
        "mscfe.cuhk.edu.cn": "金融工程理学硕士",
        "mscds.cuhk.edu.cn": "数据科学理学硕士",
    }.get(host)


def course_aliases(chunk_text: str) -> dict[str, str]:
    labels = {}
    lines = [line.strip() for line in chunk_text.splitlines() if line.strip()]
    for i, line in enumerate(lines):
        if match := COURSE_ROW.fullmatch(line):
            prefix, number, title = match.groups()
            code = prefix + number
            title = title or (lines[i + 1] if i + 1 < len(lines) else "")
            if re.search(r"[A-Za-z一-鿿]", title) and "://" not in title:
                for alias in (code, f"{prefix} {number}", f"{code} {title}",
                              f"{code}{title}", f"{title}({code})"):
                    labels[name_key(alias)] = code
    return labels


class EntityResolver:
    def __init__(self, sources: dict, *, resolve_sribd: bool = True):
        self.sources = sources
        self.resolve_sribd = resolve_sribd
        self.sribd_management_docs = {
            record["doc_id"]: key for key, record in sources.items()
            if resolve_sribd and record.get("doc_id") and is_sribd_management_page(record["url"])
        }
        self.changes = set()

    def __deepcopy__(self, memo):
        # LightRAG takes config snapshots for each document. The resolver shares one audit set.
        return self

    def __call__(self, chunk_key, chunk_text, nodes, edges):
        rows = (item for group in (nodes, edges) for entries in group.values() for item in entries)
        first_record = next((item for item in rows if item.get("file_path")), {})
        source_key = first_record.get("file_path", "")
        if not source_key:
            doc_id = chunk_key.partition("-chunk-")[0]
            source_key = self.sribd_management_docs.get(doc_id, "")
        source = self.sources.get(source_key)
        year = academic_year(source["title"]) if source else None
        subject = programme(source) if source else None
        host = urlsplit(source["url"]).hostname if source else None
        local_engineering = host in ENGINEERING_HOSTS or (
            host == "admissions.cuhk.edu.cn" and "各学院设立的本科专业" in chunk_text
        )
        courses = {}
        if host == "hsspg.cuhk.edu.cn" and subject and "课程" in chunk_text:
            courses = course_aliases(chunk_text)
        sribd_evidence = self.resolve_sribd and has_sribd_evidence(
            chunk_text, source["title"] if source else "", host,
        )

        def resolve(name):
            key = name_key(name)
            canonical = courses.get(key) or ALIASES.get(key, name)
            if self.resolve_sribd:
                if key == "sribd" and not sribd_evidence:
                    return None
                if key in SRIBD_ALIASES:
                    canonical = SRIBD_NAME
                elif key in LUO_ALIASES:
                    canonical = "罗智泉"
            if local_engineering and key in ENGINEERING_ALIASES:
                canonical = ENGINEERING_SCHOOL
            rule = "alias"
            if year and (scoped := calendar_label(canonical, year)) != canonical:
                canonical, rule = scoped, "scope"
            if subject and (key in PROGRAM_LABELS or INTAKE.fullmatch(key)):
                canonical = f"{subject}·{PROGRAM_ALIASES.get(key, name)}"
                rule = "scope"
            if canonical != name:
                self.changes.add((source_key, rule, name, canonical))
            return canonical

        resolved_nodes = defaultdict(list)
        resolved_edges = defaultdict(list)
        for name, entries in nodes.items():
            canonical = resolve(name)
            if canonical is None:
                continue
            for item in entries:
                row = {**item, "entity_name": canonical}
                if self.resolve_sribd and name_key(name) == "sribd":
                    row["description"] = SRIBD_IDENTITY
                if row not in resolved_nodes[canonical]:
                    resolved_nodes[canonical].append(row)
        for (src, tgt), entries in edges.items():
            left, right = resolve(src), resolve(tgt)
            if left is None or right is None or left == right:
                continue
            for item in entries:
                row = {**item, "src_id": left, "tgt_id": right}
                if row not in resolved_edges[left, right]:
                    resolved_edges[left, right].append(row)

        if self.resolve_sribd and source and is_sribd_management_page(source["url"]):
            # Keep the explicit appointment even when the extraction skips the edge.
            if dean := sribd_dean(chunk_text):
                provenance = {
                    "source_id": chunk_key, "file_path": source_key,
                    "timestamp": first_record.get("timestamp", int(time())),
                }
                description = f"{dean}担任{SRIBD_NAME}院长。"
                if SRIBD_NAME not in resolved_nodes:
                    resolved_nodes[SRIBD_NAME].append({
                        **provenance, "entity_name": SRIBD_NAME,
                        "entity_type": "organization", "description": SRIBD_IDENTITY,
                    })
                if dean not in resolved_nodes:
                    resolved_nodes[dean].append({
                        **provenance, "entity_name": dean, "entity_type": "person", "description": description,
                    })
                resolved_edges[SRIBD_NAME, dean].append({
                    **provenance, "src_id": SRIBD_NAME, "tgt_id": dean,
                    "weight": 1.0, "keywords": "院长,任职", "description": description,
                })
        return dict(resolved_nodes), dict(resolved_edges)
