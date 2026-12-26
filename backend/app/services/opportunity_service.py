from datetime import date, datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.opportunity import Opportunity
from app.models.opportunity_audit_log import OpportunityAuditLog
from app.schemas.extraction import (
    AuditLogOut,
    OpportunityReviewUpdateRequest,
    VerifyOpportunityRequest,
)
from app.schemas.opportunity import (
    OpportunityCreate,
    OpportunityOut,
    PaginatedOpportunitiesResponse,
)


def expire_past_deadline_opportunities(db: Session) -> int:
    """Mark verified or pending opportunities with past deadlines as Expired."""
    now_utc = datetime.now(timezone.utc)
    today = now_utc.date()
    stale_rows = list(
        db.scalars(
            select(Opportunity).where(
                Opportunity.application_deadline.is_not(None),
                Opportunity.application_deadline < today,
                Opportunity.verification_status.not_in(["Expired", "Rejected"]),
            )
        ).all()
    )
    if not stale_rows:
        return 0

    for row in stale_rows:
        prev_status = row.verification_status
        row.verification_status = "Expired"
        row.status = "closed"
        row.expiry_checked_at = now_utc
        db.add(
            OpportunityAuditLog(
                opportunity_id=row.id,
                action="marked_expired",
                actor="system",
                previous_status=prev_status,
                new_status="Expired",
                changed_fields={
                    "verification_status": {"old": prev_status, "new": "Expired"},
                    "status": {"old": row.status, "new": "closed"},
                },
                notes=f"Application deadline {row.application_deadline} passed.",
            )
        )
    db.commit()
    return len(stale_rows)


def query_opportunities(
    db: Session,
    *,
    opportunity_type: str | None = None,
    state: str | None = None,
    government_level: str | None = None,
    mode: str | None = None,
    status_filter: str | None = None,
    verification_status: str | None = None,
    source_id: int | None = None,
    search: str | None = None,
    include_unverified: bool = False,
    limit: int = 20,
    offset: int = 0,
) -> PaginatedOpportunitiesResponse:
    stmt = select(Opportunity)
    count_stmt = select(func.count()).select_from(Opportunity)
    today = datetime.now(timezone.utc).date()

    conditions: list[Any] = []
    if not include_unverified:
        conditions.append(Opportunity.verification_status == "Verified")
        conditions.append(
            or_(
                Opportunity.application_deadline.is_(None),
                Opportunity.application_deadline >= today,
            )
        )
    elif verification_status:
        conditions.append(Opportunity.verification_status == verification_status)

    if source_id is not None:
        conditions.append(Opportunity.source_id == source_id)
    if opportunity_type:
        conditions.append(Opportunity.opportunity_type == opportunity_type)
    if state:
        conditions.append(
            or_(
                func.lower(Opportunity.state) == state.lower(),
                func.lower(Opportunity.state) == "all india",
            )
        )
    if government_level:
        conditions.append(
            func.lower(Opportunity.government_level) == government_level.lower()
        )
    if mode:
        conditions.append(func.lower(Opportunity.mode) == mode.lower())
    if status_filter:
        conditions.append(
            func.lower(Opportunity.status) == status_filter.lower()
        )
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        conditions.append(
            or_(
                Opportunity.name.ilike(pattern),
                Opportunity.organization.ilike(pattern),
                Opportunity.state.ilike(pattern),
                Opportunity.description.ilike(pattern),
                Opportunity.source_url.ilike(pattern),
                Opportunity.application_url.ilike(pattern),
            )
        )

    if conditions:
        stmt = stmt.where(*conditions)
        count_stmt = count_stmt.where(*conditions)

    total = db.scalar(count_stmt) or 0
    rows = db.scalars(
        stmt.order_by(
            Opportunity.application_deadline.asc().nullslast(),
            Opportunity.updated_at.desc(),
        )
        .limit(limit)
        .offset(offset)
    ).all()

    return PaginatedOpportunitiesResponse(
        items=[OpportunityOut.model_validate(row) for row in rows],
        total=total,
        limit=limit,
        offset=offset,
    )


