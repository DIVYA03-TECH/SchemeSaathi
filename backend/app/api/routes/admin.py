from fastapi import APIRouter, Depends, File, Form, HTTPException, Path, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import verify_admin_auth
from app.database.connection import get_db
from app.models.extraction_job import ExtractionJob
from app.models.opportunity import Opportunity
from app.schemas.extraction import (
    AuditLogOut,
    CatalogIngestionRequest,
    CatalogIngestionResponse,
    ExtractUrlRequest,
    ExtractionExecutionResponse,
    ExtractionJobResponse,
    OpportunityReviewUpdateRequest,
    SourceCreateRequest,
    SourceListResponse,
    SourceResponse,
    SourceUpdateRequest,
    VerifyOpportunityRequest,
)
from app.schemas.opportunity import OpportunityOut, PaginatedOpportunitiesResponse
from app.services.extraction.ingestion_pipeline import (
    run_pdf_extraction,
    run_url_extraction,
)
from app.services.opportunity_service import (
    apply_verification_decision,
    expire_past_deadline_opportunities,
    get_opportunity_audit_logs,
    query_opportunities,
    update_opportunity_review_fields,
)
from app.services.scheduler import scheduler_manager
from app.services.source_registry import (
    OFFICIAL_SOURCE_CATALOG,
    get_source_or_404,
    list_registered_sources,
    register_source,
    seed_default_sources,
    update_source,
)

router = APIRouter(
    prefix="/admin",
    tags=["Admin Extraction & Verification"],
    dependencies=[Depends(verify_admin_auth)],
)


@router.post(
    "/sources",
    response_model=SourceResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register Official Source",
    description="Register a verified government website, PDF, feed, or API source for extraction.",
)
def create_source(
    payload: SourceCreateRequest,
    db: Session = Depends(get_db),
) -> SourceResponse:
    source = register_source(db, payload)
    return SourceResponse.model_validate(source)


@router.post(
    "/sources/seed",
    response_model=list[SourceResponse],
    summary="Seed Official Government Portal Presets",
    description="Ensures core official Indian portals (NSP, AICTE, myScheme, NCS, Apprenticeship India, India.gov.in) exist in the registry.",
)
def seed_sources(db: Session = Depends(get_db)) -> list[SourceResponse]:
    seed_default_sources(db)
    registered = list_registered_sources(db)
    return [SourceResponse.model_validate(item) for item in registered]


@router.get(
    "/sources",
    response_model=SourceListResponse,
    summary="List Sources & Official Catalog",
    description="List registered database sources alongside official Indian government portal presets.",
)
def get_sources(db: Session = Depends(get_db)) -> SourceListResponse:
    registered = list_registered_sources(db)
    return SourceListResponse(
        registered_sources=[
            SourceResponse.model_validate(item) for item in registered
        ],
        official_catalog_presets=OFFICIAL_SOURCE_CATALOG,
    )


@router.patch(
    "/sources/{source_id}",
    response_model=SourceResponse,
    summary="Update Official Source Configuration",
    description="Update active flag, sync interval, URL, category, or source type for a registered source.",
)
def patch_source(
    payload: SourceUpdateRequest,
    source_id: int = Path(ge=1),
    db: Session = Depends(get_db),
) -> SourceResponse:
    updated = update_source(db, source_id, payload)
    return SourceResponse.model_validate(updated)


@router.post(
    "/sources/{source_id}/sync",
    response_model=ExtractionExecutionResponse,
    summary="Sync Registered Source Now",
    description="Manually trigger extraction, duplicate detection, and review queueing for a registered source.",
)
async def sync_registered_source(
    source_id: int = Path(ge=1),
    use_playwright: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> ExtractionExecutionResponse:
    source = get_source_or_404(db, source_id)
    if not source.active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Source '{source.name}' is currently inactive. Enable it before syncing.",
        )

    return await run_url_extraction(
        db,
        source_id=source.id,
        source_url=source.source_url,
        source_name=source.name,
        government_level=source.government_level,
        state=source.state,
        use_playwright=use_playwright,
        trigger_type="manual",
    )


@router.post(
    "/sync-all",
    summary="Sync All Active Sources",
    description="Runs scheduled sync pass immediately across all active non-restricted sources and marks expired opportunities.",
)
async def sync_all_active_sources(
    db: Session = Depends(get_db),
) -> dict[str, int | str]:
    return await scheduler_manager.run_due_sources_once(db=db, force_all=True)


@router.get(
    "/scheduler/status",
    summary="Get Scheduled Ingestion Status",
    description="Inspect background scheduler state, check interval, and latest run metrics.",
)
def get_scheduler_status() -> dict[str, object]:
    return scheduler_manager.get_status()


@router.post(
    "/extract",
    response_model=ExtractionExecutionResponse,
    summary="Extract Opportunities from Official URL",
    description="Fetch webpage/PDF from an official source, extract structured JSON with Gemini, and persist validated records.",
)
async def extract_from_url(
    payload: ExtractUrlRequest,
    db: Session = Depends(get_db),
) -> ExtractionExecutionResponse:
    if payload.source_id is None and not payload.source_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide either source_id or source_url.",
        )

    return await run_url_extraction(
        db,
        source_id=payload.source_id,
        source_url=payload.source_url,
        source_name=payload.source_name,
        government_level=payload.government_level,
        state=payload.state,
        use_playwright=payload.use_playwright,
    )


