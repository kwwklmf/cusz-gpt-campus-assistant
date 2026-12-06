import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from .documents import Document, canonical_url, interleave_sites, prepare_documents
from .entities import CLINICAL_MSC, CLINICAL_RESEARCH, ENGINEERING_SCHOOL, EntityResolver, UNIVERSITY
from .entities import SRIBD_ENGLISH, SRIBD_NAME, sribd_question
from .workspace import open_workspace


class SourceTests(unittest.TestCase):
    def test_different_hosts_with_the_same_path_keep_distinct_source_keys(self):
        records = [
            {"url": "https://registry.cuhk.edu.cn/page/195?utm_source=mail#contact",
             "title": "学业成绩单申请", "content": "电子文件申请系统"},
            {"url": "https://gs.cuhk.edu.cn/article/195",
             "title": "学位授予日期政策", "content": "学位授予政策详情"},
            {"url": "https://intladmissions.cuhk.edu.cn/en/page/54",
             "title": "Fees", "content": "Annual medical insurance is CNY 800."},
        ]
        with TemporaryDirectory() as directory:
            path = Path(directory) / "input.json"
            path.write_text(json.dumps(records), encoding="utf-8")
            docs = prepare_documents([path])
        self.assertEqual(len({doc.source_key for doc in docs}), 3)
        self.assertEqual(len({doc.doc_id for doc in docs}), 3)
        self.assertEqual(docs[0].url, "https://registry.cuhk.edu.cn/page/195")
        self.assertIn("CNY 800", docs[2].content)
        self.assertEqual(canonical_url(docs[0].url + "?page=2"), docs[0].url + "?page=2")

    def test_schedule_interleaves_uneven_sites_and_is_repeatable(self):
        documents = [
            Document(f"https://{site}.cuhk.edu.cn/page/{number}", site, str(number), ())
            for site, count in [("admissions", 12), ("med", 3), ("library", 1)]
            for number in range(count)
        ]
        scheduled = interleave_sites(documents)

        self.assertCountEqual(scheduled, documents)
        self.assertCountEqual([doc.title for doc in scheduled[:3]], ["admissions", "med", "library"])
        self.assertCountEqual([doc.title for doc in scheduled[3:5]], ["admissions", "med"])
        self.assertNotEqual(
            [doc for doc in scheduled if doc.title == "admissions"],
            [doc for doc in documents if doc.title == "admissions"],
        )
        self.assertEqual(scheduled, interleave_sites(list(reversed(documents))))

    def test_existing_graph_directory_and_its_descendants_are_left_alone(self):
        with TemporaryDirectory() as directory:
            root = Path(directory) / "existing"
            root.mkdir()
            graph = root / "graph_chunk_entity_relation.graphml"
            graph.write_text("old graph")
            new = root / "nested"
            with self.assertRaises(ValueError):
                with open_workspace(new, create=True):
                    self.fail("Opened a nested workspace inside an existing graph")
            self.assertFalse(new.exists())
            self.assertEqual(graph.read_text(), "old graph")


