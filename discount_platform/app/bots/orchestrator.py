"""
app/bots/orchestrator.py
─────────────────────────
Runs all platform bots, validates raw output, and persists products to the DB.
Called by the scheduler and the /admin/collect API endpoint.
"""
from __future__ import annotations

import asyncio
from typing import List

from app.bots.base import RawProduct
from app.bots.flipkart_bot import FlipkartBot
from app.bots.myntra_bot import MyntraBot
from app.bots.alibaba_bot import AlibabaBot
from app.core.config import get_settings
from app.core.logging import logger
from app.db.repository import CollectionLogRepository, ProductRepository
from app.db.session import get_db_session
from app.models.product import DealStatus, Platform

settings = get_settings()

BOT_REGISTRY = {
    Platform.FLIPKART: FlipkartBot,
    Platform.MYNTRA: MyntraBot,
    Platform.ALIBABA: AlibabaBot,
}


class CollectionOrchestrator:
    """
    Coordinates all bots:
      1. Run each bot concurrently.
      2. Validate and de-duplicate raw products.
      3. Upsert to database.
      4. Log the run.
    """

    async def run_all(self) -> dict:
        """Run all platform bots and return a summary dict."""
        logger.info("CollectionOrchestrator: starting full collection run …")
        tasks = [self._run_platform(platform) for platform in BOT_REGISTRY]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        summary = {}
        for platform, result in zip(BOT_REGISTRY.keys(), results):
            if isinstance(result, Exception):
                logger.error(f"Platform {platform.value} run raised: {result}")
                summary[platform.value] = {"error": str(result)}
            else:
                summary[platform.value] = result

        logger.info(f"CollectionOrchestrator: finished. Summary: {summary}")
        return summary

    async def run_platform(self, platform: Platform) -> dict:
        """Run a single platform bot."""
        return await self._run_platform(platform)

    # ── Internal ──────────────────────────────────────────────────────────────

    async def _run_platform(self, platform: Platform) -> dict:
        bot_cls = BOT_REGISTRY[platform]
        bot = bot_cls()

        async with get_db_session() as session:
            log_repo = CollectionLogRepository(session)
            log = await log_repo.start_run(platform)

        try:
            raw_products = await bot.run()
        except Exception as exc:
            async with get_db_session() as session:
                log_repo = CollectionLogRepository(session)
                await log_repo.finish_run(
                    log.id,
                    collection_status="failed",
                    errors=1,
                    notes=str(exc),
                )
            raise

        # Validate & persist
        stats = await self._persist(platform, raw_products, log.id)
        return stats

    async def _persist(
        self, platform: Platform, raw_products: List[RawProduct], log_id: int
    ) -> dict:
        """Validate raw products and upsert to DB."""
        new_count = updated_count = expired_count = error_count = 0
        valid_products = [p for p in raw_products if self._validate(p)]

        # Chunk to avoid overwhelming the DB session
        chunk_size = 100
        async with get_db_session() as session:
            repo = ProductRepository(session)
            for i in range(0, len(valid_products), chunk_size):
                chunk = valid_products[i : i + chunk_size]
                for raw in chunk:
                    try:
                        status = (
                            DealStatus.ACTIVE
                            if raw.is_available
                            else DealStatus.OUT_OF_STOCK
                        )
                        if not raw.is_available:
                            expired_count += 1
                        _, created = await repo.upsert_product(
                            {
                                **raw.to_db_dict(),
                                "status": status,
                            }
                        )
                        if created:
                            new_count += 1
                        else:
                            updated_count += 1
                    except Exception as exc:
                        logger.warning(f"[{platform.value}] Upsert failed: {exc}")
                        error_count += 1

            log_repo = CollectionLogRepository(session)
            await log_repo.finish_run(
                log_id,
                collection_status="completed",
                products_fetched=len(raw_products),
                products_new=new_count,
                products_updated=updated_count,
                products_expired=expired_count,
                rejected_products=len(raw_products) - len(valid_products),
                errors=error_count,
            )

        logger.info(
            f"[{platform.value}] Persisted: {new_count} new, "
            f"{updated_count} updated, {expired_count} unavailable, {error_count} errors."
        )
        return {
            "fetched": len(raw_products),
            "valid": len(valid_products),
            "new": new_count,
            "updated": updated_count,
            "unavailable": expired_count,
            "errors": error_count,
        }

    @staticmethod
    def _validate(raw: RawProduct) -> bool:
        """Basic data quality checks."""
        if not raw.source_id or not raw.name or not raw.product_url:
            return False
        if raw.original_price <= 0 or raw.discounted_price <= 0:
            return False
        if raw.discounted_price > raw.original_price:
            return False
        if raw.discount_percent < settings.AI_MIN_DISCOUNT_PERCENT:
            return False
        if len(raw.name.strip()) < 3:
            return False
        return True
