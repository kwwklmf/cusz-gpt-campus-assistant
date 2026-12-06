/* Load the on-device reader only when somebody requests neural extraction. */
(() => {
  const workerURL = new URL("qa-model-worker.js", document.currentScript.src);
  const requests = new Map();
  let worker;
  let nextId = 0;

  function reset(error) {
    worker?.terminate();
    worker = undefined;
    for (const request of requests.values()) request.finish(error);
  }

  function startWorker() {
    if (worker) return worker;
    worker = new Worker(workerURL, {type: "module", name: "campus-qa-reader"});
    worker.addEventListener("message", ({data}) => {
      const request = requests.get(data.id);
      if (!request) return;
      if (data.progress) request.onProgress?.(data.progress);
      else request.finish(data.error ? new Error(data.error) : null, data.answer);
    });
    const instance = worker;
    instance.addEventListener("error", () => {
      if (worker === instance) reset(new Error("校园阅读模型未能启动，请重试。"));
    });
    return worker;
  }

  function extract(question, passage, {onProgress, signal} = {}) {
    if (typeof question !== "string" || typeof passage !== "string" ||
        !question.trim() || !passage.trim()) return Promise.resolve(null);
    if ((location.protocol !== "http:" && location.protocol !== "https:") ||
        !window.Worker || !window.WebAssembly) {
      return Promise.reject(new Error("请通过作品网址，使用支持 WebAssembly 的浏览器运行模型。"));
    }
    if (signal?.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
    return new Promise((resolve, reject) => {
      const instance = startWorker();
      const id = ++nextId;
      const finish = (error, result) => {
        signal?.removeEventListener("abort", cancel);
        requests.delete(id);
        if (error) reject(error);
        else resolve(result);
      };
      const cancel = () => {
        finish(new DOMException("Aborted", "AbortError"));
        if (!requests.size) reset(new Error("已取消"));
        else instance.postMessage({cancel: id});
      };
      requests.set(id, {finish, onProgress});
      signal?.addEventListener("abort", cancel, {once: true});
      try {
        instance.postMessage({id, question, passage});
      } catch (error) {
        finish(error);
      }
    });
  }

  window.campusAnswerModel = Object.freeze({extract});
})();
