from datetime import datetime
from typing import Literal
from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_validator

OpportunityTypeFilter = Literal[
    "internships",
    "schemes",
    "scholarships",
    "apprenticeships",
    "all",
]


class UserProfileSchema(BaseModel):
    model_config = ConfigDict(populate_by_name=True, str_strip_whitespace=True)

    age: int | None = Field(default=None, ge=14, le=99)
    state: str = Field(default="", max_length=100)
    gender: str = Field(default="", max_length=50)
    qualification: str = Field(
        default="",
        max_length=120,
        validation_alias=AliasChoices(
            "qualification", "highest_qualification", "highestQualification"
        ),
    )
    academic_year: str = Field(
        default="",
        max_length=80,
        validation_alias=AliasChoices("academic_year", "academicYear"),
    )
    branch: str = Field(
        default="",
        max_length=150,
        validation_alias=AliasChoices(
            "branch", "branch_or_stream", "branchOrStream"
        ),
    )
    cgpa: float | None = Field(
        default=None,
        ge=0.0,
        le=100.0,
        validation_alias=AliasChoices(
            "cgpa", "cgpa_or_percentage", "cgpaOrPercentage"
        ),
    )
    category: str = Field(
        default="",
        max_length=40,
        validation_alias=AliasChoices(
            "category", "social_category", "socialCategory"
        ),
    )
    family_income: str = Field(
        default="",
        max_length=80,
        validation_alias=AliasChoices(
            "family_income", "annual_family_income", "annualFamilyIncome"
        ),
    )
    disability_status: str = Field(
        default="",
        max_length=80,
        validation_alias=AliasChoices("disability_status", "disabilityStatus"),
    )
    skills: list[str] = Field(default_factory=list, max_length=30)
    experience: str = Field(default="", max_length=80)
    interests: list[str] = Field(default_factory=list, max_length=20)
    preferred_location: str = Field(
        default="",
        max_length=150,
        validation_alias=AliasChoices(
            "preferred_location", "preferredLocation"
        ),
    )
    preferred_mode: str = Field(
        default="",
        max_length=40,
        validation_alias=AliasChoices("preferred_mode", "preferredMode"),
    )

    @field_validator("age", mode="before")
    @classmethod
    def parse_empty_age(cls, value):
        if value == "" or value is None:
            return None
        return value

    @field_validator("cgpa", mode="before")
    @classmethod
    def parse_cgpa_or_percentage(cls, value):
        if value == "" or value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip().rstrip("%").strip()
            if not cleaned:
                return None
            return float(cleaned)
        return value


class UserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    age: int | None
    state: str | None
    gender: str | None
    qualification: str | None
    academic_year: str | None
    branch: str | None
    cgpa: float | None
    category: str | None
    family_income: str | None
    disability_status: str | None
    skills: list[str] | None
    experience: str | None
    interests: list[str] | None
    preferred_location: str | None
    preferred_mode: str | None
    created_at: datetime
