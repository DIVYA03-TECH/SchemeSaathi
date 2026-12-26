from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Index, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base

if TYPE_CHECKING:
    from app.models.extraction_job import ExtractionJob
    from app.models.opportunity import Opportunity


class Source(Base):
    __tablename__ = "sources"
    __table_args__ = (
        Index("ix_sources_gov_level_state", "government_level", "state"),
        Index("ix_sources_category_active", "category", "active"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    source_url: Mapped[str] = mapped_column(
        String(500), nullable=False, unique=True
    )
    category: Mapped[str] = mapped_column(
        String(50), nullable=False, default="all", index=True
    )
    source_type: Mapped[str] = mapped_column(
        String(30), nullable=False, default="webpage"
    )
    government_level: Mapped[str] = mapped_column(
        String(50), nullable=False, default="central"
    )
    state: Mapped[str | None] = mapped_column(
        String(100), nullable=True, index=True
    )
    last_fetched_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_sync_status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="never_synced", index=True
    )
    opportunities_discovered: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0
    )
    records_updated: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0
    )
    last_error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    sync_interval_minutes: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1440
    )
    active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    opportunities: Mapped[list["Opportunity"]] = relationship(
        "Opportunity",
        back_populates="source",
        passive_deletes=True,
    )
    extraction_jobs: Mapped[list["ExtractionJob"]] = relationship(
        "ExtractionJob",
        back_populates="source",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
