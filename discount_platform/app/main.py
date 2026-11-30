"""
app/main.py
────────────
FastAPI application factory.
"""
from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import admin, auth, products, search, users
from app.core.config import get_settings
from app.core.logging import configure_logging, logger
from app.db.init_db import init_db
from app.engine.ai_engine import AIEngine
from app.scheduler.jobs import build_scheduler

settings = get_settings()

# Ensure data/logs directory exists
os.makedirs("data/logs", exist_ok=True)
configure_logging()


# ── Lifespan ──────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info(f"Starting {settings.APP_TITLE} v{settings.APP_VERSION} …")

    # Create DB tables
    await init_db()

    # Select today's featured deals only if not already chosen for today
    engine_inst = AIEngine()
    try:
        from app.db.session import AsyncSessionLocal
        from app.db.repository import ProductRepository
        async with AsyncSessionLocal() as session:
            repo = ProductRepository(session)
            existing_featured = await repo.get_featured_products_today()
            count = await repo.count_active()
            if count > 0 and not existing_featured:
                await engine_inst.select_featured_deals(force=False)
    except Exception as exc:
        logger.warning(f"Initial featured selection skipped: {exc}")

    # Start scheduler
    scheduler = build_scheduler()
    scheduler.start()
    logger.info("Scheduler started.")

    yield  # ← app is running

    # Shutdown
    scheduler.shutdown(wait=False)
    logger.info("Scheduler stopped. Shutting down.")


# ── App factory ───────────────────────────────────────────────────────────────

def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.APP_TITLE,
        version=settings.APP_VERSION,
        description=(
            "Backend API for the AI-powered discount product discovery platform. "
            "Aggregates deals from Flipkart, Myntra, and Alibaba."
        ),
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url="/redoc",
    )

    # CORS (configure origins via CORS_ORIGINS in .env)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Routers
    app.include_router(auth.router)
    app.include_router(users.router)
    app.include_router(products.router)
    app.include_router(search.router)
    app.include_router(admin.router)

    @app.get("/", tags=["Root"])
    async def root():
        return {
            "app": settings.APP_TITLE,
            "version": settings.APP_VERSION,
            "docs": "/docs",
        }

    return app


app = create_app()


# ── Entry point ───────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.APP_HOST,
        port=settings.APP_PORT,
        reload=(settings.APP_ENV == "development"),
        log_level=settings.LOG_LEVEL.lower(),
    )
