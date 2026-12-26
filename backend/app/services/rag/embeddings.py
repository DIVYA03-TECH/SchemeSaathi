import asyncio

from fastapi import HTTPException, status
from google import genai
from google.genai import types

from app.core.config import get_settings


def _get_client() -> genai.Client:
    settings = get_settings()
    if not settings.gemini_api_key.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="GEMINI_API_KEY is not configured in backend/.env.",
        )
    return genai.Client(api_key=settings.gemini_api_key.strip())


async def _embed_with_retry(
    contents: list[str], *, task_type: str
) -> list[list[float]]:
    settings = get_settings()
    client = _get_client()

    last_error: Exception | None = None
    for attempt in range(settings.extraction_max_retries):
        try:
            result = await asyncio.to_thread(
                client.models.embed_content,
                model=settings.gemini_embedding_model,
                contents=contents,
                config=types.EmbedContentConfig(
                    task_type=task_type,
                    output_dimensionality=settings.embedding_dimension,
                ),
            )
            embeddings = result.embeddings or []
            return [list(item.values) for item in embeddings]
        except Exception as exc:
            last_error = exc
            if attempt < settings.extraction_max_retries - 1:
                await asyncio.sleep(2**attempt)
                continue

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"Gemini embedding generation failed: {last_error}",
    )


async def embed_document_chunks(texts: list[str]) -> list[list[float]]:
    """Generate RETRIEVAL_DOCUMENT embeddings in batches of 20."""
    if not texts:
        return []

    vectors: list[list[float]] = []
    batch_size = 20
    for start in range(0, len(texts), batch_size):
        batch = texts[start : start + batch_size]
        batch_vectors = await _embed_with_retry(
            batch, task_type="RETRIEVAL_DOCUMENT"
        )
        vectors.extend(batch_vectors)
    return vectors


async def embed_query_text(query: str) -> list[float]:
    """Generate a single RETRIEVAL_QUERY embedding vector."""
    vectors = await _embed_with_retry([query], task_type="RETRIEVAL_QUERY")
    if not vectors:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini returned an empty embedding vector for the query.",
        )
    return vectors[0]
