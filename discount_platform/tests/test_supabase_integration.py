"""
tests/test_supabase_integration.py
──────────────────────────────────
Database, Alembic, 9-table schema, PostgreSQL+psycopg engine config,
and Supabase Auth / Personalization integration tests.
"""
from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.bots.base import RawProduct
from app.bots.orchestrator import CollectionOrchestrator
from app.core import auth as auth_mod
from app.core.config import Settings
from app.db import init_db as init_db_mod
from app.db import repository as repo_mod
from app.db import session as session_mod
from app.engine.ai_engine import AIEngine
from app.main import create_app
from app.models.product import (
    Category,
    CategoryModel,
    Deal,
    FeaturedDeal,
    Platform,
    PlatformModel,
    Product,
    SearchHistory,
    User,
    UserInterest,
)


@pytest.fixture()
async def migrated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Run Alembic migrations (`upgrade head`) on an isolated DB and seed reference data."""
    import asyncio

    db_file = tmp_path / "alembic_test.db"
    db_url = f"sqlite+aiosqlite:///{db_file.as_posix()}"

    alembic_cfg = Config(str(Path(__file__).resolve().parent.parent / "alembic.ini"))
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)
    await asyncio.to_thread(command.upgrade, alembic_cfg, "head")

    engine = create_async_engine(db_url, echo=False, future=True)
    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )

    monkeypatch.setattr(session_mod, "engine", engine)
    monkeypatch.setattr(session_mod, "AsyncSessionLocal", session_factory)

    await init_db_mod.seed_reference_data()
    yield engine, session_factory

    await engine.dispose()


def test_postgres_pg8000_url_normalization_and_engine_pool():
    import pg8000  # noqa: F401
    from sqlalchemy import Engine

    s = Settings(
        DATABASE_URL="postgresql://postgres.ref:pw@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require&pgbouncer=true",
        APP_ENV="production",
    )
    assert s.normalized_database_url.startswith("postgresql+pg8000://")
    assert s.is_postgres is True
    assert s.DB_POOL_SIZE == 10
    assert s.DB_SSL_MODE == "require"

    clean_url, connect_args = session_mod._prepare_pg8000_url_and_connect_args(
        s.normalized_database_url
    )
    assert "sslmode=" not in clean_url
    assert "pgbouncer=" not in clean_url
    assert "ssl_context" in connect_args

    pg_engine = session_mod.build_engine(s.normalized_database_url)
    assert isinstance(pg_engine, Engine)
    assert pg_engine.dialect.name == "postgresql"
    assert pg_engine.dialect.driver == "pg8000"
    pg_engine.dispose()


@pytest.mark.asyncio
async def test_alembic_creates_all_9_tables_and_relational_data(migrated_db):
    engine, _ = migrated_db

    async with engine.connect() as conn:
        table_names = await conn.run_sync(lambda sync_conn: inspect(sync_conn).get_table_names())

    expected_tables = {
        "users",
        "platforms",
        "categories",
        "products",
        "deals",
        "featured_deals",
        "user_interests",
        "search_history",
        "collection_logs",
    }
    assert expected_tables.issubset(set(table_names))

    # Verify reference seed data (3 platforms, 12 categories)
    async with session_mod.get_db_session() as s:
        plats = (await s.execute(select(PlatformModel))).scalars().all()
        cats = (await s.execute(select(CategoryModel))).scalars().all()
        assert {p.name for p in plats} == {"flipkart", "myntra", "alibaba"}
        assert len(cats) == len(Category)

    # Insert products via CollectionOrchestrator & run AI Engine
    orchestrator = CollectionOrchestrator()
    raw_items = [
        RawProduct(
            source_id="supa-fk-1",
            platform=Platform.FLIPKART,
            name="Gaming Mechanical Keyboard RGB",
            product_url="https://flipkart.com/kbd",
            original_price=2000.0,
            discounted_price=999.0,
            discount_percent=50.05,
            image_url="https://img/kbd.jpg",
            brand="Redragon",
            category=Category.GAMING,
        ),
        RawProduct(
            source_id="supa-mn-1",
            platform=Platform.MYNTRA,
            name="Cotton Slim Fit Shirt",
            product_url="https://myntra.com/shirt",
            original_price=1000.0,
            discounted_price=399.0,
            discount_percent=60.1,
            image_url="https://img/shirt.jpg",
            brand="Roadster",
            category=Category.CLOTHING,
        ),
    ]
    async with session_mod.get_db_session() as s:
        log = await repo_mod.CollectionLogRepository(s).start_run(Platform.FLIPKART)
        log_id = log.id
    await orchestrator._persist(Platform.FLIPKART, raw_items, log_id)

    ai = AIEngine()
    await ai.run_full_pipeline()

    async with session_mod.get_db_session() as s:
        prods = (await s.execute(select(Product))).scalars().all()
        deals = (await s.execute(select(Deal))).scalars().all()
        featured = (await s.execute(select(FeaturedDeal))).scalars().all()

        assert len(prods) == 2
        assert all(p.platform_id is not None and p.category_id is not None for p in prods)
        assert all(p.fingerprint and p.inr_price == p.discounted_price for p in prods)
        assert len(deals) == 2
        assert all(0.0 <= d.final_ai_score <= 1.0 for d in deals)
        assert len(featured) == 2
        assert all(f.is_locked is True and f.ranking_position in (1, 2) for f in featured)


@pytest.mark.asyncio
async def test_user_auth_interests_search_history_and_recommendations(
    migrated_db, monkeypatch: pytest.MonkeyPatch
):
    # Seed products
    orchestrator = CollectionOrchestrator()
    raw_items = [
        RawProduct(
            source_id="rec-cloth",
            platform=Platform.MYNTRA,
            name="Premium Jacket",
            product_url="https://myntra.com/jacket",
            original_price=2000.0,
            discounted_price=999.0,
            discount_percent=50.05,
            image_url="https://img/jacket.jpg",
            brand="HRX",
            category=Category.CLOTHING,
        ),
        RawProduct(
            source_id="rec-cpu",
            platform=Platform.FLIPKART,
            name="AMD Ryzen 7 CPU",
            product_url="https://flipkart.com/cpu",
            original_price=25000.0,
            discounted_price=19999.0,
            discount_percent=20.0,
            image_url="https://img/cpu.jpg",
            brand="AMD",
            category=Category.COMPUTER_COMPONENTS,
        ),
    ]
    async with session_mod.get_db_session() as s:
        log = await repo_mod.CollectionLogRepository(s).start_run(Platform.FLIPKART)
        log_id = log.id
    await orchestrator._persist(Platform.FLIPKART, raw_items, log_id)
    await AIEngine().run_full_pipeline()

    # Mock Supabase token verification so test runs without live cloud credentials
    fake_user_claims = {"sub": "supa-uuid-123", "email": "alice@example.com", "name": "Alice"}
    monkeypatch.setattr(auth_mod, "get_settings", lambda: SimpleNamespace(is_supabase_configured=True))

    async def _fake_verify(token: str):
        return fake_user_claims

    monkeypatch.setattr(auth_mod, "_verify_supabase_token", _fake_verify)

    app = create_app()
    transport = httpx.ASGITransport(app=app)
    headers = {"Authorization": "Bearer fake-jwt-token"}

    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Unauthenticated /auth/me -> 401
        r_unauth = await client.get("/auth/me")
        assert r_unauth.status_code == 401

        # Authenticated /auth/me creates & returns PostgreSQL User
        r_me = await client.get("/auth/me", headers=headers)
        assert r_me.status_code == 200
        assert r_me.json()["email"] == "alice@example.com"
        assert r_me.json()["supabase_auth_id"] == "supa-uuid-123"

        # Update user interests strongly toward Computer Components
        r_put = await client.put(
            "/users/me/interests",
            headers=headers,
            json={
                "interests": [{"category": "Computer Components", "interest_weight": 3.0}],
                "preferred_categories": ["Computer Components"],
            },
        )
        assert r_put.status_code == 200
        assert r_put.json()[0]["category_name"] == "Computer Components"

        # Personalized recommendations should boost Computer Components to #1
        r_rec = await client.get("/users/me/recommendations", headers=headers)
        assert r_rec.status_code == 200
        assert r_rec.json()["items"][0]["source_id"] == "rec-cpu"

        # Search logs into search_history for authenticated user
        r_search = await client.get("/search", params={"q": "Ryzen"}, headers=headers)
        assert r_search.status_code == 200
        assert r_search.json()["total"] == 1

        r_hist = await client.get("/users/me/search-history", headers=headers)
        assert r_hist.status_code == 200
        assert len(r_hist.json()) == 1
        assert r_hist.json()[0]["keyword"] == "Ryzen"
