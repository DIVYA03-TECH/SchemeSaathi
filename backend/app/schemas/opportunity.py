from datetime import date, datetime
from typing import Literal
from urllib.parse import urlparse

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_validator

from app.schemas.user_profile import OpportunityTypeFilter, UserProfileSchema

OpportunityKind = Literal[
    "internship",
    "scheme",
    "scholarship",
    "apprenticeship",
    "fellowship",
]
GovernmentLevel = Literal[
    "central",
    "state",
    "UT",
    "private organization",
]
OpportunityStatus = Literal[
    "open",
    "closing_soon",
    "closed",
    "upcoming",
    "unknown",
]
EligibilityLabel = Literal["Eligible", "Possibly Eligible", "Not Eligible"]


def _validate_http_url(value: str) -> str:
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("URL must be a valid http:// or https:// address.")
    return value


class OpportunityCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    source_id: int | None = None
    name: str = Field(min_length=3, max_length=300)
    description: str = Field(min_length=10)
    opportunity_type: OpportunityKind
    government_level: GovernmentLevel = "central"
    state: str = Field(default="All India", max_length=100)
    organization: str = Field(min_length=2, max_length=255)
    department: str | None = Field(default=None, max_length=255)

    eligibility: str = Field(min_length=5)
    age_min: int | None = Field(default=None, ge=0, le=100)
    age_max: int | None = Field(default=None, ge=0, le=100)
    qualification: str | None = Field(default=None, max_length=200)
    academic_year: str | None = Field(default=None, max_length=100)
    branch: str | None = Field(default=None, max_length=200)
    minimum_cgpa: float | None = Field(default=None, ge=0.0, le=100.0)
    income_limit: int | None = Field(default=None, ge=0)
    category_eligibility: list[str] | None = None
    gender_eligibility: str | None = Field(default=None, max_length=60)
    disability_eligibility: str | None = Field(default=None, max_length=120)

    benefits: str | None = None
    stipend: str | None = Field(default=None, max_length=150)
    location: str | None = Field(default=None, max_length=200)
    mode: str | None = Field(default=None, max_length=40)

    application_start_date: date | None = None
    application_deadline: date | None = None
    application_process: list[str] | None = None
    required_documents: list[str] | None = None
    application_url: str = Field(max_length=500)
    source_url: str = Field(max_length=500)
    status: OpportunityStatus = "unknown"
    needs_manual_review: bool = False
    confidence_score: float | None = Field(default=None, ge=0.0, le=1.0)
    review_notes: str | None = None
    last_verified_at: datetime | None = None

    @field_validator("application_url", "source_url")
    @classmethod
    def check_urls(cls, value: str) -> str:
        return _validate_http_url(value)


class OpportunityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source_id: int | None
    name: str
    description: str
    opportunity_type: str
    government_level: str
    state: str
    organization: str
    department: str | None
    eligibility: str
    age_min: int | None
    age_max: int | None
    qualification: str | None
    academic_year: str | None
    branch: str | None
    minimum_cgpa: float | None
    income_limit: int | None
    category_eligibility: list[str] | None
    gender_eligibility: str | None
    disability_eligibility: str | None
    benefits: str | None
    stipend: str | None
    location: str | None
    mode: str | None
    application_start_date: date | None
    application_deadline: date | None
    application_process: list[str] | None
    required_documents: list[str] | None
    application_url: str
    source_url: str
    status: str
    verification_status: str = "Pending Review"
    needs_manual_review: bool
    confidence_score: float | None
    review_notes: str | None
    reviewed_by: str | None = None
    reviewed_at: datetime | None = None
    source_published_at: date | None = None
    last_verified_at: datetime | None
    created_at: datetime
    updated_at: datetime


class PaginatedOpportunitiesResponse(BaseModel):
    items: list[OpportunityOut] = Field(default_factory=list)
    total: int
    limit: int
    offset: int


class MatchScoreBreakdown(BaseModel):
    eligibility_compatibility: float = Field(ge=0.0, le=50.0)
    interest_relevance: float = Field(ge=0.0, le=20.0)
    qualification_relevance: float = Field(ge=0.0, le=15.0)
    location_preference: float = Field(ge=0.0, le=10.0)
    opportunity_freshness: float = Field(ge=0.0, le=5.0)


class RecommendationCitation(BaseModel):
    source_url: str
    chunk_excerpt: str
    similarity_score: float | None = Field(default=None, ge=0.0, le=1.0)


class RecommendedOpportunityOut(BaseModel):
    opportunity: OpportunityOut
    eligibility_status: EligibilityLabel
    eligibility_validated: bool
    validated_conditions: list[str] = Field(default_factory=list)
    missing_requirements: list[str] = Field(default_factory=list)
    match_score: float = Field(ge=0.0, le=100.0)
    score_breakdown: MatchScoreBreakdown
    matching_explanation: str
    eligibility_summary: str
    official_source_url: str
    application_url: str
    last_verified_at: datetime | None = None
    citations: list[RecommendationCitation] = Field(default_factory=list)


class RecommendationRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    opportunity_type: OpportunityTypeFilter = Field(
        validation_alias=AliasChoices("opportunity_type", "opportunityType")
    )
    user_profile: UserProfileSchema = Field(
        validation_alias=AliasChoices("user_profile", "profile")
    )
    include_ineligible: bool = Field(
        default=False,
        validation_alias=AliasChoices("include_ineligible", "includeIneligible"),
    )
    save_profile: bool = Field(
        default=True,
        validation_alias=AliasChoices("save_profile", "saveProfile"),
    )


class RecommendationResponse(BaseModel):
    profile_id: int | None = None
    opportunities: list[RecommendedOpportunityOut] = Field(default_factory=list)
    total: int = 0
    opportunity_type: OpportunityTypeFilter
    eligibility_status: str
    match_score: float | None = None
    matching_explanation: str
    database_empty: bool = False
    total_verified_in_category: int = 0


class RecommendationExplainRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    opportunity_id: int = Field(
        ge=1,
        validation_alias=AliasChoices("opportunity_id", "opportunityId"),
    )
    profile_id: int | None = Field(
        default=None,
        ge=1,
        validation_alias=AliasChoices("profile_id", "profileId"),
    )
    user_profile: UserProfileSchema | None = Field(
        default=None,
        validation_alias=AliasChoices("user_profile", "profile"),
    )


class OpportunityEligibilityResponse(BaseModel):
    opportunity: OpportunityOut
    eligibility_status: EligibilityLabel
    eligibility_validated: bool
    validated_conditions: list[str] = Field(default_factory=list)
    missing_requirements: list[str] = Field(default_factory=list)
    disqualifications: list[str] = Field(default_factory=list)
    match_score: float = Field(ge=0.0, le=100.0)
    score_breakdown: MatchScoreBreakdown
    matching_explanation: str
    eligibility_summary: str
    official_source_url: str
    application_url: str
    last_verified_at: datetime | None = None
