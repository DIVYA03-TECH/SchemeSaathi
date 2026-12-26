import asyncio
import re
from datetime import date, datetime, timezone
from difflib import SequenceMatcher
from urllib.parse import urlparse

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.extraction_job import ExtractionJob
from app.models.opportunity import Opportunity
from app.models.opportunity_audit_log import OpportunityAuditLog
from app.models.source import Source
from app.schemas.extraction import (
    ExtractedOpportunitySchema,
    ExtractionExecutionResponse,
    ExtractionJobResponse,
)
from app.services.extraction.fetcher import (
    ExtractedDocumentContent,
    extract_pdf_bytes,
    fetch_source_content,
)
from app.services.extraction.gemini_extractor import (
    extract_opportunities_with_gemini,
)
from app.services.rag.vector_store import index_opportunity_chunks
from app.services.url_guard import validate_safe_public_url

# Prevent duplicate concurrent jobs for the same source ID
_source_locks: dict[int, asyncio.Lock] = {}


def get_source_lock(source_id: int) -> asyncio.Lock:
    lock = _source_locks.get(source_id)
    if lock is None:
        lock = asyncio.Lock()
        _source_locks[source_id] = lock
    return lock


def _is_valid_http_url(url: str | None) -> bool:
    if not url:
        return False
    parsed = urlparse(url.strip())
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)


def _normalize_text(value: str | None) -> str:
    if not value:
        return ""
    return re.sub(r"\s+", " ", value).strip().lower()


def _assess_manual_review(
    item: ExtractedOpportunitySchema,
    resolved_app_url: str,
) -> tuple[bool, str | None]:
    reasons: list[str] = []
    if item.confidence_score < 0.75:
        reasons.append(f"Low extraction confidence ({item.confidence_score:.2f}).")
    if item.application_deadline is None:
        reasons.append("No explicit application deadline found in source.")
    if item.application_status == "unknown":
        reasons.append("Application open/closed status could not be confirmed.")
    if not _is_valid_http_url(item.official_application_url):
        reasons.append(
            f"No dedicated application URL found; defaulted to source page ({resolved_app_url})."
        )
    if item.uncertainty_notes:
        reasons.append(item.uncertainty_notes)

    if reasons:
        return True, " ".join(reasons)
    return False, None


def _find_duplicate_opportunity(
    db: Session,
    item: ExtractedOpportunitySchema,
    resolved_app_url: str,
    resolved_source_url: str,
) -> Opportunity | None:
    norm_name = _normalize_text(item.name)
    norm_org = _normalize_text(item.organization)

    # 1. Exact normalized (name, organization)
    existing = db.scalar(
        select(Opportunity).where(
            func.lower(Opportunity.name) == item.name.strip().lower(),
            func.lower(Opportunity.organization) == item.organization.strip().lower(),
        )
    )
    if existing is not None:
        return existing

    # 2. Match by unique official application URL (when not just the root source page)
    if (
        _is_valid_http_url(item.official_application_url)
        and resolved_app_url != resolved_source_url
    ):
        by_app_url = db.scalar(
            select(Opportunity).where(
                func.lower(Opportunity.application_url) == resolved_app_url.lower()
            )
        )
        if by_app_url is not None:
            return by_app_url

    # 3. High-similarity title match within same organization or source URL
    candidates = db.scalars(
        select(Opportunity).where(
            (func.lower(Opportunity.organization) == norm_org)
            | (func.lower(Opportunity.source_url) == resolved_source_url.lower())
        )
    ).all()
    for cand in candidates:
        if SequenceMatcher(None, norm_name, _normalize_text(cand.name)).ratio() >= 0.90:
            return cand

    return None


