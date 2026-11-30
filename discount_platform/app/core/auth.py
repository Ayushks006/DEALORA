"""
app/core/auth.py
────────────────
Supabase Auth JWT / token verification and user resolution dependencies for FastAPI.
"""
from __future__ import annotations

from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.logging import logger
from app.core.supabase_client import get_supabase_client
from app.db.repository import UserRepository
from app.db.session import get_db
from app.models.product import User

bearer_scheme = HTTPBearer(auto_error=False)


async def _verify_supabase_token(token: str) -> dict:
    """
    Validate a Supabase access token via Supabase Auth (`auth.get_user`).
    Returns normalized claims dict: {"sub": str, "email": str, "name": str}.
    """
    client = get_supabase_client()
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase Auth is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.",
        )

    try:
        user_resp = client.auth.get_user(token)
        supa_user = getattr(user_resp, "user", None)
        if supa_user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token.",
            )
        metadata = getattr(supa_user, "user_metadata", None) or {}
        email = getattr(supa_user, "email", None) or ""
        name = metadata.get("name") or metadata.get("full_name") or email.split("@")[0] or "User"
        return {
            "sub": str(supa_user.id),
            "email": email,
            "name": name,
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning(f"[Auth] Token verification failed: {exc}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Require a valid Supabase Bearer token and return the local PostgreSQL User."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    claims = await _verify_supabase_token(credentials.credentials)
    repo = UserRepository(db)
    return await repo.get_or_create_from_supabase(
        supabase_auth_id=claims["sub"],
        email=claims["email"],
        name=claims["name"],
    )


async def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    """
    Optional authentication dependency.
    Returns User if a valid Bearer token is provided; returns None for anonymous requests.
    """
    if credentials is None or not credentials.credentials:
        return None
    settings = get_settings()
    if not settings.is_supabase_configured:
        return None
    try:
        claims = await _verify_supabase_token(credentials.credentials)
        repo = UserRepository(db)
        return await repo.get_or_create_from_supabase(
            supabase_auth_id=claims["sub"],
            email=claims["email"],
            name=claims["name"],
        )
    except HTTPException:
        return None
