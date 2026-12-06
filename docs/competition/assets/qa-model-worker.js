import * as ort from "../vendor/onnxruntime-web-1.22.0/ort.wasm.min.mjs";

const modelRoot = new URL("../models/campus-reader-v1/", import.meta.url);
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = new URL("../vendor/onnxruntime-web-1.22.0/", import.meta.url).href;
ort.env.logLevel = "error";
let reader;
let vocabulary;
let queue = Promise.resolve();
const pending = new Set();

function progress(id, phase, loaded = 0, total = 0) {
  postMessage({id, progress: {phase, loaded, total}});
}

async function loadReader(id) {
  if (reader) return;
  progress(id, "loading");
  const [model, vocab] = await Promise.all(["reader.onnx", "vocab.txt"].map(name =>
    fetch(new URL(name, modelRoot), {cache: "force-cache"})));
  if (!model.ok || !vocab.ok) throw new Error("模型文件加载失败，请检查网络后重试。");
  vocabulary = new Map((await vocab.text()).trimEnd().split(/\r?\n/).map((word, index) => [word, index]));
  const total = 16252638;
  const stream = model.body?.getReader();
  let buffer;
  if (stream) {
    buffer = new Uint8Array(total);
    let loaded = 0;
    let notified = 0;
    while (true) {
      const {done, value} = await stream.read();
      if (done) break;
      buffer.set(value, loaded);
      loaded += value.length;
      if (loaded - notified >= 262144 || loaded === total) {
        progress(id, "loading", loaded, total);
        notified = loaded;
      }
    }
    if (loaded !== total) throw new Error("模型文件下载不完整，请重试。");
  } else {
    buffer = new Uint8Array(await model.arrayBuffer());
  }
  progress(id, "initializing", buffer.length, total);
  reader = await ort.InferenceSession.create(buffer, {executionProviders: ["wasm"], graphOptimizationLevel: "all"});
}

// BERT BasicTokenizer + greedy WordPiece, retaining UTF-16 offsets into the
// original source. The checkpoint's tokenizer is BertTokenizer, not ALBERT's
// default SentencePiece tokenizer.
function tokenize(text) {
  const result = [];
  let word = [];
  const unknown = vocabulary.get("[UNK]");
  function splitWord() {
    if (!word.length) return;
    const output = [];
    let start = 0;
    while (start < word.length && word.length <= 100) {
      let end = word.length;
      let id;
      while (end > start) {
        const piece = word.slice(start, end).map(c => c.value).join("");
        id = vocabulary.get((start ? "##" : "") + piece);
        if (id !== undefined) break;
        end--;
      }
      if (id === undefined) break;
      output.push({id, start: word[start].start, end: word[end - 1].end});
      start = end;
    }
    if (start === word.length) result.push(...output);
    else result.push({id: unknown, start: word[0].start, end: word[word.length - 1].end});
    word = [];
  }
  let offset = 0;
  for (const char of text) {
    const start = offset;
    offset += char.length;
    if (/\s/u.test(char)) {splitWord(); continue;}
    if (/[\p{Cc}\p{Cf}\uFFFD]/u.test(char)) continue;
    const isolated = /[\p{Script=Han}\p{P}!-\/:-@\[-`{-~]/u.test(char);
    if (isolated) splitWord();
    for (const value of char.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "")) {
      word.push({value, start, end: offset});
    }
    if (isolated) splitWord();
  }
  splitWord();
  return result;
}

async function readWindow(questionIds, tokens, passage) {
  const first = questionIds.length + 2;
  const ids = Int32Array.from([
    vocabulary.get("[CLS]"), ...questionIds, vocabulary.get("[SEP]"),
    ...tokens.map(token => token.id), vocabulary.get("[SEP]"),
  ]);
  const types = new Int32Array(ids.length);
  types.fill(1, first);
  const dims = [1, ids.length];
  const inputs = {
    input_ids: new ort.Tensor("int32", ids, dims),
    token_type_ids: new ort.Tensor("int32", types, dims),
  };
  let outputs;
  try {
    outputs = await reader.run(inputs);
    const starts = outputs.start_logits.data;
    const ends = outputs.end_logits.data;
    let score = -Infinity;
    let left;
    let right;
    for (let i = 0; i < tokens.length; i++) {
      for (let j = i; j < Math.min(i + 55, tokens.length); j++) {
        const value = starts[first + i] + ends[first + j];
        if (value > score) {score = value; left = i; right = j;}
      }
    }
    if (left === undefined) return null;
    const start = tokens[left].start;
    const end = tokens[right].end;
    return {text: passage.slice(start, end), start, end, score, margin: score - starts[0] - ends[0]};
  } finally {
    Object.values(inputs).forEach(tensor => tensor.dispose());
    if (outputs) Object.values(outputs).forEach(tensor => tensor.dispose());
  }
}

async function extract({id, question, passage}) {
  if (!pending.has(id)) return;
  await loadReader(id);
  const questionIds = tokenize(question).slice(0, 64).map(token => token.id);
  const context = tokenize(passage);
  if (!questionIds.length || !context.length) return null;
  progress(id, "inferring");
  let best = null;
  // Split at 224 tokens with an overlap longer than any allowed answer.
  // This keeps CPU work bounded per model call even for long documents.
  for (let i = 0; i < context.length; i += 168) {
    if (!pending.has(id)) return null;
    const answer = await readWindow(questionIds, context.slice(i, i + 224), passage);
    if (answer && (!best || answer.margin > best.margin)) best = answer;
    if (i + 224 >= context.length) break;
  }
  return best;
}

self.onmessage = ({data}) => {
  if (data.cancel !== undefined) {pending.delete(data.cancel); return;}
  pending.add(data.id);
  queue = queue.then(async () => {
    try {
      const answer = await extract(data);
      if (pending.has(data.id)) postMessage({id: data.id, answer});
    } catch (error) {
      postMessage({id: data.id, error: error.message || "浏览器模型暂时不可用。"});
    } finally {
      pending.delete(data.id);
    }
  });
};
