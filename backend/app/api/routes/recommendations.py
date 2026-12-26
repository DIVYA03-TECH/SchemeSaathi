from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.opportunity import (
    RecommendationExplainRequest,
    RecommendationRequest,
    RecommendationResponse,
    RecommendedOpportunityOut,
)
from app.schemas.user_profile import OpportunityTypeFilter
from app.services.recommendation_service import (
    explain_single_opportunity,
    generate_recommendations,
    generate_recommendations_for_profile_id,
)

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])


@router.post(
    "",
    response_model=RecommendationResponse,
    summary="Get Personalized Opportunity Recommendations",
    description=(
        "Retrieves official opportunities via PostgreSQL + RAG semantic search, "
        "runs mandatory backend eligibility rules, ranks top 10-12 matches, "
        "and generates grounded Gemini match explanations."
    ),
)
async def recommend_opportunities(
    payload: RecommendationRequest,
    db: Session = Depends(get_db),
) -> RecommendationResponse:
    return await generate_recommendations(db, payload)


@router.post(
    "/explain",
    response_model=RecommendedOpportunityOut,
    summary="Explain Recommendation Match & Missing Requirements",
    description="Generate a grounded explanation and eligibility summary for a specific opportunity.",
)
async def explain_recommendation(
    payload: RecommendationExplainRequest,
    db: Session = Depends(get_db),
) -> RecommendedOpportunityOut:
    return await explain_single_opportunity(db, payload)


@router.get(
    "/{profile_id}",
    response_model=RecommendationResponse,
    summary="Get Recommendations for Saved Profile ID",
    description="Load a persisted UserProfile by ID and return ranked top 10-12 recommendations.",
)
async def get_recommendations_by_profile(
    profile_id: int = Path(ge=1),
    opportunity_type: OpportunityTypeFilter = Query(default="all"),
    include_ineligible: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> RecommendationResponse:
    return await generate_recommendations_for_profile_id(
        db,
        profile_id=profile_id,
        opportunity_type=opportunity_type,
        include_ineligible=include_ineligible,
    )
