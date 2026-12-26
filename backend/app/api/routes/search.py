from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.rag import SemanticSearchRequest, SemanticSearchResponse
from app.services.rag.rag_service import run_rag_retrieval

router = APIRouter(prefix="/search", tags=["RAG Search"])


@router.post(
    "/semantic",
    response_model=SemanticSearchResponse,
    summary="Semantic RAG Search Across Official Opportunities",
    description=(
        "Embeds natural-language query/profile via Gemini embedding model, "
        "retrieves pgvector chunks, enforces backend eligibility rules, and "
        "returns grounded explanations with official citations."
    ),
)
async def semantic_search(
    payload: SemanticSearchRequest,
    db: Session = Depends(get_db),
) -> SemanticSearchResponse:
    return await run_rag_retrieval(db, payload)
