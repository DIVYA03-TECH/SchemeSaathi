from fastapi import APIRouter, Depends, HTTPException, Path, Query, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.user_profile import UserProfile
from app.schemas.opportunity import (
    OpportunityCreate,
    OpportunityEligibilityResponse,
    OpportunityOut,
    PaginatedOpportunitiesResponse,
)
from app.schemas.user_profile import UserProfileSchema
from app.services.opportunity_service import (
    create_opportunity,
    get_opportunity_by_id,
    query_opportunities,
)
from app.services.recommendation_service import (
    _profile_model_to_schema,
    check_opportunity_eligibility,
)

router = APIRouter(prefix="/opportunities", tags=["Opportunities"])


@router.get(
    "",
    response_model=PaginatedOpportunitiesResponse,
    summary="List Opportunities",
    description="Query opportunities across all types with filtering and pagination.",
)
def list_opportunities(
    opportunity_type: str | None = Query(default=None, max_length=40),
    state: str | None = Query(default=None, max_length=100),
    government_level: str | None = Query(default=None, max_length=50),
    mode: str | None = Query(default=None, max_length=40),
    status_filter: str | None = Query(default=None, alias="status", max_length=40),
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> PaginatedOpportunitiesResponse:
    return query_opportunities(
        db,
        opportunity_type=opportunity_type,
        state=state,
        government_level=government_level,
        mode=mode,
        status_filter=status_filter,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/{opportunity_id}",
    response_model=OpportunityOut,
    summary="Get Opportunity Details",
    description="Retrieve a single opportunity record by ID from PostgreSQL.",
)
def get_opportunity_detail(
    opportunity_id: int = Path(ge=1),
    db: Session = Depends(get_db),
) -> OpportunityOut:
    return get_opportunity_by_id(db, opportunity_id)


@router.get(
    "/{opportunity_id}/eligibility",
    response_model=OpportunityEligibilityResponse,
    summary="Evaluate Eligibility for an Opportunity",
    description="Evaluate rule-based eligibility and match score using either profile_id or profile query parameters.",
)
def get_opportunity_eligibility(
    opportunity_id: int = Path(ge=1),
    profile_id: int | None = Query(default=None, ge=1),
    age: int | None = Query(default=None, ge=14, le=99),
    state: str = Query(default="", max_length=100),
    gender: str = Query(default="", max_length=50),
    qualification: str = Query(default="", max_length=120),
    academic_year: str = Query(default="", max_length=80),
    branch: str = Query(default="", max_length=150),
    cgpa: float | None = Query(default=None, ge=0.0, le=100.0),
    category: str = Query(default="", max_length=40),
    family_income: str = Query(default="", max_length=80),
    disability_status: str = Query(default="", max_length=80),
    preferred_location: str = Query(default="", max_length=150),
    preferred_mode: str = Query(default="", max_length=40),
    db: Session = Depends(get_db),
) -> OpportunityEligibilityResponse:
    if profile_id is not None:
        profile_row = db.get(UserProfile, profile_id)
        if profile_row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User profile {profile_id} was not found.",
            )
        profile_schema = _profile_model_to_schema(profile_row)
    else:
        profile_schema = UserProfileSchema(
            age=age,
            state=state,
            gender=gender,
            qualification=qualification,
            academic_year=academic_year,
            branch=branch,
            cgpa=cgpa,
            category=category,
            family_income=family_income,
            disability_status=disability_status,
            preferred_location=preferred_location,
            preferred_mode=preferred_mode,
        )

    return check_opportunity_eligibility(
        db,
        opportunity_id=opportunity_id,
        profile=profile_schema,
    )


@router.post(
    "",
    response_model=OpportunityOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create Opportunity Record",
    description="Persist a verified opportunity record into PostgreSQL.",
)
def add_opportunity(
    payload: OpportunityCreate,
    db: Session = Depends(get_db),
) -> OpportunityOut:
    return create_opportunity(db, payload)
