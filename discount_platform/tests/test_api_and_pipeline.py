"""
tests/test_api_and_pipeline.py
───────────────────────────────
End-to-end integration tests against a real temporary SQLite database:
  - CollectionOrchestrator persistence + validation + CollectionLog
  - AIEngine full pipeline (scoring, categorisation, price sections, deduplication,
    expiration, daily-locked featured deals, Picked for You interest ranking)
  - FastAPI REST endpoints (/products, /search, /admin/*)
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.bots.base import RawProduct
from app.bots.orchestrator import CollectionOrchestrator
from app.core.config import get_settings
from app.db import repository as repo_mod
from app.db import session as session_mod
from app.engine import ai_engine as engine_mod
from app.engine.ai_engine import AIEngine
from app.main import create_app
from app.models.product import Base, Category, DealStatus, Platform


@pytest.fixture()
async def test_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Create an isolated SQLite database for each test."""
    db_file = tmp_path / "test_discount.db"
    db_url = f"sqlite+aiosqlite:///{db_file.as_posix()}"
    engine = create_async_engine(db_url, echo=False, future=True)
    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    monkeypatch.setattr(session_mod, "engine", engine)
    monkeypatch.setattr(session_mod, "AsyncSessionLocal", session_factory)

    yield session_factory

    await engine.dispose()


def _sample_raw_products() -> list[RawProduct]:
    now_naive = datetime.now(timezone.utc).replace(tzinfo=None)
    return [
        RawProduct(
            source_id="fk-oats",
            platform=Platform.FLIPKART,
            name="Quaker Rolled Oats 1kg",
            product_url="https://flipkart.com/oats",
            original_price=250.0,
            discounted_price=199.0,
            discount_percent=20.4,
            image_url="https://img/oats.jpg",
            brand="Quaker",
            category=Category.HEALTH_NUTRITION,
            tags=["oats", "nutrition"],
        ),
        RawProduct(
            source_id="fk-protein",
            platform=Platform.FLIPKART,
            name="Optimum Whey Protein Powder 1kg",
            product_url="https://flipkart.com/protein",
            original_price=2400.0,
            discounted_price=999.0,
            discount_percent=58.38,
            image_url="https://img/protein.jpg",
            brand="ON",
            category=Category.HEALTH_NUTRITION,
            tags=["protein", "whey"],
        ),
        RawProduct(
            source_id="mn-protein-dup",
            platform=Platform.MYNTRA,
            name="Optimum Whey Protein Powder 1kg",
            product_url="https://myntra.com/protein",
            original_price=2400.0,
            discounted_price=1010.0,
            discount_percent=57.92,
            image_url=None,  # lower quality_score -> should lose dedup against fk-protein
            brand=None,
            category=Category.HEALTH_NUTRITION,
            tags=["protein"],
        ),
        RawProduct(
            source_id="mn-shirt",
            platform=Platform.MYNTRA,
            name="Cotton Slim Fit Casual Shirt",
            product_url="https://myntra.com/shirt",
            original_price=1200.0,
            discounted_price=399.0,
            discount_percent=66.75,
            image_url="https://img/shirt.jpg",
            brand="Roadster",
            category=Category.CLOTHING,
            tags=["clothing", "shirt"],
        ),
        RawProduct(
            source_id="ali-mouse",
            platform=Platform.ALIBABA,
            name="Pro RGB Gaming Mouse Accessories",
            product_url="https://aliexpress.com/mouse",
            original_price=1200.0,
            discounted_price=580.0,
            discount_percent=51.67,
            image_url="https://img/mouse.jpg",
            brand="Redragon",
            category=Category.GAMING,
            tags=["gaming", "accessories"],
        ),
        RawProduct(
            source_id="fk-serum",
            platform=Platform.FLIPKART,
            name="Vitamin C Hydrating Face Serum",
            product_url="https://flipkart.com/serum",
            original_price=400.0,
            discounted_price=95.0,
            discount_percent=76.25,
            image_url="https://img/serum.jpg",
            brand="Minimalist",
            category=Category.OTHER,  # Should be refined to SKINCARE by AI Engine
            tags=["skincare", "serum"],
        ),
        RawProduct(
            source_id="fk-cpu",
            platform=Platform.FLIPKART,
            name="AMD Ryzen 5 Desktop CPU Processor",
            product_url="https://flipkart.com/cpu",
            original_price=16000.0,
            discounted_price=9990.0,
            discount_percent=37.56,
            image_url="https://img/cpu.jpg",
            brand="AMD",
            category=Category.COMPUTER_COMPONENTS,
            tags=["cpu", "processor"],
        ),
        RawProduct(
            source_id="fk-expired",
            platform=Platform.FLIPKART,
            name="Expired Flash Deal Headphones",
            product_url="https://flipkart.com/expired",
            original_price=2000.0,
            discounted_price=399.0,
            discount_percent=80.05,
            image_url="https://img/exp.jpg",
            category=Category.ELECTRONICS,
            deal_expires_at=now_naive - timedelta(hours=1),
        ),
        RawProduct(
            source_id="mn-oos",
            platform=Platform.MYNTRA,
            name="Out Of Stock Denim Jacket",
            product_url="https://myntra.com/oos",
            original_price=2500.0,
            discounted_price=999.0,
            discount_percent=60.04,
            category=Category.CLOTHING,
            is_available=False,
        ),
    ]


