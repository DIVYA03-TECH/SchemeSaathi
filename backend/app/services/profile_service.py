from sqlalchemy.orm import Session

from app.models.user_profile import UserProfile
from app.schemas.user_profile import UserProfileResponse, UserProfileSchema


def create_user_profile(
    db: Session, payload: UserProfileSchema
) -> UserProfileResponse:
    record = UserProfile(
        age=payload.age,
        state=payload.state or None,
        gender=payload.gender or None,
        qualification=payload.qualification or None,
        academic_year=payload.academic_year or None,
        branch=payload.branch or None,
        cgpa=payload.cgpa,
        category=payload.category or None,
        family_income=payload.family_income or None,
        disability_status=payload.disability_status or None,
        skills=payload.skills or None,
        experience=payload.experience or None,
        interests=payload.interests or None,
        preferred_location=payload.preferred_location or None,
        preferred_mode=payload.preferred_mode or None,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return UserProfileResponse.model_validate(record)
