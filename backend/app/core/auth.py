import hmac
from fastapi import Header, HTTPException, status

from app.core.config import get_settings


def verify_admin_auth(
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
    authorization: str | None = Header(default=None, alias="Authorization"),
) -> None:
    """
    Protect all /api/admin/* endpoints using a server-side ADMIN_API_KEY.
    Accepts either `X-Admin-Key: <key>` or `Authorization: Bearer <key>`.
    """
    settings = get_settings()
    configured_key = settings.admin_api_key.strip()

    if not configured_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Admin authentication is not configured. Set ADMIN_API_KEY in backend/.env.",
        )

    provided_key = x_admin_key
    if not provided_key and authorization:
        scheme, _, token = authorization.partition(" ")
        if scheme.lower() == "bearer" and token.strip():
            provided_key = token.strip()

    if not provided_key or not hmac.compare_digest(
        provided_key.encode("utf-8"), configured_key.encode("utf-8")
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing admin authentication credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )
