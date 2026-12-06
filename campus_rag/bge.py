"""Serve a local BGE-M3 checkpoint as an OpenAI-compatible dense embedder."""

import argparse
from pathlib import Path
from threading import Lock

MODEL = "BAAI/bge-m3"
TOKEN_LIMIT = 8192


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-dir", type=Path, required=True)
    parser.add_argument("--port", type=int, required=True)
    args = parser.parse_args()

    from fastapi import FastAPI, HTTPException
    from pydantic import BaseModel
    import torch
    from transformers import AutoModel, AutoTokenizer
    import uvicorn

    class EmbeddingRequest(BaseModel):
        model: str
        input: str | list[str]
        encoding_format: str = "float"

    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.float16 if device == "cuda" else torch.float32
    tokenizer = AutoTokenizer.from_pretrained(args.model_dir, local_files_only=True)
    model = AutoModel.from_pretrained(
        args.model_dir, local_files_only=True, torch_dtype=dtype
    ).eval().to(device)
    if model.config.hidden_size != 1024:
        raise ValueError("Expected the 1024-dimensional BGE-M3 checkpoint")

    app = FastAPI()
    encode_lock = Lock()

    @app.get("/health")
    def health():
        return {"model": MODEL, "dimensions": model.config.hidden_size}

    @app.post("/v1/embeddings")
    def embeddings(request: EmbeddingRequest):
        if request.model != MODEL or request.encoding_format != "float":
            raise HTTPException(400, "Use BAAI/bge-m3 with float encoding")
        texts = [request.input] if isinstance(request.input, str) else request.input
        if not texts:
            raise HTTPException(400, "Input is empty")
        data = []
        tokens = 0
        with encode_lock, torch.inference_mode():
            for offset in range(0, len(texts), 8):
                batch = tokenizer(
                    texts[offset:offset + 8], return_tensors="pt",
                    padding=True, truncation=True, max_length=TOKEN_LIMIT,
                ).to(device)
                tokens += int(batch.attention_mask.sum().item())
                pooled = model(**batch).last_hidden_state[:, 0].float()
                vectors = torch.nn.functional.normalize(pooled, dim=1).cpu().tolist()
                data.extend(
                    {"object": "embedding", "index": offset + i, "embedding": value}
                    for i, value in enumerate(vectors)
                )
        return {
            "object": "list", "model": MODEL, "data": data,
            "usage": {"prompt_tokens": tokens, "total_tokens": tokens},
        }

    uvicorn.run(app, host="127.0.0.1", port=args.port, access_log=False)


if __name__ == "__main__":
    main()
