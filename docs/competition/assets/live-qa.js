"use strict";

(() => {
  const form = byId("ask-form");
  const input = byId("live-question");
  const status = byId("model-status");
  const modelButton = byId("model-read");
  let current;
  let pending;
  let modelUsed = false;

  function officialLink(answer, label) {
    const link = element("a", label);
    link.href = answer.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }

  function submitQuestion(question, prior) {
    const result = campusAnswer(question, prior);
    pending?.abort();
    pending = undefined;
    const answerBox = byId("live-answer");
    const links = byId("live-links");
    const sources = new Map();
    current = {question, result};
    answerBox.replaceChildren();
    links.replaceChildren();
    status.textContent = "";
    byId("live-heading").textContent = question;
    byId("live-result").hidden = false;
    result.answers.forEach(answer => {
      if (!sources.has(answer.url)) {
        const number = sources.size + 1;
        sources.set(answer.url, number);
        links.append(officialLink(answer, `[${number}] ${answer.title}`));
      }
      const number = sources.get(answer.url);
      const line = element("p");
      const content = element("span", answer.text);
      const ref = element("sup");
      const link = officialLink(answer, `[${number}]`);
      link.setAttribute("aria-label", `校方来源 ${number}，${answer.title}`);
      ref.append(link);
      line.append(content, ref);
      answerBox.append(line);
    });
    if (result.message) {
      const missing = result.supported && result.unanswered.length ? " 待核实的部分为「" + result.unanswered.join("」「") + "」。" : "";
      answerBox.append(element("p", result.message + missing));
    }
    const entry = campusGraph.entries.find(node => question.includes(node.id));
    if (entry && result.supported) {
      const graphLink = element("a", `在图谱中探索「${entry.label}」 →`);
      graphLink.href = "#graph/" + encodeURIComponent(entry.id);
      links.append(graphLink);
    }
    byId("model-tools").hidden = !result.supported || !window.campusAnswerModel || location.protocol === "file:";
    modelButton.disabled = false;
    byId("model-hint").textContent = modelUsed ? "在当前浏览器内精读第一条依据" : "首次约下载 28 MB，在本机精读第一条依据";
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question) {
      input.setCustomValidity("请输入想问的校园问题。");
      input.reportValidity();
      return;
    }
    submitQuestion(question, current?.result.supported ? current.result : undefined);
  });
  input.addEventListener("input", () => input.setCustomValidity(""));
  for (const sample of form.querySelectorAll(".ask-examples button")) {
    sample.addEventListener("click", () => {
      input.value = sample.textContent;
      input.setCustomValidity("");
      submitQuestion(input.value);
    });
  }

  modelButton.addEventListener("click", async () => {
    const turn = current;
    const answer = turn.result.answers[0];
    const source = campusEvidence.find(doc => doc.url === answer.url);
    const passage = source?.passages.find(p => p.topic === answer.topic)?.text;
    if (!passage) return;
    pending = new AbortController();
    modelButton.disabled = true;
    status.textContent = "正在加载本机阅读模型…";
    try {
      const span = await window.campusAnswerModel.extract(turn.question, passage, {
        signal: pending.signal,
        onProgress({phase, loaded, total}) {
          if (turn !== current) return;
          if (phase === "inferring") status.textContent = "正在这台设备上阅读依据…";
          else if (phase === "initializing") status.textContent = "正在初始化阅读模型…";
          else if (total > 0) status.textContent = `正在加载模型资源 ${Math.round(100 * loaded / total)}%`;
        }
      });
      if (turn !== current) return;
      modelUsed = true;
      byId("model-hint").textContent = "在当前浏览器内精读第一条依据";
      const offset = answer.text.indexOf(passage);
      if (span && offset >= 0 && span.text && passage.slice(span.start, span.end) === span.text) {
        const content = byId("live-answer").querySelector("span");
        const start = offset + span.start;
        const unit = /\d$/.test(span.text) ? passage.slice(span.end).match(/^\s*(?:小时|分钟|学分|人|天|周|元|年|月|日|本)/)?.[0] || "" : "";
        const end = offset + span.end + unit.length;
        content.replaceChildren(answer.text.slice(0, start), element("mark", answer.text.slice(start, end)), answer.text.slice(end));
        status.textContent = "已标出模型选中的片段及相邻单位。完整适用条件见本条依据及引用。";
      } else {
        status.textContent = "模型未选出明确片段，可阅读完整依据。";
      }
    } catch {
      if (turn === current) {
        status.textContent = "这次未能加载或运行阅读模型，可以重试。上方答案和校方来源仍可查看。";
        modelButton.disabled = false;
      }
    }
  });
})();
