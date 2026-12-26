from datetime import datetime

from sqlalchemy import DateTime, Float, Integer, JSON, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database.connection import Base


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    state: Mapped[str | None] = mapped_column(
        String(100), nullable=True, index=True
    )
    gender: Mapped[str | None] = mapped_column(String(50), nullable=True)
    qualification: Mapped[str | None] = mapped_column(
        String(120), nullable=True
    )
    academic_year: Mapped[str | None] = mapped_column(
        String(80), nullable=True
    )
    branch: Mapped[str | None] = mapped_column(String(150), nullable=True)
    cgpa: Mapped[float | None] = mapped_column(Float, nullable=True)
    category: Mapped[str | None] = mapped_column(String(40), nullable=True)
    family_income: Mapped[str | None] = mapped_column(
        String(80), nullable=True
    )
    disability_status: Mapped[str | None] = mapped_column(
        String(80), nullable=True
    )
    skills: Mapped[list[str] | None] = mapped_column(
        JSON().with_variant(JSONB, "postgresql"), nullable=True
    )
    experience: Mapped[str | None] = mapped_column(String(80), nullable=True)
    interests: Mapped[list[str] | None] = mapped_column(
        JSON().with_variant(JSONB, "postgresql"), nullable=True
    )
    preferred_location: Mapped[str | None] = mapped_column(
        String(150), nullable=True
    )
    preferred_mode: Mapped[str | None] = mapped_column(
        String(40), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
