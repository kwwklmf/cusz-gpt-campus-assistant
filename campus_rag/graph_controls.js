(() => {
  const storageKey = 'cusz:graph-expansion';
  const defaultThreshold = 500;
  const maxThreshold = 10000;
  let enabled = false;
  let threshold = defaultThreshold;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    enabled = saved?.enabled === true;
    if (Number.isInteger(saved?.threshold) && saved.threshold >= 0 && saved.threshold <= maxThreshold) {
      threshold = saved.threshold;
    }
  } catch {
    // The controls still work when browser storage is unavailable.
  }

  // The bundled LightRAG UI uses XMLHttpRequest for graph queries.
  const openRequest = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...options) {
    if (enabled && method === 'GET' && typeof url === 'string' && url.includes('/graphs?')) {
      const graphUrl = new URL(url, document.baseURI);
      const label = graphUrl.searchParams.get('label');
      if (graphUrl.origin === location.origin && graphUrl.pathname === '/graphs' && label && label !== '*') {
        graphUrl.searchParams.set('neighbor_threshold', threshold);
        url = graphUrl.href;
      }
    }
    return openRequest.call(this, method, url, ...options);
  };

  const controls = document.createElement('div');
  controls.className = 'flex flex-col gap-2 border-t pt-2';
  controls.innerHTML = `
    <label class="flex items-center gap-2 text-sm font-medium">
      <input type="checkbox" role="switch" style="accent-color: var(--primary)">
      <span></span>
    </label>
    <div class="flex items-center justify-between gap-2 text-sm">
      <label for="cusz-neighbor-threshold"></label>
      <input type="number" min="0" max="${maxThreshold}" step="1"
        class="h-6 w-16 min-w-0 rounded border bg-background px-1 text-right disabled:opacity-50">
    </div>
    <input id="cusz-neighbor-threshold" type="range" min="0" max="${maxThreshold}" step="1"
      class="w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
      style="accent-color: var(--primary)">
  `;
  const toggle = controls.querySelector('[role="switch"]');
  const slider = controls.querySelector('input[type="range"]');
  const number = controls.querySelector('input[type="number"]');

  function syncControls() {
    toggle.checked = enabled;
    slider.disabled = number.disabled = !enabled;
    slider.value = number.value = threshold;
  }

  function applyControls(value) {
    const next = Number.isFinite(value) ? Math.max(0, Math.min(maxThreshold, Math.round(value))) : threshold;
    const refresh = toggle.checked !== enabled || (enabled && next !== threshold);
    enabled = toggle.checked;
    threshold = next;
    syncControls();
    try {
      localStorage.setItem(storageKey, JSON.stringify({ enabled, threshold }));
    } catch {
      // Keep the current settings in memory for this page.
    }
    if (refresh) {
      const graphTab = document.querySelector('[role="tabpanel"][id$="-content-knowledge-graph"]');
      if (graphTab?.querySelector('[role="combobox"]')?.textContent.trim() !== '*') {
        graphTab?.querySelector('svg.lucide-refresh-cw')?.closest('button')?.click();
      }
    }
  }

  toggle.addEventListener('change', () => applyControls(threshold));
  slider.addEventListener('input', () => { number.value = slider.value; });
  slider.addEventListener('change', () => applyControls(slider.valueAsNumber));
  number.addEventListener('change', () => applyControls(number.valueAsNumber));
  number.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') number.blur();
  });

  // LightRAG mounts the settings popover only while it is open.
  const observer = new MutationObserver(() => {
    if (controls.isConnected) return;
    const popover = document.getElementById('edge-size-min')?.closest('[role="dialog"]');
    const settings = popover?.firstElementChild;
    if (!settings) return;

    let language = navigator.language;
    try {
      language = JSON.parse(localStorage.getItem('settings-storage'))?.state?.language ?? language;
    } catch {
      // Fall back to the browser language.
    }
    const zh = language.toLowerCase().startsWith('zh');
    controls.querySelector('label span').textContent = zh ? '限制大节点展开' : 'Limit hub expansion';
    controls.querySelector('label[for]').textContent = zh ? '邻居数阈值' : 'Neighbor threshold';
    number.setAttribute('aria-label', zh ? '邻居数阈值数值' : 'Neighbor threshold value');
    syncControls();
    settings.insertBefore(controls, settings.lastElementChild);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
