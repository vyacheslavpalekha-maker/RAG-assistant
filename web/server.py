"""
Веб-сервер для RAG ассистента (API mode).
"""

import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent.parent
ASSISTANT_API_DIR = BASE_DIR / "assistant_api"
STATIC_DIR = Path(__file__).resolve().parent / "static"

load_dotenv(BASE_DIR / ".env")
sys.path.insert(0, str(ASSISTANT_API_DIR))
os.chdir(ASSISTANT_API_DIR)

from rag_pipeline import RAGPipeline  # noqa: E402

pipeline: Optional[RAGPipeline] = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global pipeline
    if not os.getenv("OPENAI_API_KEY"):
        raise RuntimeError("OPENAI_API_KEY не установлен в .env")
    pipeline = RAGPipeline(
        collection_name="api_rag_collection",
        cache_db_path="api_rag_cache.db",
        data_file="data/docs.txt",
        model="gpt-4o-mini",
    )
    yield


app = FastAPI(title="RAG Ассистент", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)


class ChatResponse(BaseModel):
    query: str
    answer: str
    from_cache: bool
    model: Optional[str] = None
    cached_at: Optional[str] = None
    context_preview: List[str] = []


def _extract_context_preview(result: Dict[str, Any], limit: int = 2) -> List[str]:
    context_docs = result.get("context_docs") or []
    previews: List[str] = []

    for doc in context_docs[:limit]:
        if isinstance(doc, dict):
            text = doc.get("text", "")
        else:
            text = str(doc)
        if len(text) > 180:
            text = text[:180] + "..."
        previews.append(text)

    return previews


@app.get("/")
async def index():
    return FileResponse(STATIC_DIR / "index.html")


@app.post("/api/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    if pipeline is None:
        raise HTTPException(status_code=503, detail="RAG pipeline не инициализирован")

    question = request.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Вопрос не может быть пустым")

    try:
        result = pipeline.query(question)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Ошибка обработки запроса: {exc}") from exc

    return ChatResponse(
        query=result["query"],
        answer=result["answer"],
        from_cache=result.get("from_cache", False),
        model=result.get("model"),
        cached_at=result.get("cached_at"),
        context_preview=_extract_context_preview(result),
    )


@app.get("/api/stats")
async def stats():
    if pipeline is None:
        raise HTTPException(status_code=503, detail="RAG pipeline не инициализирован")
    return pipeline.get_stats()
