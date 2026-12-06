"use strict";

(() => {
  const {nodes, edges, sources, entries} = campusGraph;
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
    const {edge} = incident.get(currentId)[selectedIndex];
    edgeSelect.value = String(selectedIndex);
    byId("graph-description").textContent = edge.description;
    const links = edge.urls.map(url => {
      const link = element("a", sourceByUrl.get(url).title);
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      return link;
    });
    byId("graph-sources").replaceChildren(...links);
  }

  function renderNeighbors() {
    const neighbors = incident.get(currentId);
    const start = pageIndex * pageSize;
    const shown = neighbors.slice(start, start + pageSize);
    const left = byId("graph-left");
    const right = byId("graph-right");
    left.replaceChildren();
    right.replaceChildren();
    canvas.style.setProperty("--neighbor-count", String(shown.length));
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
  byId("graph-scope").textContent = `选自 36 页校园资料的试点图谱 · ${nodes.length} 个实体 · ${edges.length} 条关系 · ${sources.length} 份校方来源`;
  new ResizeObserver(drawEdges).observe(canvas);
  document.fonts.ready.then(drawEdges);
  window.addEventListener("campus-graph-open", openGraph);
  if (!byId("graph-panel").hidden) openGraph();
})();