def _determine_verification_status(
    *,
    existing_status: str | None,
    needs_review: bool,
    app_status: str,
    deadline: date | None,
) -> str:
    today = datetime.now(timezone.utc).date()
    if app_status == "closed" or (deadline is not None and deadline < today):
        return "Expired"
    if existing_status == "Rejected":
        return "Rejected"
    # Never automatically mark uncertain or poorly sourced records as Verified
    if needs_review:
        return "Pending Review"
    if existing_status == "Verified":
        return "Verified"
    return "Discovered"


def _upsert_opportunity(
    db: Session,
    item: ExtractedOpportunitySchema,
    source: Source,
) -> tuple[Opportunity, bool]:
    resolved_source_url = (
        item.source_url if _is_valid_http_url(item.source_url) else source.source_url
    )
    resolved_app_url = (
        item.official_application_url
        if _is_valid_http_url(item.official_application_url)
        else resolved_source_url
    )
    needs_review, review_notes = _assess_manual_review(item, resolved_app_url)
    now_utc = datetime.now(timezone.utc)
    state_value = item.state or source.state or "All India"

    existing = _find_duplicate_opportunity(
        db, item, resolved_app_url, resolved_source_url
    )

    if existing is not None:
        prev_status = existing.verification_status
        next_verification_status = _determine_verification_status(
            existing_status=prev_status,
            needs_review=needs_review,
            app_status=item.application_status,
            deadline=item.application_deadline,
        )

        watched_updates = {
            "description": item.description,
            "eligibility": item.eligibility,
            "benefits": item.benefits,
            "stipend": item.stipend,
            "application_deadline": item.application_deadline,
            "application_url": resolved_app_url,
            "status": item.application_status,
            "verification_status": next_verification_status,
        }
        changed_fields: dict[str, dict[str, str | None]] = {}
        for field_name, new_val in watched_updates.items():
            old_val = getattr(existing, field_name)
            if old_val != new_val:
                changed_fields[field_name] = {
                    "old": str(old_val) if old_val is not None else None,
                    "new": str(new_val) if new_val is not None else None,
                }

        existing.source_id = source.id
        existing.description = item.description
        existing.opportunity_type = item.opportunity_type
        existing.government_level = item.government_level
        existing.state = state_value
        existing.department = item.department
        existing.eligibility = item.eligibility
        existing.age_min = item.age_min
        existing.age_max = item.age_max
        existing.qualification = item.qualification
        existing.academic_year = item.academic_year
        existing.branch = item.branch
        existing.minimum_cgpa = item.minimum_cgpa
        existing.income_limit = item.income_limit
        existing.category_eligibility = item.category_eligibility
        existing.gender_eligibility = item.gender_eligibility
        existing.disability_eligibility = item.disability_eligibility
        existing.benefits = item.benefits
        existing.stipend = item.stipend
        existing.location = item.location
        existing.mode = item.mode
        existing.application_start_date = item.application_start_date
        existing.application_deadline = item.application_deadline
        existing.source_published_at = item.source_publication_date
        existing.application_process = item.application_process
        existing.required_documents = item.required_documents
        existing.application_url = resolved_app_url
        existing.source_url = resolved_source_url
        existing.status = item.application_status
        existing.verification_status = next_verification_status
        existing.needs_manual_review = needs_review
        existing.confidence_score = item.confidence_score
        existing.review_notes = review_notes
        existing.expiry_checked_at = now_utc
        if next_verification_status == "Verified":
            existing.last_verified_at = now_utc

        db.flush()
        if changed_fields:
            db.add(
                OpportunityAuditLog(
                    opportunity_id=existing.id,
                    action="updated_from_source",
                    actor="system",
                    previous_status=prev_status,
                    new_status=next_verification_status,
                    changed_fields=changed_fields,
                    notes=f"Updated during sync from {source.name}",
                )
            )
        return existing, False

    initial_verification_status = _determine_verification_status(
        existing_status=None,
        needs_review=needs_review,
        app_status=item.application_status,
        deadline=item.application_deadline,
    )

    created = Opportunity(
        source_id=source.id,
        name=item.name,
        description=item.description,
        opportunity_type=item.opportunity_type,
        government_level=item.government_level,
        state=state_value,
        organization=item.organization,
        department=item.department,
        eligibility=item.eligibility,
        age_min=item.age_min,
        age_max=item.age_max,
        qualification=item.qualification,
        academic_year=item.academic_year,
        branch=item.branch,
        minimum_cgpa=item.minimum_cgpa,
        income_limit=item.income_limit,
        category_eligibility=item.category_eligibility,
        gender_eligibility=item.gender_eligibility,
        disability_eligibility=item.disability_eligibility,
        benefits=item.benefits,
        stipend=item.stipend,
        location=item.location,
        mode=item.mode,
        application_start_date=item.application_start_date,
        application_deadline=item.application_deadline,
        source_published_at=item.source_publication_date,
        application_process=item.application_process,
        required_documents=item.required_documents,
        application_url=resolved_app_url,
        source_url=resolved_source_url,
        status=item.application_status,
        verification_status=initial_verification_status,
        needs_manual_review=needs_review,
        confidence_score=item.confidence_score,
        review_notes=review_notes,
        expiry_checked_at=now_utc,
        last_verified_at=None,
    )
    db.add(created)
    db.flush()
    db.add(
        OpportunityAuditLog(
            opportunity_id=created.id,
            action="created",
            actor="system",
            previous_status=None,
            new_status=initial_verification_status,
            changed_fields=None,
            notes=f"Discovered from source {source.name} ({resolved_source_url})",
        )
    )
    return created, True


