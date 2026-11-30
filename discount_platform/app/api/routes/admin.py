"""
app/api/routes/admin.py
────────────────────────
Internal / admin endpoints — trigger collection runs, AI engine,
view logs, and system stats.

In production, protect these with an API key or IP whitelist.
"""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import (
    AIEngineRunResponse,
    CollectionLogSchema,
    CollectionTriggerResponse,
    HealthResponse,
    StatsResponse,
)
from app.bots.orchestrator import CollectionOrchestrator
from app.core.config import get_settings
from app.db.repository import CollectionLogRepository, ProductRepository
from app.db.session import get_db
from app.engine.ai_engine import AIEngine
from app.models.product import Platform

router = APIRouter(prefix="/admin", tags=["Admin"])
settings = get_settings()


def _require_secret(x_admin_secret: str = Header(..., alias="X-Admin-Secret")):
    """Simple shared-secret guard for admin endpoints."""
    if x_admin_secret != settings.APP_SECRET_KEY:
        raise HTTPException(status_code=403, detail="Invalid admin secret.")


# ── Health ────────────────────────────────────────────────────────────────────

@router.get(
    "/health",
    response_model=HealthResponse,
    summary="System health check",
    tags=["Health"],
    include_in_schema=True,
    dependencies=[],  # Health is public
)
async def health(db: AsyncSession = Depends(get_db)):
    try:
        repo = ProductRepository(db)
        count = await repo.count_active()
        db_status = "ok"
    except Exception as exc:
        db_status = f"error: {exc}"
        count = 0

    return HealthResponse(
        status="ok",
        version=settings.APP_VERSION,
        db=db_status,
        active_products=count,
    )


# ── Trigger collection ────────────────────────────────────────────────────────

@router.post(
    "/collect",
    response_model=CollectionTriggerResponse,
    summary="Trigger a collection run for all platforms",
    dependencies=[Depends(_require_secret)],
)
async def trigger_collection(background_tasks: BackgroundTasks):
    """
    Starts collection for all platforms in the background.
    Returns immediately; check /admin/logs for results.
    """
    orchestrator = CollectionOrchestrator()
    engine = AIEngine()

    async def _run():
        summary = await orchestrator.run_all()
        await engine.run_full_pipeline()
        return summary

    background_tasks.add_task(_run)

    return CollectionTriggerResponse(
        status="queued",
        message="Collection run started in background. Check /admin/logs.",
    )


@router.post(
    "/collect/{platform}",
    response_model=CollectionTriggerResponse,
    summary="Trigger collection for a single platform",
    dependencies=[Depends(_require_secret)],
)
async def trigger_platform_collection(platform: Platform, background_tasks: BackgroundTasks):
    orchestrator = CollectionOrchestrator()
    engine = AIEngine()

    async def _run():
        result = await orchestrator.run_platform(platform)
        await engine.run_full_pipeline()
        return result

    background_tasks.add_task(_run)

    return CollectionTriggerResponse(
        status="queued",
        platform=platform.value,
        message=f"Collection run for {platform.value} started in background.",
    )


# ── Trigger AI engine ─────────────────────────────────────────────────────────

@router.post(
    "/engine/score",
    response_model=AIEngineRunResponse,
    summary="Re-score all products",
    dependencies=[Depends(_require_secret)],
)
async def trigger_scoring(background_tasks: BackgroundTasks):
    engine = AIEngine()
    background_tasks.add_task(engine.score_and_assign_sections)
    return AIEngineRunResponse(
        status="queued",
        message="Scoring pipeline started in background.",
    )


@router.post(
    "/engine/featured",
    response_model=AIEngineRunResponse,
    summary="Re-select today's featured deals",
    dependencies=[Depends(_require_secret)],
)
async def trigger_featured_selection(background_tasks: BackgroundTasks):
    engine = AIEngine()
    background_tasks.add_task(engine.select_featured_deals, True)
    return AIEngineRunResponse(
        status="queued",
        message="Featured deal selection started in background.",
    )


@router.post(
    "/engine/deduplicate",
    response_model=AIEngineRunResponse,
    summary="Run deduplication pass",
    dependencies=[Depends(_require_secret)],
)
async def trigger_dedup(background_tasks: BackgroundTasks):
    engine = AIEngine()
    background_tasks.add_task(engine.deduplicate)
    return AIEngineRunResponse(
        status="queued",
        message="Deduplication started in background.",
    )


# ── Logs ──────────────────────────────────────────────────────────────────────

@router.get(
    "/logs",
    response_model=list[CollectionLogSchema],
    summary="Recent collection run logs",
    dependencies=[Depends(_require_secret)],
)
async def get_logs(limit: int = 20, db: AsyncSession = Depends(get_db)):
    repo = CollectionLogRepository(db)
    logs = await repo.get_recent_logs(limit=limit)
    return [CollectionLogSchema.model_validate(log) for log in logs]


# ── Stats ─────────────────────────────────────────────────────────────────────

@router.get(
    "/stats",
    response_model=StatsResponse,
    summary="Platform statistics",
    dependencies=[Depends(_require_secret)],
)
async def get_stats(db: AsyncSession = Depends(get_db)):
    from sqlalchemy import and_, func, select
    from app.models.product import Product

    repo = ProductRepository(db)
    active_total = await repo.count_active()
    featured_today = len(await repo.get_featured_products_today())
    section_counts = await repo.get_price_section_counts()
    price_sections = {str(k): v for k, v in section_counts.items()}

    platform_rows = await db.execute(
        select(Product.platform, func.count())
        .where(and_(*repo._active_conditions()))
        .group_by(Product.platform)
    )
    platforms = {row[0].value: int(row[1]) for row in platform_rows.all()}

    return StatsResponse(
        active_products=active_total,
        featured_today=featured_today,
        price_sections=price_sections,
        platforms=platforms,
    )
