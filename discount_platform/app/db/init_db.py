"""
app/db/init_db.py
──────────────────
Create tables if needed and seed reference Platforms & Categories idempotently.
Supports both pg8000 (sync Engine) and aiosqlite (AsyncEngine).
"""
from __future__ import annotations

import asyncio
import os
from urllib.parse import urlparse

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.config import get_settings
from app.core.logging import logger
from app.db import session as db_session
from app.models.product import Base, Category, CategoryModel, Platform, PlatformModel

PLATFORM_METADATA = {
    Platform.FLIPKART: ("Flipkart", "https://www.flipkart.com"),
    Platform.MYNTRA: ("Myntra", "https://www.myntra.com"),
    Platform.ALIBABA: ("Alibaba", "https://www.alibaba.com"),
}

CATEGORY_DESCRIPTIONS = {
    Category.CLOTHING: "Apparel, fashion, and everyday clothing deals",
    Category.SKINCARE: "Skincare, sunscreens, serums, and personal care",
    Category.HEALTH_NUTRITION: "Protein powders, oats, vitamins, and supplements",
    Category.ELECTRONICS: "Consumer electronics, phones, audio, and wearables",
    Category.COMPUTER_COMPONENTS: "CPUs, GPUs, RAM, SSDs, and PC hardware",
    Category.GAMING: "Gaming consoles, controllers, peripherals, and accessories",
    Category.HOME_LIVING: "Furniture, kitchenware, and home essentials",
    Category.FOOTWEAR: "Shoes, sneakers, sandals, and athletic footwear",
    Category.ACCESSORIES: "Bags, watches, sunglasses, and accessories",
    Category.SPORTS: "Fitness equipment, outdoor gear, and sportswear",
    Category.BOOKS: "Books, novels, and educational material",
    Category.OTHER: "Miscellaneous discounted products",
}


async def seed_reference_data() -> None:
    """Idempotently seed platforms and categories into the database."""
    async with db_session.AsyncSessionLocal() as session:
        for plat, (display_name, base_url) in PLATFORM_METADATA.items():
            existing = await session.execute(
                select(PlatformModel).where(PlatformModel.name == plat.value)
            )
            if existing.scalar_one_or_none() is None:
                session.add(
                    PlatformModel(
                        name=plat.value,
                        display_name=display_name,
                        base_url=base_url,
                        status="active",
                    )
                )

        for cat in Category:
            existing = await session.execute(
                select(CategoryModel).where(CategoryModel.name == cat.value)
            )
            if existing.scalar_one_or_none() is None:
                session.add(
                    CategoryModel(
                        name=cat.value,
                        description=CATEGORY_DESCRIPTIONS.get(cat, cat.value),
                    )
                )

        await session.commit()


async def init_db() -> None:
    """Ensure local SQLite directory exists (if applicable), create tables, and seed reference data."""
    settings = get_settings()
    db_url = settings.normalized_database_url
    if db_url.startswith("sqlite"):
        parsed = urlparse(db_url)
        db_path = parsed.path.lstrip("/") if parsed.path.startswith("/./") else parsed.path
        if db_path.startswith("./"):
            db_path = db_path[2:]
        parent = os.path.dirname(db_path)
        if parent and parent != ":memory:":
            os.makedirs(parent, exist_ok=True)
        logger.warning(
            "DATABASE_URL is not set to Supabase PostgreSQL; using local SQLite fallback for development."
        )

    logger.info("Initialising database …")
    eng = db_session.engine
    if isinstance(eng, AsyncEngine):
        async with eng.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    else:
        await asyncio.to_thread(Base.metadata.create_all, eng)

    await seed_reference_data()
    logger.info("Database tables and reference data ready.")
