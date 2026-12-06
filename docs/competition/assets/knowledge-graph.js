"use strict";

(() => {
  const {entries} = campusGraph;
  const reviewedNodes = new Map(campusGraph.nodes.map(node => [node.id, node]));
  const nodes = campusGraphIndex.nodes.map(node => ({label: node.id, ...node, ...reviewedNodes.get(node.id)}));
  const edges = [...campusGraph.edges, ...campusGraphIndex.edges];
  const sources = campusGraphIndex.sources;
  const reviewedEdges = new Set(campusGraph.edges);
  const nodeById = new Map(nodes.map(node => [node.id, node]));
  const sourceByUrl = new Map(sources.map(source => [source.url, source]));
  const incident = new Map(nodes.map(node => [node.id, []]));
  for (const edge of edges) {
    incident.get(edge.source).push({neighbor: nodeById.get(edge.target), edge});
    incident.get(edge.target).push({neighbor: nodeById.get(edge.source), edge});
  }

  const pageSize = 6;
  const canvas = byId("graph-canvas");
  const center = byId("graph-center");
  const topic = byId("graph-topic");
  const edgeSelect = byId("graph-edge");
  let currentId;
  let selectedIndex = 0;
  let pageIndex = 0;
  let scheduledDraw = 0;

  function drawEdges() {
    cancelAnimationFrame(scheduledDraw);
    scheduledDraw = requestAnimationFrame(() => {
      if (byId("graph-panel").hidden) return;
      const board = canvas.getBoundingClientRect();
      const root = center.getBoundingClientRect();
      const lines = [];
      for (const card of canvas.querySelectorAll(".graph-node")) {
        const box = card.getBoundingClientRect();
        const left = box.left < root.left;
        const startX = (left ? root.left : root.right) - board.left;
        const startY = root.top + root.height / 2 - board.top;
        const endX = (left ? box.right : box.left) - board.left;
        const endY = box.top + box.height / 2 - board.top;
        const middleX = (startX + endX) / 2;
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("class", card.classList.contains("selected") ? "graph-line active" : "graph-line");
        path.setAttribute("d", `M ${startX},${startY} C ${middleX},${startY} ${middleX},${endY} ${endX},${endY}`);
        lines.push(path);
      }
      byId("graph-lines").replaceChildren(...lines);
    });
  }

  function showEvidence() {
    const edge = incident.get(currentId)[selectedIndex]?.edge;
    edgeSelect.value = String(selectedIndex);
    edgeSelect.hidden = !edge;
    byId("graph-description").textContent = edge ? edge.description : "试点资料记录了这个实体，尚未抽取出相邻关系。";
    byId("graph-sources").setAttribute("aria-label", edge ? "关系出处" : "实体出处");
    const links = (edge?.urls || nodeById.get(currentId).urls).map(url => {
      const link = element("a", sourceByUrl.get(url).title);
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      return link;
    });
    const provenance = element("small", edge ? (reviewedEdges.has(edge) ? "已对照原文整理" : "关系由模型抽取，见校方原文") : "收录来源");
    byId("graph-sources").replaceChildren(provenance, ...links);
  }

  function renderNeighbors() {
    const neighbors = incident.get(currentId);
    const start = pageIndex * pageSize;
    const shown = neighbors.slice(start, start + pageSize);
    const left = byId("graph-left");
    const right = byId("graph-right");
    left.replaceChildren();
    right.replaceChildren();
    canvas.style.setProperty("--neighbor-count", String(Math.max(1, shown.length)));
    shown.forEach(({neighbor, edge}, index) => {
      const link = element("a", undefined, "graph-node");
      link.href = "#graph/" + encodeURIComponent(neighbor.id);
      link.dataset.node = neighbor.id;
      link.classList.toggle("selected", start + index === selectedIndex);
      link.setAttribute("aria-label", `探索${neighbor.label}，关系为${edge.label}`);
      link.style.setProperty("--order", String(index + 1));
      link.append(element("small", edge.label), element("strong", neighbor.label));
      (index % 2 === 0 ? left : right).append(link);
    });
    const pages = Math.ceil(neighbors.length / pageSize);
    byId("graph-paging").hidden = pages <= 1;
    byId("graph-prev").disabled = pageIndex === 0;
    byId("graph-next").disabled = pageIndex + 1 >= pages;
    byId("graph-page-count").textContent = `${pageIndex + 1} / ${pages}`;
    drawEdges();
  }

  function openGraph() {
    const raw = location.hash.slice("#graph/".length);
    let id;
    try { id = decodeURIComponent(raw); } catch { id = ""; }
    if (!nodeById.has(id)) id = entries[0].id;
    if (id === currentId) {
      drawEdges();
      return;
    }
    const fromNode = currentId;
    const neighbors = incident.get(id);
    currentId = id;
    selectedIndex = Math.max(0, neighbors.findIndex(row => row.neighbor.id === fromNode));
    pageIndex = Math.floor(selectedIndex / pageSize);
    center.replaceChildren(element("small", "当前实体"), element("strong", nodeById.get(id).label));
    edgeSelect.replaceChildren(...neighbors.map(({neighbor, edge}, index) => {
      const option = element("option", `${edge.label} · ${neighbor.label}`);
      option.value = String(index);
      return option;
    }));
    topic.value = entries.some(entry => entry.id === id) ? id : "";
    renderNeighbors();
    showEvidence();
    if (fromNode && document.activeElement === document.body) center.focus({preventScroll: true});
  }

  for (const entry of entries) {
    const option = element("option", entry.label);
    option.value = entry.id;
    topic.append(option);
  }
  const queryInput = byId("entity-query");
  const matches = byId("entity-matches");
  const normalize = value => value.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  function findEntities() {
    const query = normalize(queryInput.value);
    matches.replaceChildren();
    if (!query) return;
    const ranked = nodes.map(node => {
      const label = normalize(node.label);
      const id = normalize(node.id);
      const rank = label === query || id === query ? 0 : label.startsWith(query) || id.startsWith(query) ? 1 : 2;
      return {node, rank, found: label.includes(query) || id.includes(query)};
    }).filter(row => row.found).sort((a, b) => a.rank - b.rank || a.node.label.length - b.node.label.length);
    if (!ranked.length) matches.append(element("span", "未找到这个名称，可以试试简称或部分名称。"));
    for (const {node} of ranked.slice(0, 8)) {
      const link = element("a", node.label);
      link.href = "#graph/" + encodeURIComponent(node.id);
      matches.append(link);
    }
    if (ranked.length > 8) matches.append(element("span", `共 ${ranked.length} 项，可继续输入以缩小范围。`));
  }
  queryInput.addEventListener("input", findEntities);
  queryInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.isComposing) matches.querySelector("a")?.click();
  });
  matches.addEventListener("click", event => {
    if (event.target.closest("a")) {
      queryInput.value = "";
      matches.replaceChildren();
    }
  });
  topic.addEventListener("change", () => {
    if (topic.value) location.hash = "graph/" + encodeURIComponent(topic.value);
  });
  edgeSelect.addEventListener("change", () => {
    selectedIndex = Number(edgeSelect.value);
    pageIndex = Math.floor(selectedIndex / pageSize);
    renderNeighbors();
    showEvidence();
  });
  for (const [direction, delta] of [["prev", -1], ["next", 1]]) {
    byId("graph-" + direction).addEventListener("click", () => {
      pageIndex += delta;
      selectedIndex = pageIndex * pageSize;
      renderNeighbors();
      showEvidence();
    });
  }
  byId("graph-scope").textContent = `${sources.length} 页校方资料 · ${nodes.length} 个实体 · ${edges.length} 条关系，其中 ${reviewedEdges.size} 条已另行对照原文整理。`;
  new ResizeObserver(drawEdges).observe(canvas);
  document.fonts.ready.then(drawEdges);
  window.addEventListener("campus-graph-open", openGraph);
  if (!byId("graph-panel").hidden) openGraph();
})();
