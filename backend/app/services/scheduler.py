import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.connection import SessionLocal
from app.models.source import Source
from app.services.extraction.ingestion_pipeline import (
    get_source_lock,
    run_url_extraction,
)
from app.services.opportunity_service import expire_past_deadline_opportunities
from app.services.source_registry import seed_default_sources

logger = logging.getLogger("isip.scheduler")


class ScheduledIngestionManager:
    def __init__(self) -> None:
        self._task: asyncio.Task[None] | None = None
        self._stop_event = asyncio.Event()
        self.running: bool = False
        self.last_tick_at: datetime | None = None
        self.last_summary: dict[str, int | str] | None = None

    async def start(self) -> None:
        settings = get_settings()
        if not settings.sync_scheduler_enabled or not settings.database_url.strip():
            logger.info("Scheduled ingestion disabled or DATABASE_URL unset.")
            return
        if self._task is not None and not self._task.done():
            return
        self._stop_event.clear()
        self.running = True
        self._task = asyncio.create_task(self._loop(), name="isip-ingestion-scheduler")

    async def stop(self) -> None:
        self.running = False
        self._stop_event.set()
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    async def _loop(self) -> None:
        settings = get_settings()
        interval = max(30, settings.sync_check_interval_seconds)

        # Ensure baseline official sources exist on startup
        try:
            with SessionLocal() as db:
                seed_default_sources(db)
        except Exception as exc:
            logger.warning("Could not seed default sources on startup: %s", exc)

        while not self._stop_event.is_set():
            try:
                await self.run_due_sources_once(force_all=False)
            except Exception as exc:
                logger.exception("Scheduled sync tick failed: %s", exc)

            try:
                await asyncio.wait_for(self._stop_event.wait(), timeout=interval)
            except asyncio.TimeoutError:
                continue

    async def run_due_sources_once(
        self,
        *,
        db: Session | None = None,
        force_all: bool = False,
    ) -> dict[str, int | str]:
        owns_session = db is None
        session = db if db is not None else SessionLocal()
        now_utc = datetime.now(timezone.utc)
        attempted = 0
        succeeded = 0
        skipped_locked = 0
        failed = 0
        expired_count = 0

        try:
            expired_count = expire_past_deadline_opportunities(session)
            active_sources = list(
                session.scalars(
                    select(Source)
                    .where(
                        Source.active.is_(True),
                        Source.last_sync_status != "access_restricted",
                    )
                    .order_by(Source.id.asc())
                ).all()
            )

            for src in active_sources:
                if not force_all and src.last_fetched_at is not None:
                    due_at = src.last_fetched_at + timedelta(
                        minutes=src.sync_interval_minutes or 1440
                    )
                    if now_utc < due_at:
                        continue

                lock = get_source_lock(src.id)
                if lock.locked():
                    skipped_locked += 1
                    continue

                attempted += 1
                try:
                    await run_url_extraction(
                        session,
                        source_id=src.id,
                        source_url=src.source_url,
                        source_name=src.name,
                        government_level=src.government_level,
                        state=src.state,
                        use_playwright=False,
                        trigger_type="scheduled" if not force_all else "manual",
                    )
                    succeeded += 1
                except Exception as exc:
                    failed += 1
                    logger.warning("Sync failed for source %s (%s): %s", src.id, src.name, exc)

            summary: dict[str, int | str] = {
                "attempted": attempted,
                "succeeded": succeeded,
                "skipped_locked": skipped_locked,
                "failed": failed,
                "expired_marked": expired_count,
                "checked_at": now_utc.isoformat(),
            }
            self.last_tick_at = now_utc
            self.last_summary = summary
            return summary
        finally:
            if owns_session:
                session.close()

    def get_status(self) -> dict[str, object]:
        settings = get_settings()
        return {
            "enabled": settings.sync_scheduler_enabled,
            "running": self.running,
            "check_interval_seconds": settings.sync_check_interval_seconds,
            "last_tick_at": (
                self.last_tick_at.isoformat() if self.last_tick_at else None
            ),
            "last_summary": self.last_summary,
        }


scheduler_manager = ScheduledIngestionManager()
