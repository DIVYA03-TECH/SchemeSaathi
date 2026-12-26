from dataclasses import dataclass

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.models.opportunity import Opportunity
from app.models.opportunity_chunk import OpportunityChunk
from app.services.rag.chunker import chunk_document_text
from app.services.rag.embeddings import (
    embed_document_chunks,
    embed_query_text,
)


@dataclass
class RetrievedChunkResult:
    chunk: OpportunityChunk
    opportunity: Opportunity | None
    similarity_score: float


async def index_opportunity_chunks(
    db: Session,
    *,
    raw_text: str,
    source_url: str,
    source_id: int | None = None,
    opportunity: Opportunity | None = None,
) -> int:
    """
    Clean, chunk, embed, and store document chunks in PostgreSQL pgvector.
    Replaces previous chunks for the same opportunity or source_url cleanly.
    """
    chunks = chunk_document_text(raw_text)
    if not chunks:
        return 0

    vectors = await embed_document_chunks([c.content for c in chunks])
    if len(vectors) != len(chunks):
        return 0

    if opportunity is not None:
        db.execute(
            delete(OpportunityChunk).where(
                OpportunityChunk.opportunity_id == opportunity.id
            )
        )
    else:
        db.execute(
            delete(OpportunityChunk).where(
                OpportunityChunk.source_url == source_url,
                OpportunityChunk.opportunity_id.is_(None),
            )
        )

    metadata = {
        "title": opportunity.name if opportunity else None,
        "organization": opportunity.organization if opportunity else None,
        "application_url": opportunity.application_url if opportunity else None,
        "last_verified_at": (
            opportunity.last_verified_at.isoformat()
            if opportunity and opportunity.last_verified_at
            else None
        ),
    }

    for chunk, vector in zip(chunks, vectors, strict=True):
        db.add(
            OpportunityChunk(
                opportunity_id=opportunity.id if opportunity else None,
                source_id=source_id,
                chunk_index=chunk.index,
                content=chunk.content,
                content_hash=chunk.content_hash,
                opportunity_type=(
                    opportunity.opportunity_type if opportunity else None
                ),
                state=opportunity.state if opportunity else None,
                source_url=source_url,
                chunk_metadata=metadata,
                embedding=vector,
            )
        )

    db.commit()
    return len(chunks)


async def semantic_search_chunks(
    db: Session,
    *,
    query_text: str,
    opportunity_type: str | None = None,
    state: str | None = None,
    include_unverified: bool = False,
    limit: int = 24,
) -> list[RetrievedChunkResult]:
    """
    Convert user query into an embedding and retrieve top semantically
    relevant chunks from PostgreSQL pgvector using cosine similarity.
    """
    query_vector = await embed_query_text(query_text)
    distance_expr = OpportunityChunk.embedding.cosine_distance(query_vector)

    stmt = (
        select(OpportunityChunk, Opportunity, distance_expr.label("distance"))
        .outerjoin(
            Opportunity, OpportunityChunk.opportunity_id == Opportunity.id
        )
    )

    if not include_unverified:
        stmt = stmt.where(
            Opportunity.id.is_not(None),
            Opportunity.verification_status == "Verified",
        )

    if opportunity_type is not None:
        stmt = stmt.where(
            or_(
                OpportunityChunk.opportunity_type == opportunity_type,
                Opportunity.opportunity_type == opportunity_type,
            )
        )

    if state:
        stmt = stmt.where(
            or_(
                OpportunityChunk.state == "All India",
                OpportunityChunk.state.ilike(state),
                Opportunity.state == "All India",
                Opportunity.state.ilike(state),
            )
        )

    rows = db.execute(stmt.order_by(distance_expr.asc()).limit(limit)).all()

    results: list[RetrievedChunkResult] = []
    for chunk, opp, distance in rows:
        similarity = max(0.0, min(1.0, 1.0 - float(distance)))
        results.append(
            RetrievedChunkResult(
                chunk=chunk,
                opportunity=opp,
                similarity_score=round(similarity, 4),
            )
        )
    return results
