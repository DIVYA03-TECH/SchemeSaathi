from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.opportunity import PaginatedOpportunitiesResponse
from app.services.opportunity_service import query_opportunities

router = APIRouter(tags=["Schemes"])


@router.get(
    "/schemes",
    response_model=PaginatedOpportunitiesResponse,
    summary="List Government Schemes",
    description="Retrieve government schemes from PostgreSQL with pagination and filters.",
)
def get_schemes(
    state: str | None = Query(default=None, max_length=100),
    government_level: str | None = Query(default=None, max_length=50),
    status: str | None = Query(default=None, max_length=40),
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> PaginatedOpportunitiesResponse:
    return query_opportunities(
        db,
        opportunity_type="scheme",
        state=state,
        government_level=government_level,
        status_filter=status,
        limit=limit,
        offset=offset,
    )
