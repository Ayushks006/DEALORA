"""
app/core/supabase_client.py
───────────────────────────
Lazy Supabase client initialization for Auth and server-side operations.
Never exposes privileged keys to the frontend.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Optional

from supabase import Client, create_client

from app.core.config import get_settings
from app.core.logging import logger


@lru_cache
def get_supabase_client() -> Optional[Client]:
    """Public/anon Supabase client for user-facing auth flows."""
    settings = get_settings()
    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        logger.warning("Supabase URL or ANON_KEY not configured.")
        return None
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)


@lru_cache
def get_supabase_admin_client() -> Optional[Client]:
    """Service-role Supabase client (backend-only, privileged operations)."""
    settings = get_settings()
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        return None
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