class EntityTests(unittest.TestCase):
    @staticmethod
    def records(names, left, right):
        nodes = {name: [{"entity_name": name, "file_path": "source"}] for name in names}
        edges = {(left, right): [{"src_id": left, "tgt_id": right, "file_path": "source"}]}
        return nodes, edges

    def test_aliases_merge_and_keep_the_other_university(self):
        nodes, edges = self.records(
            ["港中大（深圳）", "CUHK–Shenzhen", "香港中文大学", "CUHK"],
            "港中大（深圳）", "香港中文大学",
        )
        edges["港中大（深圳）", "CUHK–Shenzhen"] = [{"file_path": "source"}]
        result, relations = EntityResolver({})("chunk", "", nodes, edges)
        self.assertEqual(set(result), {UNIVERSITY, "香港中文大学", "CUHK"})
        self.assertEqual(set(relations), {(UNIVERSITY, "香港中文大学")})
        self.assertEqual(relations[UNIVERSITY, "香港中文大学"][0]["src_id"], UNIVERSITY)

    def test_academic_source_confirms_course_code_and_variants(self):
        resolve = EntityResolver({"source": {
            "url": "https://hsspg.cuhk.edu.cn/maccs",
            "title": "当代中国研究文学硕士 | 人文社科学院研究生项目",
        }})
        nodes, edges = self.records(
            ["CTC5010", "CTC5010中国历史与文化", "中国历史与文化（CTC5010）", "中国历史与文化"],
            "CTC5010中国历史与文化", "中国历史与文化",
        )
        result, relations = resolve("chunk", "必修课程\nCTC5010\n中国历史与文化\n3", nodes, edges)
        self.assertEqual(set(result), {"CTC5010", "中国历史与文化"})
        self.assertIn(("CTC5010", "中国历史与文化"), relations)

    def test_unqualified_faculty_name_needs_explicit_local_context(self):
        nodes, edges = self.records(["理工学院"], "理工学院", "学生")
        sources = {"source": {"url": "https://admissions.cuhk.edu.cn/article/2471", "title": "招生简章"}}
        resolve = EntityResolver(sources)
        result, _ = resolve("chunk", "各学院设立的本科专业", nodes, edges)
        ambiguous, _ = resolve("chunk", "两校合作", nodes, edges)
        self.assertIn(ENGINEERING_SCHOOL, result)
        self.assertIn("理工学院", ambiguous)

    def test_sribd_and_dean_aliases_share_the_official_relation(self):
        sources = {"source": {"url": "https://www.sribd.cn/page/157", "title": "管理团队 | SRIBD官网"}}
        nodes, edges = self.records(["Sribd", SRIBD_ENGLISH, "罗智泉教授"], "Sribd", "Zhi-Quan Luo")
        nodes["Sribd"][0]["description"] = "Unsupported expansion"
        result, relations = EntityResolver(sources)("chunk", f"院长 罗智泉\n罗智泉教授是{SRIBD_NAME}院长。", nodes, edges)
        self.assertEqual(set(result), {SRIBD_NAME, "罗智泉"})
        self.assertIn(SRIBD_ENGLISH, result[SRIBD_NAME][0]["description"])
        self.assertEqual(relations[SRIBD_NAME, "罗智泉"][0]["file_path"], "source")

    def test_sribd_site_title_and_email_do_not_establish_a_graph_relation(self):
        sources = {"source": {"url": "https://www.sribd.cn/teacher/1584", "title": "人员资料 | SRIBD官网"}}
        nodes, edges = self.records(["SRIBD", "研究员"], "SRIBD", "研究员")
        text = "人员资料 | SRIBD官网\n\n邮箱 person@sribd.cn"
        result, relations = EntityResolver(sources)("chunk", text, nodes, edges)
        self.assertEqual(set(result), {"研究员"})
        self.assertFalse(relations)
        legacy, legacy_relations = EntityResolver(sources, resolve_sribd=False)("chunk", text, nodes, edges)
        self.assertIn("SRIBD", legacy)
        self.assertIn(("SRIBD", "研究员"), legacy_relations)

    def test_sribd_management_heading_keeps_the_dean_relationship_with_its_source(self):
        url = "https://www.sribd.cn/page/157"
        source = Document(url, "管理团队 | SRIBD官网", "", (url,))
        chunk = f"{source.doc_id}-chunk-001"
        resolve = EntityResolver({source.source_key: source.metadata()})
        text = f"院长 \u00a0罗智泉\n罗智泉教授是{SRIBD_NAME}院长。"
        nodes, edges = resolve(chunk, text, {}, {})
        self.assertEqual(set(nodes), {SRIBD_NAME, "罗智泉"})
        edge, = edges[SRIBD_NAME, "罗智泉"]
        self.assertEqual((edge["source_id"], edge["file_path"]), (chunk, source.source_key))
        self.assertIn("院长", edge["keywords"])
        self.assertEqual(resolve(chunk, "副" + text, {}, {}), ({}, {}))

    def test_sribd_query_expands_the_acronym_without_matching_an_email(self):
        bare = sribd_question("ｓｒｉｂｄ？")
        self.assertIn(SRIBD_ENGLISH, bare)
        self.assertIn("是什么机构", bare)
        dean = sribd_question("SRIBD的院长是谁？")
        self.assertIn(SRIBD_NAME, dean)
        self.assertIn("院长是谁", dean)
        self.assertIn("管理团队", dean)
        self.assertIsNone(sribd_question("person@sribd.cn 是谁的邮箱？"))

    def test_a_term_and_its_edges_follow_the_explicit_academic_year(self):
        for title, expected in [
            ("二零二五年至二零二六年度校历", "2025-26学年第二学期"),
            ("2026–27学年校历（暂定）", "2026-27学年第二学期"),
        ]:
            resolve = EntityResolver({"source": {
                "url": "https://registry.cuhk.edu.cn/page/277", "title": title,
            }})
            nodes, edges = self.records(
                ["第二学期", "第一学期", "第二学期科目考试"], "第二学期", "第二学期科目考试"
            )
            result, relations = resolve("chunk", "", nodes, edges)
            self.assertIn(expected, result)
            self.assertNotIn("第二学期", result)
            self.assertIn(expected + "科目考试", result)
            self.assertIn((expected, expected + "科目考试"), relations)

    def test_fee_and_intake_keep_medical_degree_programmes_separate(self):
        names = set()
        for title in (CLINICAL_MSC, CLINICAL_RESEARCH):
            resolve = EntityResolver({"source": {
                "url": "https://medpg.cuhk.edu.cn/node/124", "title": title,
            }})
            nodes, edges = self.records(
                ["学费", "2027年秋季入学申请", "申请费", "报名费"], "学费", "2027年秋季入学申请"
            )
            result, _ = resolve("chunk", "", nodes, edges)
            names.update(result)
        self.assertEqual(names, {
            f"{title}·{label}"
            for title in (CLINICAL_MSC, CLINICAL_RESEARCH)
            for label in ("学费", "2027年秋季入学申请", "申请费")
        })


if __name__ == "__main__":
    unittest.main()
