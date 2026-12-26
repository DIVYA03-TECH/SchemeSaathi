from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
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
    from app.models.opportunity_audit_log import OpportunityAuditLog
    from app.models.opportunity_chunk import OpportunityChunk
    from app.models.source import Source


class Opportunity(Base):
    __tablename__ = "opportunities"
    __table_args__ = (
        UniqueConstraint(
            "name",
            "organization",
            "application_url",
            name="uq_opportunity_name_org_url",
        ),
        Index(
            "ix_opportunities_type_status_state",
            "opportunity_type",
            "status",
            "state",
        ),
        Index(
            "ix_opportunities_deadline_status",
            "application_deadline",
            "status",
        ),
        Index(
            "ix_opportunities_verification_status",
            "verification_status",
            "status",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    source_id: Mapped[int | None] = mapped_column(
        ForeignKey("sources.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    name: Mapped[str] = mapped_column(String(300), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    opportunity_type: Mapped[str] = mapped_column(
        String(40), nullable=False, index=True
    )
    government_level: Mapped[str] = mapped_column(
        String(50), nullable=False, default="central", index=True
    )
    state: Mapped[str] = mapped_column(
        String(100), nullable=False, default="All India", index=True
    )
    organization: Mapped[str] = mapped_column(String(255), nullable=False)
    department: Mapped[str | None] = mapped_column(String(255), nullable=True)

    eligibility: Mapped[str] = mapped_column(Text, nullable=False)
    age_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    age_max: Mapped[int | None] = mapped_column(Integer, nullable=True)
    qualification: Mapped[str | None] = mapped_column(
        String(200), nullable=True
    )
    academic_year: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )
    branch: Mapped[str | None] = mapped_column(String(200), nullable=True)
    minimum_cgpa: Mapped[float | None] = mapped_column(Float, nullable=True)
    income_limit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    category_eligibility: Mapped[list[str] | None] = mapped_column(
        JSON().with_variant(JSONB, "postgresql"), nullable=True
    )
    gender_eligibility: Mapped[str | None] = mapped_column(
        String(60), nullable=True
    )
    disability_eligibility: Mapped[str | None] = mapped_column(
        String(120), nullable=True
    )

    benefits: Mapped[str | None] = mapped_column(Text, nullable=True)
    stipend: Mapped[str | None] = mapped_column(String(150), nullable=True)
    location: Mapped[str | None] = mapped_column(String(200), nullable=True)
    mode: Mapped[str | None] = mapped_column(
        String(40), nullable=True, index=True
    )

    application_start_date: Mapped[date | None] = mapped_column(
        Date, nullable=True
    )
    application_deadline: Mapped[date | None] = mapped_column(
        Date, nullable=True, index=True
    )
    application_process: Mapped[list[str] | None] = mapped_column(
        JSON().with_variant(JSONB, "postgresql"), nullable=True
    )
    required_documents: Mapped[list[str] | None] = mapped_column(
        JSON().with_variant(JSONB, "postgresql"), nullable=True
    )
    application_url: Mapped[str] = mapped_column(String(500), nullable=False)
    source_url: Mapped[str] = mapped_column(String(500), nullable=False)

    status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="unknown", index=True
    )
    verification_status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="Pending Review", index=True
    )
    needs_manual_review: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, index=True
    )
    confidence_score: Mapped[float | None] = mapped_column(
        Float, nullable=True
    )
    review_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    source_published_at: Mapped[date | None] = mapped_column(
        Date, nullable=True
    )
    expiry_checked_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    last_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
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

    source: Mapped["Source | None"] = relationship(
        "Source", back_populates="opportunities"
    )
    chunks: Mapped[list["OpportunityChunk"]] = relationship(
        "OpportunityChunk",
        back_populates="opportunity",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    audit_logs: Mapped[list["OpportunityAuditLog"]] = relationship(
        "OpportunityAuditLog",
        back_populates="opportunity",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
