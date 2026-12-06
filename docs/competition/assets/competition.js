"use strict";

const cases = [
  {
    title: "预约小组学习室",
    type: "图书馆 · 浏览器问答记录",
    question: "大学图书馆的小组学习室用什么账号预约？需要几人，能提前几天？",
    answerLabel: "当时的模型回答",
    paragraphs: ["大学图书馆的小组学习室可以通过校园账户进行预约。根据《大学图书馆学习室预约政策》，需要至少2人才能组团预约。预约可以提前7天进行。"],
    sourceLabel: "与这段回答逐项核对的校方原文",
    sources: ["study-room-reservation", "study-room-regulations"]
  },
  {
    title: "办一场 60 人分享会",
    type: "学生社团 · 根据历史问答整理的场景",
    question: "学生办 60 人分享会，该约哪间教室？怎么约，走前要做什么？",
    answerLabel: "历史模型回答节选",
    paragraphs: [
      "学生可以预约，但必须以团体形式申请，个人无法直接在线预约。",
      "选 209房间。",
      "由活动或所属部门的分管老师直接在系统中进行线上预约。老师预约后，把你添加为“组成员”，你们就可以直接凭校园卡进入。",
      "如果老师不便操作，需至少提前三天向图书馆提交《培训室在线预约表》。预约成功后，你会收到邮件通知。",
      "必须将家具设备（椅子、桌子等）归于原位，方便后续人员使用。"
    ],
    sourceLabel: "原回答所列的两个出处",
    sources: ["training-room", "training-room-regulations"]
  },
  {
    title: "比较两份校历",
    type: "教务处 · 试点问答记录",
    question: "对比教务处校历，2025–26 和 2026–27 学年的第二学期分别在哪一天开始？",
    answerLabel: "模型回答节选",
    paragraphs: [
      "2025–26 学年第二学期：开始于 2026 年 1 月 5 日（星期一）。",
      "2026–27 学年第二学期：开始于 2027 年 1 月 11 日（星期一）。"
    ],
    sourceLabel: "按学年核对原文，后一份校历标为暂定",
    sources: ["calendar26", "calendar27"]
  }
];

const byId = id => document.getElementById(id);
const documents = campusPilot.documents;
const byKey = new Map(documents.map(doc => [doc.key, doc]));

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function sourceCard(doc, score) {
  const card = element("div", undefined, score === undefined ? "source" : "result");
  const link = element("a", doc.title);
  link.href = doc.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  card.append(link, element("p", doc.summary));
  if (typeof score === "number") card.append(element("div", "余弦相似度 " + score.toFixed(3), "score"));
  return card;
}

function showCase(index) {
  const entry = cases[index];
  Array.from(byId("case-menu").children).forEach((button, position) => {
    button.setAttribute("aria-pressed", String(position === index));
  });
  byId("case-type").textContent = entry.type;
  byId("case-question").textContent = entry.question;
  byId("answer-label").textContent = entry.answerLabel;
  byId("case-answer").replaceChildren(...entry.paragraphs.map(line => element("p", line)));
  byId("source-label").textContent = entry.sourceLabel;
  byId("case-sources").replaceChildren(...entry.sources.map(key => sourceCard(byKey.get(key))));
}

for (const [index, entry] of cases.entries()) {
  const button = element("button", entry.title, "case-option");
  button.type = "button";
  button.addEventListener("click", () => showCase(index));
  byId("case-menu").append(button);
}
showCase(0);

const demoModes = {
  qa: {panel: "cases", tab: "cases-tab"},
  graph: {panel: "graph-panel", tab: "graph-tab"},
  search: {panel: "search", tab: "search-tab"}
};

function showMode() {
  const key = location.hash.slice(1).split("/")[0];
  const active = Object.hasOwn(demoModes, key) ? key : "qa";
  for (const [name, mode] of Object.entries(demoModes)) {
    byId(mode.panel).hidden = active !== name;
    byId(mode.tab).setAttribute("aria-pressed", String(active === name));
  }
  if (active === "graph") window.dispatchEvent(new Event("campus-graph-open"));
}

for (const [name, mode] of Object.entries(demoModes)) {
  byId(mode.tab).addEventListener("click", () => {
    if (byId(mode.tab).getAttribute("aria-pressed") === "true") return;
    history.pushState(null, "", "#" + name);
    showMode();
  });
}
window.addEventListener("hashchange", showMode);
showMode();

function decodeVectors(encoded) {
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Float32Array.from({length: bytes.length / 4}, (_, i) => view.getFloat32(i * 4, true));
}

const docVectors = decodeVectors(campusPilot.documentVectors);
const queryVectors = decodeVectors(campusPilot.questionVectors);
const dimension = campusPilot.dimension;

function rankPilot(questionIndex) {
  const query = queryVectors.subarray(questionIndex * dimension, (questionIndex + 1) * dimension);
  const queryNorm = Math.hypot(...query);
  const rankings = [];
  for (let start = 0; start < docVectors.length; start += dimension) {
    let dot = 0;
    let normSquared = 0;
    for (let d = 0; d < dimension; d++) {
      const weight = docVectors[start + d];
      dot += query[d] * weight;
      normSquared += weight * weight;
    }
    rankings.push({doc: documents[start / dimension], score: dot / (queryNorm * Math.sqrt(normSquared))});
  }
  return rankings.sort((a, b) => b.score - a.score).slice(0, 3);
}

function keywords(text) {
  const tokens = new Set();
  const words = text.normalize("NFKC").toLowerCase().match(/[\u3400-\u9fff]+|[a-z0-9]+/g) || [];
  for (const word of words) {
    if (/^[a-z0-9]/.test(word) || word.length === 1) tokens.add(word);
    else for (let i = 1; i < word.length; i++) tokens.add(word.slice(i - 1, i + 1));
  }
  return tokens;
}

const searchable = documents.map(doc => ({
  doc,
  title: keywords(doc.title.split("|")[0]),
  summary: keywords(doc.summary),
}));

function rankKeywords(query) {
  const terms = keywords(query);
  const scores = new Map();
  for (const term of terms) {
    const matches = searchable.filter(row => row.title.has(term) || row.summary.has(term));
    const weight = Math.log(1 + searchable.length / (1 + matches.length));
    for (const row of matches) {
      scores.set(row.doc, (scores.get(row.doc) || 0) + weight * (row.title.has(term) ? 2 : 1));
    }
  }
  return Array.from(scores, ([doc, score]) => ({doc, score})).sort((a, b) => b.score - a.score).slice(0, 3);
}

function runSearch() {
  const query = byId("query").value.trim();
  const questionIndex = campusPilot.questions.indexOf(query);
  const isPilot = questionIndex >= 0;
  byId("question-bank").value = isPilot ? String(questionIndex) : "";
  const ranked = isPilot ? rankPilot(questionIndex) : rankKeywords(query);
  byId("result-title").textContent = isPilot ? "按向量相似度排列的前 3 篇资料" : "关键词检索结果";
  const cards = ranked.map(row => sourceCard(row.doc, isPilot ? row.score : null));
  if (!cards.length) cards.push(element("p", "这份样本里没有匹配资料。可以换个地点、课程或服务名称再查。"));
  byId("results").replaceChildren(...cards);
}

for (const [index, question] of campusPilot.questions.entries()) {
  const option = element("option", question);
  option.value = String(index);
  byId("question-bank").append(option);
}
byId("question-bank").addEventListener("change", event => {
  if (event.target.value === "") return;
  byId("query").value = campusPilot.questions[Number(event.target.value)];
  runSearch();
});
byId("search-form").addEventListener("submit", event => {
  event.preventDefault();
  runSearch();
});