def get_opportunity_by_id(db: Session, opportunity_id: int) -> OpportunityOut:
    row = db.get(Opportunity, opportunity_id)
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Opportunity with id {opportunity_id} was not found.",
        )
    return OpportunityOut.model_validate(row)


def create_opportunity(
    db: Session, payload: OpportunityCreate
) -> OpportunityOut:
    record = Opportunity(**payload.model_dump())
    db.add(record)
    try:
        db.commit()
        db.refresh(record)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An opportunity with the same name, organization, and application URL already exists.",
        ) from exc
    return OpportunityOut.model_validate(record)


def update_opportunity_review_fields(
    db: Session,
    opportunity_id: int,
    payload: OpportunityReviewUpdateRequest,
    *,
    actor: str = "admin",
) -> OpportunityOut:
    opp = db.get(Opportunity, opportunity_id)
    if opp is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Opportunity {opportunity_id} was not found.",
        )

    updates = payload.model_dump(exclude_unset=True)
    changed_fields: dict[str, dict[str, Any]] = {}
    for field_name, new_val in updates.items():
        old_val = getattr(opp, field_name)
        if old_val != new_val:
            changed_fields[field_name] = {
                "old": old_val.isoformat() if isinstance(old_val, date) else old_val,
                "new": new_val.isoformat() if isinstance(new_val, date) else new_val,
            }
            setattr(opp, field_name, new_val)

    opp.reviewed_by = actor
    opp.reviewed_at = datetime.now(timezone.utc)

    if changed_fields:
        db.add(
            OpportunityAuditLog(
                opportunity_id=opp.id,
                action="edited_fields",
                actor=actor,
                previous_status=opp.verification_status,
                new_status=opp.verification_status,
                changed_fields=changed_fields,
                notes=payload.review_notes,
            )
        )

    try:
        db.commit()
        db.refresh(opp)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Updating these fields conflicts with an existing opportunity record.",
        ) from exc

    return OpportunityOut.model_validate(opp)


def apply_verification_decision(
    db: Session,
    opportunity_id: int,
    payload: VerifyOpportunityRequest | None,
    *,
    actor: str = "admin",
) -> OpportunityOut:
    opp = db.get(Opportunity, opportunity_id)
    if opp is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Opportunity {opportunity_id} was not found.",
        )

    prev_status = opp.verification_status
    if payload and payload.verification_status:
        target_status = payload.verification_status
    else:
        approved = True if payload is None else payload.approved
        target_status = "Verified" if approved else "Pending Review"

    now_utc = datetime.now(timezone.utc)
    opp.verification_status = target_status
    opp.needs_manual_review = target_status in {"Pending Review", "Discovered"}
    opp.reviewed_by = actor
    opp.reviewed_at = now_utc

    if target_status == "Verified":
        opp.last_verified_at = now_utc
        if opp.status == "closed":
            opp.status = "open"
    elif target_status == "Expired":
        opp.status = "closed"
        opp.expiry_checked_at = now_utc

    if payload and payload.review_notes is not None:
        opp.review_notes = payload.review_notes

    action_map = {
        "Verified": "approved",
        "Rejected": "rejected",
        "Expired": "marked_expired",
        "Pending Review": "moved_to_review",
        "Discovered": "moved_to_discovered",
    }

    db.add(
        OpportunityAuditLog(
            opportunity_id=opp.id,
            action=action_map.get(target_status, "status_changed"),
            actor=actor,
            previous_status=prev_status,
            new_status=target_status,
            changed_fields={
                "verification_status": {"old": prev_status, "new": target_status}
            },
            notes=payload.review_notes if payload else None,
        )
    )

    db.commit()
    db.refresh(opp)
    return OpportunityOut.model_validate(opp)


def get_opportunity_audit_logs(
    db: Session, opportunity_id: int
) -> list[AuditLogOut]:
    opp = db.get(Opportunity, opportunity_id)
    if opp is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Opportunity {opportunity_id} was not found.",
        )
    rows = db.scalars(
        select(OpportunityAuditLog)
        .where(OpportunityAuditLog.opportunity_id == opportunity_id)
        .order_by(OpportunityAuditLog.created_at.desc())
    ).all()
    return [AuditLogOut.model_validate(row) for row in rows]
