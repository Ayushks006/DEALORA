"""
app/scheduler/jobs.py
──────────────────────
APScheduler job definitions.

Schedule:
  - Featured deals:  Once per day at midnight
  - Price sections:  Every 2 hours
  - Picked for You:  Every 2 hours
  - Collection bots: Every 2 hours
"""
from __future__ import annotations

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger

from app.bots.orchestrator import CollectionOrchestrator
from app.core.config import get_settings
from app.core.logging import logger
from app.engine.ai_engine import AIEngine

settings = get_settings()


# ── Job functions ─────────────────────────────────────────────────────────────

async def job_collect_all():
    """Run all platform bots and persist products."""
    logger.info("[Scheduler] Running: collection (all platforms)")
    try:
        orchestrator = CollectionOrchestrator()
        summary = await orchestrator.run_all()
        logger.info(f"[Scheduler] Collection done: {summary}")
    except Exception as exc:
        logger.error(f"[Scheduler] Collection failed: {exc}")


async def job_ai_pipeline():
    """Score, section-assign, and deduplicate products."""
    logger.info("[Scheduler] Running: AI pipeline (score + sections + dedup)")
    try:
        engine = AIEngine()
        summary = await engine.run_full_pipeline()
        logger.info(f"[Scheduler] AI pipeline done: {summary}")
    except Exception as exc:
        logger.error(f"[Scheduler] AI pipeline failed: {exc}")


async def job_select_featured():
    """Select today's four featured deals. Runs once per day."""
    logger.info("[Scheduler] Running: featured deal selection")
    try:
        engine = AIEngine()
        ids = await engine.select_featured_deals(force=True)
        logger.info(f"[Scheduler] Featured deals selected: {ids}")
    except Exception as exc:
        logger.error(f"[Scheduler] Featured selection failed: {exc}")


async def job_collection_then_ai():
    """Combined: collect → AI pipeline. Called every 2 hours."""
    await job_collect_all()
    await job_ai_pipeline()


# ── Scheduler factory ─────────────────────────────────────────────────────────

def build_scheduler() -> AsyncIOScheduler:
    scheduler = AsyncIOScheduler(timezone="Asia/Kolkata")

    # ── Every 2 hours: collect all platforms + run AI pipeline
    scheduler.add_job(
        func=job_collection_then_ai,
        trigger=IntervalTrigger(hours=settings.AI_SECTION_REFRESH_INTERVAL_HOURS),
        id="collect_and_ai",
        name="Collect All + AI Pipeline",
        replace_existing=True,
        misfire_grace_time=300,
    )

    # ── Once per day at midnight: select featured deals
    scheduler.add_job(
        func=job_select_featured,
        trigger=CronTrigger(
            hour=settings.AI_FEATURED_REFRESH_HOUR,
            minute=0,
            timezone="Asia/Kolkata",
        ),
        id="select_featured",
        name="Select Featured Deals (Daily)",
        replace_existing=True,
        misfire_grace_time=600,
    )

    return scheduler
