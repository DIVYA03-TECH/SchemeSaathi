from datetime import datetime
from typing import TYPE_CHECKING

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base

if TYPE_CHECKING:
    from app.models.opportunity import Opportunity


class OpportunityChunk(Base):
    __tablename__ = "opportunity_chunks"
    __table_args__ = (
        UniqueConstraint(
            "source_url",
            "chunk_index",
            "content_hash",
            name="uq_chunk_source_index_hash",
        ),
        Index(
            "ix_opportunity_chunks_type_state",
            "opportunity_type",
            "state",
        ),
        Index(
            "ix_opportunity_chunks_embedding_hnsw",
            "embedding",
            postgresql_using="hnsw",
            postgresql_with={"m": 16, "ef_construction": 64},
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    opportunity_id: Mapped[int | None] = mapped_column(
        ForeignKey("opportunities.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    source_id: Mapped[int | None] = mapped_column(
        ForeignKey("sources.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    content_hash: Mapped[str] = mapped_column(
        String(64), nullable=False, index=True
    )
    opportunity_type: Mapped[str | None] = mapped_column(
        String(40), nullable=True, index=True
    )
    state: Mapped[str | None] = mapped_column(
        String(100), nullable=True, index=True
    )
    source_url: Mapped[str] = mapped_column(String(500), nullable=False)
    chunk_metadata: Mapped[dict | None] = mapped_column(
        JSON().with_variant(JSONB, "postgresql"), nullable=True
    )
    embedding: Mapped[list[float]] = mapped_column(
        Vector(768), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    opportunity: Mapped["Opportunity | None"] = relationship(
        "Opportunity", back_populates="chunks"
    )