@router.post(
    "/extract-pdf",
    response_model=ExtractionExecutionResponse,
    summary="Extract Opportunities from Uploaded Official PDF",
    description="Extract text from an official PDF notification using PyMuPDF, structure via Gemini, and persist to PostgreSQL.",
)
async def extract_from_pdf(
    file: UploadFile = File(...),
    source_id: int | None = Form(default=None),
    source_url: str | None = Form(default=None),
    source_name: str | None = Form(default=None),
    government_level: str = Form(default="central"),
    state: str | None = Form(default=None),
    db: Session = Depends(get_db),
) -> ExtractionExecutionResponse:
    if source_id is None and not source_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide either source_id or the official source_url of the PDF.",
        )

    pdf_bytes = await file.read()
    return await run_pdf_extraction(
        db,
        pdf_bytes=pdf_bytes,
        source_id=source_id,
        source_url=source_url,
        source_name=source_name or file.filename,
        government_level=government_level,
        state=state,
    )


@router.get(
    "/extraction-history",
    response_model=list[ExtractionJobResponse],
    summary="List Extraction Job History",
    description="Retrieve recent extraction runs, record counts, and status logs.",
)
def get_extraction_history(
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[ExtractionJobResponse]:
    jobs = db.scalars(
        select(ExtractionJob)
        .order_by(ExtractionJob.started_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return [ExtractionJobResponse.model_validate(job) for job in jobs]


@router.get(
    "/opportunities",
    response_model=PaginatedOpportunitiesResponse,
    summary="List Admin Opportunities Across All Verification Statuses",
    description="Inspect Discovered, Pending Review, Verified, Rejected, and Expired records.",
)
def list_admin_opportunities(
    verification_status: str | None = Query(default=None, max_length=40),
    opportunity_type: str | None = Query(default=None, max_length=40),
    source_id: int | None = Query(default=None, ge=1),
    search: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> PaginatedOpportunitiesResponse:
    expire_past_deadline_opportunities(db)
    return query_opportunities(
        db,
        opportunity_type=opportunity_type,
        verification_status=verification_status,
        source_id=source_id,
        search=search,
        include_unverified=True,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/review-required",
    response_model=list[OpportunityOut],
    summary="List Records Flagged for Manual Review",
    description="List extracted opportunities awaiting verification (Discovered or Pending Review).",
)
def get_review_required(
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[OpportunityOut]:
    rows = db.scalars(
        select(Opportunity)
        .where(
            Opportunity.verification_status.in_(["Discovered", "Pending Review"])
            | Opportunity.needs_manual_review.is_(True)
        )
        .order_by(Opportunity.updated_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return [OpportunityOut.model_validate(row) for row in rows]


@router.patch(
    "/opportunities/{opportunity_id}",
    response_model=OpportunityOut,
    summary="Edit Extracted Opportunity Fields Before Approval",
    description="Allows admin reviewers to correct or complete extracted fields with full audit trail logging.",
)
def edit_opportunity_for_review(
    payload: OpportunityReviewUpdateRequest,
    opportunity_id: int = Path(ge=1),
    db: Session = Depends(get_db),
) -> OpportunityOut:
    return update_opportunity_review_fields(
        db, opportunity_id, payload, actor="admin"
    )


@router.post(
    "/opportunities/{opportunity_id}/verify",
    response_model=OpportunityOut,
    summary="Approve, Reject, or Expire Opportunity Record",
    description="Updates verification_status (Verified, Rejected, Expired, Pending Review) and records audit history.",
)
def verify_opportunity(
    opportunity_id: int = Path(ge=1),
    payload: VerifyOpportunityRequest | None = None,
    db: Session = Depends(get_db),
) -> OpportunityOut:
    return apply_verification_decision(
        db, opportunity_id, payload, actor="admin"
    )


@router.get(
    "/opportunities/{opportunity_id}/audit",
    response_model=list[AuditLogOut],
    summary="Get Opportunity Audit Trail",
    description="Retrieve change and verification history for an opportunity record.",
)
def get_audit_history(
    opportunity_id: int = Path(ge=1),
    db: Session = Depends(get_db),
) -> list[AuditLogOut]:
    return get_opportunity_audit_logs(db, opportunity_id)


@router.post(
    "/ingest-catalog",
    response_model=CatalogIngestionResponse,
    summary="Batch Ingest Official Government Portal Catalog",
    description="Runs URL extraction across official Indian government portals (NSP, AICTE, India.gov.in, etc.).",
)
async def ingest_official_catalog(
    payload: CatalogIngestionRequest | None = None,
    db: Session = Depends(get_db),
) -> CatalogIngestionResponse:
    req = payload or CatalogIngestionRequest()
    selected_keys = set(req.portal_keys) if req.portal_keys else None
    portals = [
        p
        for p in OFFICIAL_SOURCE_CATALOG
        if (selected_keys is None or p.key in selected_keys)
        and (selected_keys is not None or p.access_status != "access_restricted")
    ]

    succeeded = 0
    total_created = 0
    total_updated = 0
    errors: list[str] = []

    for portal in portals:
        try:
            res = await run_url_extraction(
                db,
                source_id=None,
                source_url=portal.source_url,
                source_name=portal.name,
                government_level=portal.government_level,
                state=portal.state,
                use_playwright=req.use_playwright,
            )
            succeeded += 1
            total_created += res.job.records_created
            total_updated += res.job.records_updated
        except Exception as exc:
            errors.append(f"{portal.key}: {exc}")

    return CatalogIngestionResponse(
        portals_attempted=len(portals),
        portals_succeeded=succeeded,
        total_created=total_created,
        total_updated=total_updated,
        errors=errors,
    )