def _resolve_or_create_source(
    db: Session,
    *,
    source_id: int | None,
    source_url: str | None,
    source_name: str | None,
    source_type: str,
    government_level: str,
    state: str | None,
) -> Source:
    if source_id is not None:
        source = db.get(Source, source_id)
        if source is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Source with id {source_id} was not found.",
            )
        return source

    if not source_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide either source_id or source_url.",
        )

    safe_url = validate_safe_public_url(source_url)
    existing = db.scalar(select(Source).where(Source.source_url == safe_url))
    if existing is not None:
        return existing

    new_source = Source(
        name=source_name or urlparse(safe_url).netloc,
        source_url=safe_url,
        source_type=source_type,
        government_level=government_level,
        state=state,
        active=True,
        last_sync_status="never_synced",
    )
    db.add(new_source)
    db.commit()
    db.refresh(new_source)
    return new_source


async def _run_pipeline_with_content(
    db: Session,
    *,
    source: Source,
    content: ExtractedDocumentContent,
    trigger_type: str = "manual",
) -> ExtractionExecutionResponse:
    job = ExtractionJob(
        source_id=source.id,
        status="running",
        trigger_type=trigger_type,
        started_at=datetime.now(timezone.utc),
    )
    source.last_sync_status = "running"
    source.last_error_message = None
    db.add(job)
    db.commit()
    db.refresh(job)

    opportunity_ids: list[int] = []
    flagged_count = 0

    try:
        extracted_items = await extract_opportunities_with_gemini(
            cleaned_text=content.cleaned_text,
            source_url=content.source_url,
            discovered_links=content.discovered_links,
            default_government_level=source.government_level,
            default_state=source.state,
        )

        created_count = 0
        updated_count = 0
        created_records: list[Opportunity] = []

        for item in extracted_items:
            with db.begin_nested():
                record, is_new = _upsert_opportunity(db, item, source)
                db.flush()
                opportunity_ids.append(record.id)
                created_records.append(record)
                if record.verification_status in {"Pending Review", "Discovered"}:
                    flagged_count += 1
                if is_new:
                    created_count += 1
                else:
                    updated_count += 1

        now_utc = datetime.now(timezone.utc)
        source.last_fetched_at = now_utc
        source.last_sync_status = "completed"
        source.opportunities_discovered = len(extracted_items)
        source.records_updated = updated_count
        source.last_error_message = None

        job.status = "completed"
        job.records_extracted = len(extracted_items)
        job.records_created = created_count
        job.records_updated = updated_count
        job.completed_at = now_utc
        db.commit()
        db.refresh(job)

        for record in created_records:
            try:
                await index_opportunity_chunks(
                    db,
                    raw_text=content.cleaned_text,
                    source_url=record.source_url,
                    source_id=source.id,
                    opportunity=record,
                )
            except Exception:
                pass

        return ExtractionExecutionResponse(
            job=ExtractionJobResponse.model_validate(job),
            opportunity_ids=opportunity_ids,
            flagged_for_review_count=flagged_count,
            message=(
                f"Extraction completed via {content.extraction_method}: "
                f"{created_count} created, {updated_count} updated, "
                f"{flagged_count} awaiting review/verification."
            ),
        )

    except Exception as exc:
        db.rollback()
        err_msg = (
            exc.detail if isinstance(exc, HTTPException) else str(exc)
        )[:1000]
        is_restricted = (
            isinstance(exc, HTTPException)
            and exc.status_code == status.HTTP_403_FORBIDDEN
        )
        source_row = db.get(Source, source.id)
        if source_row is not None:
            source_row.last_sync_status = (
                "access_restricted" if is_restricted else "failed"
            )
            source_row.last_error_message = err_msg
        job.status = "failed"
        job.error_message = err_msg
        job.completed_at = datetime.now(timezone.utc)
        db.add(job)
        db.commit()
        raise


