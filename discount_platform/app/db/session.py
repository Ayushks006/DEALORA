"""
app/db/session.py
─────────────────
SQLAlchemy 2.0 engine + session factory.
Configured for Supabase PostgreSQL using the pure-Python `pg8000` driver
(`postgresql+pg8000://`) with connection pooling and SSL, plus async SQLite
support for local development/testing.
"""
from __future__ import annotations

import asyncio
import ssl
from contextlib import asynccontextmanager
from typing import Any, AsyncGenerator, Union
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from sqlalchemy import Engine, create_engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.logging import logger

settings = get_settings()


def _prepare_pg8000_url_and_connect_args(url: str) -> tuple[str, dict[str, Any]]:
    """
    Strip libpq-only query parameters (like `sslmode`, `pgbouncer`) that pg8000
    does not accept in the URL, and configure `ssl_context` for cloud hosts.
    """
    parsed = urlparse(url)
    query_pairs = parse_qsl(parsed.query, keep_blank_values=True)
    sslmode_val = None
    filtered_pairs = []
    for k, v in query_pairs:
        kl = k.lower()
        if kl == "sslmode":
            sslmode_val = v.lower()
        elif kl == "pgbouncer":
            continue
        else:
            filtered_pairs.append((k, v))

    clean_url = urlunparse(parsed._replace(query=urlencode(filtered_pairs)))
    host = (parsed.hostname or "").lower()
    is_local = host in {"localhost", "127.0.0.1", "::1"}

    connect_args: dict[str, Any] = {}
    effective_ssl = sslmode_val or settings.DB_SSL_MODE.lower()
    if effective_ssl != "disable" and (not is_local or sslmode_val == "require"):
        connect_args["ssl_context"] = ssl.create_default_context()

    return clean_url, connect_args


def build_engine(database_url: str | None = None) -> Union[Engine, AsyncEngine]:
    """
    Build a SQLAlchemy 2.0 Engine.
    - `postgresql+pg8000://...` -> synchronous Engine with QueuePool + SSL
    - `sqlite+aiosqlite://...` -> AsyncEngine for local/test usage
    """
    url = database_url or settings.normalized_database_url
    echo = settings.APP_ENV == "development"

    if url.startswith("postgresql+pg8000") or (
        url.startswith("postgresql") and "+asyncpg" not in url and "+psycopg" not in url
    ):
        clean_url, connect_args = _prepare_pg8000_url_and_connect_args(url)
        return create_engine(
            clean_url,
            echo=echo,
            future=True,
            pool_pre_ping=True,
            pool_size=settings.DB_POOL_SIZE,
            max_overflow=settings.DB_MAX_OVERFLOW,
            pool_timeout=settings.DB_POOL_TIMEOUT,
            pool_recycle=1800,
            connect_args=connect_args,
        )

    return create_async_engine(
        url,
        echo=echo,
        future=True,
        pool_pre_ping=True,
    )


class AsyncSessionAdapter:
    """
    Lightweight async-compatible wrapper around a synchronous SQLAlchemy Session
    (used when running on the pure-Python `pg8000` driver) so all async
    repositories, bots, AI engine, and FastAPI routes work unchanged.
    """

    def __init__(self, sync_session: Session) -> None:
        self._session = sync_session

    def add(self, instance: Any) -> None:
        self._session.add(instance)

    def add_all(self, instances: Any) -> None:
        self._session.add_all(instances)

    async def execute(self, *args: Any, **kwargs: Any) -> Any:
        return await asyncio.to_thread(self._session.execute, *args, **kwargs)

    async def flush(self) -> None:
        await asyncio.to_thread(self._session.flush)

    async def commit(self) -> None:
        await asyncio.to_thread(self._session.commit)

    async def rollback(self) -> None:
        await asyncio.to_thread(self._session.rollback)

    async def close(self) -> None:
        await asyncio.to_thread(self._session.close)

    async def __aenter__(self) -> "AsyncSessionAdapter":
        return self

    async def __aexit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        await self.close()


def _make_session_factory(eng: Union[Engine, AsyncEngine]) -> Any:
    if isinstance(eng, AsyncEngine):
        return async_sessionmaker(
            bind=eng,
            class_=AsyncSession,
            expire_on_commit=False,
            autoflush=False,
        )
    sync_maker = sessionmaker(
        bind=eng,
        class_=Session,
        expire_on_commit=False,
        autoflush=False,
    )
    return lambda: AsyncSessionAdapter(sync_maker())


engine: Union[Engine, AsyncEngine] = build_engine()
AsyncSessionLocal: Any = _make_session_factory(engine)


@asynccontextmanager
async def get_db_session() -> AsyncGenerator[Union[AsyncSession, AsyncSessionAdapter], None]:
    """Context-manager style session (use in background tasks / bots)."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except SQLAlchemyError as exc:
            await session.rollback()
            logger.error(f"[DB] Transaction rolled back due to SQLAlchemyError: {exc}")
            raise
        except Exception:
            await session.rollback()
            raise


async def get_db() -> AsyncGenerator[Union[AsyncSession, AsyncSessionAdapter], None]:
    """FastAPI dependency injection style session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except SQLAlchemyError as exc:
            await session.rollback()
            logger.error(f"[DB] Request transaction rolled back: {exc}")
            raise
        except Exception:
            await session.rollback()
            raise
