"""Phase 14: source sync registry, verification workflow, and audit trail

Revision ID: 20261208_0001
Revises:
Create Date: 2026-12-08 09:30:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "20261208_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _has_table(inspector: sa.Inspector, table_name: str) -> bool:
    return table_name in inspector.get_table_names()


def _has_column(inspector: sa.Inspector, table_name: str, column_name: str) -> bool:
    return any(col["name"] == column_name for col in inspector.get_columns(table_name))


def _has_index(inspector: sa.Inspector, table_name: str, index_name: str) -> bool:
    return any(idx["name"] == index_name for idx in inspector.get_indexes(table_name))


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    # 1. Sources table enhancements
    if _has_table(inspector, "sources"):
        source_columns = [
            ("category", sa.Column("category", sa.String(length=50), nullable=False, server_default="all")),
            ("last_sync_status", sa.Column("last_sync_status", sa.String(length=40), nullable=False, server_default="never_synced")),
            ("opportunities_discovered", sa.Column("opportunities_discovered", sa.Integer(), nullable=False, server_default="0")),
            ("records_updated", sa.Column("records_updated", sa.Integer(), nullable=False, server_default="0")),
            ("last_error_message", sa.Column("last_error_message", sa.Text(), nullable=True)),
            ("sync_interval_minutes", sa.Column("sync_interval_minutes", sa.Integer(), nullable=False, server_default="1440")),
            ("updated_at", sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now())),
        ]
        for col_name, col_def in source_columns:
            if not _has_column(inspector, "sources", col_name):
                op.add_column("sources", col_def)

        if not _has_index(inspector, "sources", "ix_sources_category_active"):
            op.create_index("ix_sources_category_active", "sources", ["category", "active"])
        if not _has_index(inspector, "sources", "ix_sources_last_sync_status"):
            op.create_index("ix_sources_last_sync_status", "sources", ["last_sync_status"])

    # 2. Opportunities table verification workflow columns
    if _has_table(inspector, "opportunities"):
        opp_columns = [
            ("verification_status", sa.Column("verification_status", sa.String(length=30), nullable=False, server_default="Pending Review")),
            ("reviewed_by", sa.Column("reviewed_by", sa.String(length=120), nullable=True)),
            ("reviewed_at", sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True)),
            ("source_published_at", sa.Column("source_published_at", sa.Date(), nullable=True)),
            ("expiry_checked_at", sa.Column("expiry_checked_at", sa.DateTime(timezone=True), nullable=True)),
        ]
        for col_name, col_def in opp_columns:
            if not _has_column(inspector, "opportunities", col_name):
                op.add_column("opportunities", col_def)

        # Preserve existing verified records that already passed manual review
        op.execute(
            """
            UPDATE opportunities
            SET verification_status = CASE
                WHEN status = 'closed' THEN 'Expired'
                WHEN needs_manual_review = FALSE AND last_verified_at IS NOT NULL THEN 'Verified'
                ELSE 'Pending Review'
            END
            WHERE verification_status = 'Pending Review'
            """
        )

        if not _has_index(inspector, "opportunities", "ix_opportunities_verification_status"):
            op.create_index(
                "ix_opportunities_verification_status",
                "opportunities",
                ["verification_status", "status"],
            )

    # 3. Extraction jobs trigger type
    if _has_table(inspector, "extraction_jobs"):
        if not _has_column(inspector, "extraction_jobs", "trigger_type"):
            op.add_column(
                "extraction_jobs",
                sa.Column("trigger_type", sa.String(length=30), nullable=False, server_default="manual"),
            )

    # 4. Opportunity audit trail table
    if not _has_table(inspector, "opportunity_audit_logs"):
        json_type = sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql")
        op.create_table(
            "opportunity_audit_logs",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column(
                "opportunity_id",
                sa.Integer(),
                sa.ForeignKey("opportunities.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("action", sa.String(length=50), nullable=False),
            sa.Column("actor", sa.String(length=120), nullable=False, server_default="system"),
            sa.Column("previous_status", sa.String(length=40), nullable=True),
            sa.Column("new_status", sa.String(length=40), nullable=True),
            sa.Column("changed_fields", json_type, nullable=True),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.func.now(),
            ),
        )
        op.create_index(
            "ix_opportunity_audit_logs_opportunity_id",
            "opportunity_audit_logs",
            ["opportunity_id"],
        )
        op.create_index(
            "ix_opportunity_audit_logs_opp_created",
            "opportunity_audit_logs",
            ["opportunity_id", "created_at"],
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if _has_table(inspector, "opportunity_audit_logs"):
        op.drop_table("opportunity_audit_logs")

    if _has_table(inspector, "extraction_jobs") and _has_column(inspector, "extraction_jobs", "trigger_type"):
        op.drop_column("extraction_jobs", "trigger_type")

    if _has_table(inspector, "opportunities"):
        if _has_index(inspector, "opportunities", "ix_opportunities_verification_status"):
            op.drop_index("ix_opportunities_verification_status", table_name="opportunities")
        for col_name in ("expiry_checked_at", "source_published_at", "reviewed_at", "reviewed_by", "verification_status"):
            if _has_column(inspector, "opportunities", col_name):
                op.drop_column("opportunities", col_name)

    if _has_table(inspector, "sources"):
        for idx_name in ("ix_sources_last_sync_status", "ix_sources_category_active"):
            if _has_index(inspector, "sources", idx_name):
                op.drop_index(idx_name, table_name="sources")
        for col_name in (
            "updated_at",
            "sync_interval_minutes",
            "last_error_message",
            "records_updated",
            "opportunities_discovered",
            "last_sync_status",
            "category",
        ):
            if _has_column(inspector, "sources", col_name):
                op.drop_column("sources", col_name)
