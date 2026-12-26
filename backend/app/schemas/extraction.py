from datetime import date, datetime
from typing import Any, Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator

SourceType = Literal["API", "webpage", "PDF", "feed", "website"]
SourceCategory = Literal[
    "schemes", "scholarships", "internships", "apprenticeships", "all"
]
GovernmentLevel = Literal["central", "state", "UT", "private organization"]
VerificationStatus = Literal[
    "Discovered",
    "Pending Review",
    "Verified",
    "Rejected",
    "Expired",
]


def _validate_public_http_url(value: str) -> str:
    parsed = urlparse(value.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("Must be a valid http:// or https:// URL.")
    return value.strip()


class SourceCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=255)
    source_url: str = Field(max_length=500)
    category: SourceCategory = "all"
    source_type: SourceType = "webpage"
    government_level: GovernmentLevel = "central"
    state: str | None = Field(default=None, max_length=100)
    sync_interval_minutes: int = Field(default=1440, ge=15, le=43200)
    active: bool = True

    @field_validator("source_url")
    @classmethod
    def check_source_url(cls, value: str) -> str:
        return _validate_public_http_url(value)


class SourceUpdateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=2, max_length=255)
    source_url: str | None = Field(default=None, max_length=500)
    category: SourceCategory | None = None
    source_type: SourceType | None = None
    government_level: GovernmentLevel | None = None
    state: str | None = Field(default=None, max_length=100)
    sync_interval_minutes: int | None = Field(default=None, ge=15, le=43200)
    active: bool | None = None

    @field_validator("source_url")
    @classmethod
    def check_optional_source_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_public_http_url(value)


class SourceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    source_url: str
    category: str
    source_type: str
    government_level: str
    state: str | None
    last_fetched_at: datetime | None
    last_sync_status: str
    opportunities_discovered: int
    records_updated: int
    last_error_message: str | None
    sync_interval_minutes: int
    active: bool
    created_at: datetime
    updated_at: datetime | None = None


class OfficialPortalPreset(BaseModel):
    key: str
    name: str
    source_url: str
    category: SourceCategory = "all"
    source_type: SourceType
    government_level: GovernmentLevel
    state: str | None = None
    access_status: Literal["accessible", "js_rendered", "access_restricted"] = (
        "accessible"
    )
    notes: str


class SourceListResponse(BaseModel):
    registered_sources: list[SourceResponse]
    official_catalog_presets: list[OfficialPortalPreset]


class ExtractUrlRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    source_id: int | None = Field(default=None, ge=1)
    source_url: str | None = Field(default=None, max_length=500)
    source_name: str | None = Field(default=None, max_length=255)
    government_level: GovernmentLevel = "central"
    state: str | None = Field(default=None, max_length=100)
    use_playwright: bool = False

    @field_validator("source_url")
    @classmethod
    def check_optional_url(cls, value: str | None) -> str | None:
        if value is None or not value:
            return None
        return _validate_public_http_url(value)


class ExtractedOpportunitySchema(BaseModel):
    """
    Strict schema returned by Gemini API.
    All uncertain fields must be null rather than invented.
    """

    name: str = Field(min_length=3, max_length=300)
    description: str = Field(min_length=10)
    opportunity_type: Literal[
        "internship",
        "scheme",
        "scholarship",
        "apprenticeship",
        "fellowship",
    ]
    government_level: Literal[
        "central",
        "state",
        "UT",
        "private organization",
    ]
    state: str | None = None
    organization: str = Field(min_length=2, max_length=255)
    department: str | None = None

    eligibility: str = Field(min_length=5)
    age_min: int | None = Field(default=None, ge=0, le=100)
    age_max: int | None = Field(default=None, ge=0, le=100)
    qualification: str | None = None
    academic_year: str | None = None
    branch: str | None = None
    minimum_cgpa: float | None = Field(default=None, ge=0.0, le=100.0)
    income_limit: int | None = Field(default=None, ge=0)
    category_eligibility: list[str] | None = None
    gender_eligibility: str | None = None
    disability_eligibility: str | None = None

    benefits: str | None = None
    stipend: str | None = None
    location: str | None = None
    mode: Literal["Remote", "Hybrid", "On-site", "Any"] | None = None

    application_start_date: date | None = None
    application_deadline: date | None = None
    source_publication_date: date | None = None
    application_process: list[str] | None = None
    required_documents: list[str] | None = None
    official_application_url: str | None = None
    source_url: str
    application_status: Literal[
        "open",
        "closing_soon",
        "closed",
        "upcoming",
        "unknown",
    ] = "unknown"
    confidence_score: float = Field(default=0.5, ge=0.0, le=1.0)
    uncertainty_notes: str | None = None


class ExtractionBatchResult(BaseModel):
    opportunities: list[ExtractedOpportunitySchema] = Field(
        default_factory=list
    )


class ExtractionJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source_id: int
    status: str
    trigger_type: str = "manual"
    records_extracted: int
    records_created: int
    records_updated: int
    error_message: str | None
    started_at: datetime
    completed_at: datetime | None


class ExtractionExecutionResponse(BaseModel):
    job: ExtractionJobResponse
    opportunity_ids: list[int]
    flagged_for_review_count: int
    message: str


class VerifyOpportunityRequest(BaseModel):
    approved: bool = True
    verification_status: VerificationStatus | None = None
    review_notes: str | None = Field(default=None, max_length=1000)


class OpportunityReviewUpdateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=3, max_length=300)
    description: str | None = Field(default=None, min_length=10)
    opportunity_type: (
        Literal[
            "internship",
            "scheme",
            "scholarship",
            "apprenticeship",
            "fellowship",
        ]
        | None
    ) = None
    government_level: GovernmentLevel | None = None
    state: str | None = Field(default=None, max_length=100)
    organization: str | None = Field(default=None, min_length=2, max_length=255)
    department: str | None = Field(default=None, max_length=255)
    eligibility: str | None = Field(default=None, min_length=5)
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
    application_url: str | None = Field(default=None, max_length=500)
    source_url: str | None = Field(default=None, max_length=500)
    status: (
        Literal["open", "closing_soon", "closed", "upcoming", "unknown"] | None
    ) = None
    review_notes: str | None = Field(default=None, max_length=1000)

    @field_validator("application_url", "source_url")
    @classmethod
    def check_optional_urls(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_public_http_url(value)


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    opportunity_id: int
    action: str
    actor: str
    previous_status: str | None
    new_status: str | None
    changed_fields: dict[str, Any] | None
    notes: str | None
    created_at: datetime


class CatalogIngestionRequest(BaseModel):
    portal_keys: list[str] | None = None
    use_playwright: bool = False


class CatalogIngestionResponse(BaseModel):
    portals_attempted: int
    portals_succeeded: int
    total_created: int
    total_updated: int
    errors: list[str] = Field(default_factory=list)
