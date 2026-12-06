"use strict";

// Run with: node --test scripts/test_public_campus_site.cjs
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const path = require("node:path");
const {test} = require("node:test");
const vm = require("node:vm");

const context = vm.createContext({});
for (const script of ["qa-evidence", "qa-engine", "graph-data", "graph-index"]) {
  const filename = path.resolve(__dirname, "../docs/competition/assets", script + ".js");
  vm.runInContext(readFileSync(filename, "utf8"), context, {filename});
}
const {ask, evidence, reviewed, index} = vm.runInContext(
  "({ask: campusAnswer, evidence: campusEvidence, reviewed: campusGraph, index: campusGraphIndex})", context);

test("a newly phrased weekend question finds the transcript terminal and its source", () => {
  const result = ask("TA108 周六凌晨能打印证明吗？");
  assert.ok(result.supported);
  const answer = result.answers[0];
  assert.match(answer.text, /TA108.*24\s*小时.*周末/);
  const source = evidence.find(doc => doc.url === answer.url);
  assert.equal(new URL(answer.url).hostname, "registry.cuhk.edu.cn");
  assert.ok(source.passages.some(p => p.topic === answer.topic && answer.text.includes(p.text)));
});

test("a comparison pairs each second-semester opening date with the correct calendar", () => {
  const result = ask("2025–26、2026–27 学年的第二学期分别哪天开学？");
  const byUrl = new Map(result.answers.map(answer => [answer.url, answer.text]));
  assert.match(byUrl.get("https://registry.cuhk.edu.cn/page/250"), /2026\s*年\s*1\s*月\s*5\s*日/);
  assert.match(byUrl.get("https://registry.cuhk.edu.cn/page/277"), /2027\s*年\s*1\s*月\s*11\s*日/);
  assert.equal(result.unanswered.length, 0);
});

test("room recommendations use party size and reject groups larger than both rooms", () => {
  const fits = ask("我和同学想在图书馆办 52 人分享会，哪间培训室坐得下？").answers[0];
  assert.equal(fits.url, "https://library.cuhk.edu.cn/zh-hans/training-room");
  assert.match(fits.text, /可选\s*209\s*室容纳\s*52\s*人/);
  const tooLarge = ask("图书馆培训室能容纳七十个人吗？").answers[0];
  assert.equal(tooLarge.url, fits.url);
  assert.match(tooLarge.text, /均容纳不下\s*70\s*人/);
});

test("an unsupported doctoral application fee is left unanswered", () => {
  const result = ask("申请法学博士需要多少钱？");
  assert.equal(result.supported, false);
  assert.equal(result.answers.length, 0);
  assert.ok(result.unanswered.length > 0 && result.message.length > 0);
});

test("undergraduate study-room time limits survive conversational wording", () => {
  for (const wording of [
    "我们三个本科生想约图书馆小组学习室，每次最多能用几小时？",
    "我们三名本科生想约大学图书馆小组学习室，每次最长能用几个小时？",
  ]) {
    const result = ask(wording);
    assert.ok(result.supported, wording);
    assert.match(result.answers[0].text, /本科生.*2\s*小时/);
    assert.equal(result.answers[0].url, "https://library.cuhk.edu.cn/zh-hans/study-room-regulations");
  }
});

test("each displayed graph relation is unique and points to known entities and official sources", () => {
  const nodes = new Set(index.nodes.map(node => node.id));
  const sources = new Map(index.sources.map(source => [source.url, source.title]));
  const pairs = new Set();
  assert.equal(nodes.size, index.nodes.length);
  assert.ok(reviewed.edges.length > 0 && index.edges.length > 0);
  for (const edge of [...reviewed.edges, ...index.edges]) {
    assert.ok(nodes.has(edge.source) && nodes.has(edge.target), JSON.stringify(edge));
    const pair = JSON.stringify([edge.source, edge.target].sort());
    assert.ok(!pairs.has(pair), "Duplicate relation: " + pair);
    pairs.add(pair);
    assert.ok(edge.urls.length > 0, pair);
    for (const url of edge.urls) {
      const address = new URL(url);
      assert.equal(address.protocol, "https:");
      assert.match(address.hostname, /(^|\.)cuhk\.edu\.cn$/);
      assert.ok(sources.get(url)?.trim(), "Missing source title: " + url);
    }
  }
});
