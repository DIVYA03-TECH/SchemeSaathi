from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.opportunity import PaginatedOpportunitiesResponse
from app.services.opportunity_service import query_opportunities

router = APIRouter(tags=["Internships"])


@router.get(
    "/internships",
    response_model=PaginatedOpportunitiesResponse,
    summary="List Internships",
    description="Retrieve internships from PostgreSQL with pagination and filters.",
)
def get_internships(
    state: str | None = Query(default=None, max_length=100),
    mode: str | None = Query(default=None, max_length=40),
    government_level: str | None = Query(default=None, max_length=50),
    status: str | None = Query(default=None, max_length=40),
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> PaginatedOpportunitiesResponse:
    return query_opportunities(
        db,
        opportunity_type="internship",
        state=state,
        government_level=government_level,
        mode=mode,
        status_filter=status,
        limit=limit,
        offset=offset,
    )