async def run_url_extraction(
    db: Session,
    *,
    source_id: int | None,
    source_url: str | None,
    source_name: str | None,
    government_level: str,
    state: str | None,
    use_playwright: bool,
    trigger_type: str = "manual",
) -> ExtractionExecutionResponse:
    source = _resolve_or_create_source(
        db,
        source_id=source_id,
        source_url=source_url,
        source_name=source_name,
        source_type="webpage",
        government_level=government_level,
        state=state,
    )
    lock = get_source_lock(source.id)
    if lock.locked():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A sync job is already running for source '{source.name}'.",
        )

    async with lock:
        try:
            content = await fetch_source_content(
                source.source_url, use_playwright=use_playwright
            )
        except Exception as exc:
            err_msg = (
                exc.detail if isinstance(exc, HTTPException) else str(exc)
            )[:1000]
            is_restricted = (
                isinstance(exc, HTTPException)
                and exc.status_code == status.HTTP_403_FORBIDDEN
            )
            source.last_sync_status = (
                "access_restricted" if is_restricted else "failed"
            )
            source.last_error_message = err_msg
            failed_job = ExtractionJob(
                source_id=source.id,
                status="failed",
                trigger_type=trigger_type,
                error_message=err_msg,
                started_at=datetime.now(timezone.utc),
                completed_at=datetime.now(timezone.utc),
            )
            db.add(failed_job)
            db.commit()
            raise

        return await _run_pipeline_with_content(
            db, source=source, content=content, trigger_type=trigger_type
        )


async def run_pdf_extraction(
    db: Session,
    *,
    pdf_bytes: bytes,
    source_id: int | None,
    source_url: str | None,
    source_name: str | None,
    government_level: str,
    state: str | None,
    trigger_type: str = "manual",
) -> ExtractionExecutionResponse:
    source = _resolve_or_create_source(
        db,
        source_id=source_id,
        source_url=source_url,
        source_name=source_name,
        source_type="PDF",
        government_level=government_level,
        state=state,
    )
    lock = get_source_lock(source.id)
    if lock.locked():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A sync job is already running for source '{source.name}'.",
        )

    async with lock:
        content = extract_pdf_bytes(pdf_bytes, source.source_url)
        return await _run_pipeline_with_content(
            db, source=source, content=content, trigger_type=trigger_type
        )
