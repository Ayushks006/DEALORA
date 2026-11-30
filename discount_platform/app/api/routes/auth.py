"""
app/api/routes/auth.py
──────────────────────
Supabase Auth endpoints routed through FastAPI so the frontend never holds
privileged credentials.

POST /auth/signup – register via Supabase Auth + create PostgreSQL User
POST /auth/login  – authenticate via Supabase Auth + sync PostgreSQL User
GET  /auth/me     – return the current authenticated User profile
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import (
    AuthTokenResponse,
    LoginRequest,
    SignUpRequest,
    UserProfileSchema,
)
from app.core.auth import get_current_user
from app.core.supabase_client import get_supabase_client
from app.db.repository import UserRepository
from app.db.session import get_db
from app.models.product import User

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/signup", response_model=AuthTokenResponse, summary="Sign up with Supabase Auth")
async def signup(payload: SignUpRequest, db: AsyncSession = Depends(get_db)):
    client = get_supabase_client()
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase Auth is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.",
        )

    try:
        res = client.auth.sign_up(
            {
                "email": payload.email,
                "password": payload.password,
                "options": {"data": {"name": payload.name}},
            }
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Signup failed: {exc}") from exc

    supa_user = getattr(res, "user", None)
    session = getattr(res, "session", None)
    if supa_user is None:
        raise HTTPException(status_code=400, detail="Supabase signup did not return a user.")

    pref_str = (
        ",".join(c.value for c in payload.preferred_categories)
        if payload.preferred_categories
        else None
    )
    user = await UserRepository(db).get_or_create_from_supabase(
        supabase_auth_id=str(supa_user.id),
        email=payload.email,
        name=payload.name,
        preferred_categories=pref_str,
    )

    return AuthTokenResponse(
        access_token=session.access_token if session else "",
        refresh_token=session.refresh_token if session else None,
        user_id=user.id,
        email=user.email,
        name=user.name,
    )


@router.post("/login", response_model=AuthTokenResponse, summary="Log in with Supabase Auth")
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    client = get_supabase_client()
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase Auth is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.",
        )

    try:
        res = client.auth.sign_in_with_password(
            {"email": payload.email, "password": payload.password}
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid credentials: {exc}",
        ) from exc

    supa_user = getattr(res, "user", None)
    session = getattr(res, "session", None)
    if supa_user is None or session is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication failed.",
        )

    metadata = getattr(supa_user, "user_metadata", None) or {}
    name = metadata.get("name") or payload.email.split("@")[0]

    user = await UserRepository(db).get_or_create_from_supabase(
        supabase_auth_id=str(supa_user.id),
        email=payload.email,
        name=name,
    )

    return AuthTokenResponse(
        access_token=session.access_token,
        refresh_token=session.refresh_token,
        user_id=user.id,
        email=user.email,
        name=user.name,
    )


@router.get("/me", response_model=UserProfileSchema, summary="Get current authenticated user")
async def me(current_user: User = Depends(get_current_user)):
    return UserProfileSchema.model_validate(current_user)