async def _seed_data(orchestrator: CollectionOrchestrator) -> None:
    items = _sample_raw_products()
    by_platform = {
        Platform.FLIPKART: [p for p in items if p.platform == Platform.FLIPKART],
        Platform.MYNTRA: [p for p in items if p.platform == Platform.MYNTRA],
        Platform.ALIBABA: [p for p in items if p.platform == Platform.ALIBABA],
    }
    for platform, batch in by_platform.items():
        async with session_mod.get_db_session() as s:
            log = await repo_mod.CollectionLogRepository(s).start_run(platform)
            log_id = log.id
        await orchestrator._persist(platform, batch, log_id)


@pytest.mark.asyncio
async def test_full_ai_pipeline_and_daily_featured_lock(test_db):
    orchestrator = CollectionOrchestrator()
    await _seed_data(orchestrator)

    ai = AIEngine()
    summary = await ai.run_full_pipeline()

    assert summary["scored"] >= 7
    assert summary["suppressed_duplicates"] == 1
    assert summary["expired"] == 1
    assert len(summary["featured_ids"]) == 4

    # Verify featured deals stay unchanged on subsequent non-forced call
    original_featured = list(summary["featured_ids"])
    second_call = await ai.select_featured_deals(force=False)
    assert second_call == original_featured

    # Verify category refinement & price sections in DB
    async with session_mod.get_db_session() as s:
        repo = repo_mod.ProductRepository(s)
        active = await repo.get_active_products(limit=50)
        names = {p.name for p in active}
        assert "Expired Flash Deal Headphones" not in names
        assert "Out Of Stock Denim Jacket" not in names

        by_source = {p.source_id: p for p in active}
        assert by_source["fk-serum"].category == Category.SKINCARE
        assert by_source["fk-serum"].price_section == 99
        assert by_source["fk-oats"].price_section == 199
        assert by_source["mn-shirt"].price_section == 399
        assert by_source["ali-mouse"].price_section == 599
        assert by_source["fk-protein"].price_section == 999
        assert by_source["fk-cpu"].price_section is None
        # Cross-platform duplicate suppressed
        assert "mn-protein-dup" not in by_source


@pytest.mark.asyncio
async def test_api_endpoints_end_to_end(test_db):
    orchestrator = CollectionOrchestrator()
    await _seed_data(orchestrator)
    ai = AIEngine()
    await ai.run_full_pipeline()

    app = create_app()
    settings = get_settings()
    transport = httpx.ASGITransport(app=app)

    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Root & health
        r = await client.get("/")
        assert r.status_code == 200
        h = await client.get("/admin/health")
        assert h.status_code == 200
        assert h.json()["db"] == "ok"
        assert h.json()["active_products"] == 6

        # Featured (4 deals)
        feat = await client.get("/products/featured")
        assert feat.status_code == 200
        assert len(feat.json()["deals"]) == 4

        # Price sections discovery + individual section
        sections = await client.get("/products/price-sections")
        assert sections.status_code == 200
        sec_map = {s["section"]: s for s in sections.json()}
        assert sec_map[99]["min_price"] == 79.2
        assert sec_map[99]["max_price"] == 118.8
        assert sec_map[99]["count"] == 1

        sec_599 = await client.get("/products/price-section/599")
        assert sec_599.status_code == 200
        assert sec_599.json()["total"] == 1
        assert sec_599.json()["items"][0]["source_id"] == "ali-mouse"

        bad_sec = await client.get("/products/price-section/250")
        assert bad_sec.status_code == 400

        # Search + combined filters
        s1 = await client.get("/search", params={"q": "protein powder"})
        assert s1.status_code == 200
        assert s1.json()["total"] == 1
        assert s1.json()["items"][0]["source_id"] == "fk-protein"

        s2 = await client.get(
            "/products",
            params={
                "q": "gaming accessories",
                "category": "Gaming",
                "min_price": 500,
                "max_price": 700,
            },
        )
        assert s2.status_code == 200
        assert s2.json()["total"] == 1
        assert s2.json()["items"][0]["source_id"] == "ali-mouse"

        # Invalid min/max price
        bad_range = await client.get("/products", params={"min_price": 500, "max_price": 100})
        assert bad_range.status_code == 400

        # Picked for You with user interests
        picked = await client.get("/products/picked-for-you", params={"interests": "cpu,amd"})
        assert picked.status_code == 200
        assert picked.json()["total"] == 6
        assert picked.json()["items"][0]["source_id"] == "fk-cpu"

        # Comma-separated categories filter
        picked_cats = await client.get(
            "/products/picked-for-you", params={"categories": "Clothing,Skincare"}
        )
        assert picked_cats.status_code == 200
        assert picked_cats.json()["total"] == 2

        # Categories endpoint
        cats = await client.get("/products/categories")
        assert cats.status_code == 200
        assert len(cats.json()) >= 6

        # Single product & 404
        pid = picked.json()["items"][0]["id"]
        one = await client.get(f"/products/{pid}")
        assert one.status_code == 200
        assert one.json()["id"] == pid
        missing = await client.get("/products/999999")
        assert missing.status_code == 404

        # Admin auth & stats/logs
        unauth = await client.get("/admin/stats", headers={"X-Admin-Secret": "wrong"})
        assert unauth.status_code == 403

        stats = await client.get(
            "/admin/stats", headers={"X-Admin-Secret": settings.APP_SECRET_KEY}
        )
        assert stats.status_code == 200
        assert stats.json()["active_products"] == 6
        assert stats.json()["featured_today"] == 4

        logs = await client.get(
            "/admin/logs", headers={"X-Admin-Secret": settings.APP_SECRET_KEY}
        )
        assert logs.status_code == 200
        assert len(logs.json()) == 3
