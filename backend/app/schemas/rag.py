from datetime import datetime
from pydantic import AliasChoices, BaseModel, ConfigDict, Field

from app.schemas.opportunity import (
    EligibilityLabel,
    OpportunityOut,
)
from app.schemas.user_profile import OpportunityTypeFilter, UserProfileSchema


class SourceCitation(BaseModel):
    opportunity_id: int | None
    title: str
    source_url: str
    official_application_url: str
    chunk_excerpt: str
    similarity_score: float = Field(ge=0.0, le=1.0)
    last_verified_at: datetime | None = None


class RagOpportunityRecommendation(BaseModel):
    opportunity: OpportunityOut
    eligibility_status: EligibilityLabel
    eligibility_validated: bool
    validated_conditions: list[str] = Field(default_factory=list)
    match_score: float = Field(ge=0.0, le=100.0)
    semantic_similarity: float | None = Field(default=None, ge=0.0, le=1.0)
    matching_explanation: str
    citations: list[SourceCitation] = Field(default_factory=list)


class SemanticSearchRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    query: str = Field(min_length=3, max_length=600)
    opportunity_type: OpportunityTypeFilter = Field(
        default="all",
        validation_alias=AliasChoices("opportunity_type", "opportunityType"),
    )
    state: str | None = Field(default=None, max_length=100)
    user_profile: UserProfileSchema | None = Field(
        default=None,
        validation_alias=AliasChoices("user_profile", "profile"),
    )
    top_k: int = Field(default=10, ge=1, le=12)


class SemanticSearchResponse(BaseModel):
    query: str
    answer: str
    opportunities: list[RagOpportunityRecommendation] = Field(
        default_factory=list
    )
    total: int = 0
    citations: list[SourceCitation] = Field(default_factory=list)
    retrieved_chunks_count: int = 0
