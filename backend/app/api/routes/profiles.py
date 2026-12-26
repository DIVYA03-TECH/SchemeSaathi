from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.user_profile import UserProfileResponse, UserProfileSchema
from app.services.profile_service import create_user_profile

router = APIRouter(prefix="/profiles", tags=["Profiles"])


@router.post(
    "",
    response_model=UserProfileResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save User Profile",
    description="Persist anonymized user eligibility attributes to PostgreSQL.",
)
def save_profile(
    payload: UserProfileSchema,
    db: Session = Depends(get_db),
) -> UserProfileResponse:
    return create_user_profile(db, payload)
