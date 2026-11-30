"""
app/engine/ai_engine.py
────────────────────────
Central AI Engine — the brain of the platform.

Responsibilities:
  1. Categorize & score all active products (DealScorer + CategoryCategorizer)
  2. Run cross-platform duplicate detection (Deduplicator)
  3. Assign price sections (99 / 199 / 399 / 599 / 999 bands)
  4. Select & lock the daily four featured deals (refreshed once per day)
  5. Rank the Picked for You feed (discount, price, popularity, category, user interests)
  6. Expire outdated or stale deals
"""
from __future__ import annotations

from datetime import date
from typing import List, Optional, Sequence

from app.core.config import get_settings
from app.core.logging import logger
from app.db.repository import (
    ProductRepository,
    UserInterestRepository,
    UserRepository,
)
from app.db.session import get_db_session
from app.engine.deduplicator import Deduplicator
from app.engine.scorer import DealScorer
from app.models.product import Category, Product

settings = get_settings()


class AIEngine:
    """
    Orchestrates all AI Engine responsibilities.
    All methods are async and use the shared DB session factory.
    """

    def __init__(self) -> None:
        self._scorer = DealScorer()
        self._deduplicator = Deduplicator()

    # ── Full pipeline ─────────────────────────────────────────────────────────

    async def run_full_pipeline(self) -> dict:
        """
        Called after every collection run (every 2 hours).
        Scores first, reloads updated scores for deduplication, expires stale deals,
        and initializes featured deals only if today has none selected yet.
        """
        logger.info("[AIEngine] Running full pipeline …")

        summary: dict = {}

        # 1. Score, categorize, and assign price sections
        scored = await self.score_and_assign_sections()
        summary["scored"] = scored

        # 2. Deduplicate using freshly persisted deal_scores
        deduped = await self.deduplicate()
        summary["suppressed_duplicates"] = deduped

        # 3. Expire stale/outdated deals
        expired = await self.expire_stale_deals()
        summary["expired"] = expired

        # 4. Initialize today's 4 featured deals if none exist yet (locked once/day)
        featured_ids = await self.select_featured_deals(force=False)
        summary["featured_ids"] = featured_ids

        logger.info(f"[AIEngine] Full pipeline complete: {summary}")
        return summary

    # ── Score & assign sections ───────────────────────────────────────────────

    async def score_and_assign_sections(
        self, products: Optional[Sequence[Product]] = None
    ) -> int:
        """Score all non-expired products and write category, deal_score & price_section."""
        async with get_db_session() as session:
            repo = ProductRepository(session)

            if products is None:
                products = await repo.get_all_active_for_scoring()

            updates = self._scorer.score_products(products)
            await repo.bulk_update_scores(updates)

        logger.info(f"[AIEngine] Scored and sectioned {len(updates)} products.")
        return len(updates)

    # ── Featured deal selection ───────────────────────────────────────────────

    async def select_featured_deals(self, force: bool = False) -> List[int]:
        """
        Select today's four featured deals.
        By default (force=False), keeps today's already-selected deals unchanged
        throughout the day. Pass force=True for the daily midnight refresh or
        explicit admin override.
        """
        async with get_db_session() as session:
            repo = ProductRepository(session)
            if not force:
                existing = await repo.get_featured_products_today()
                if len(existing) >= 4:
                    return [p.id for p in existing]

            logger.info("[AIEngine] Selecting today's featured deals …")
            candidates = await repo.get_active_products(
                min_discount=settings.AI_MIN_DISCOUNT_PERCENT, limit=500
            )

        # Prefer items with images for featured showcase; fall back if catalogue lacks images
        with_images = [p for p in candidates if p.image_url]
        pool = with_images if with_images else list(candidates)

        if not pool:
            logger.warning("[AIEngine] No candidates for featured deals.")
            return []

        selected: list[Product] = []
        used_categories: set[Category] = set()
        sorted_candidates = sorted(pool, key=lambda p: p.deal_score, reverse=True)

        # Pass 1: highest-scoring deal per distinct category
        for product in sorted_candidates:
            if len(selected) >= 4:
                break
            if product.category not in used_categories:
                selected.append(product)
                used_categories.add(product.category)

        # Pass 2: fill remaining slots with top overall scores
        for product in sorted_candidates:
            if len(selected) >= 4:
                break
            if product not in selected:
                selected.append(product)

        featured_ids = [p.id for p in selected[:4]]

        async with get_db_session() as session:
            repo = ProductRepository(session)
            await repo.set_featured_products(featured_ids)

        logger.info(
            f"[AIEngine] Featured deals set for {date.today().isoformat()}: "
            f"{featured_ids}"
        )
        return featured_ids

    # ── Deduplication ─────────────────────────────────────────────────────────

    async def deduplicate(
        self, products: Optional[Sequence[Product]] = None
    ) -> int:
        async with get_db_session() as session:
            repo = ProductRepository(session)

            if products is None:
                products = await repo.get_all_active_for_scoring()

            to_suppress = self._deduplicator.find_duplicates_to_suppress(products)

            if to_suppress:
                await repo.mark_expired(to_suppress)

        return len(to_suppress)

    # ── Expire stale deals ────────────────────────────────────────────────────

    async def expire_stale_deals(self) -> int:
        """
        Mark products whose deal_expires_at has passed or whose last_checked_at
        exceeds DEAL_STALE_HOURS as EXPIRED.
        """
        async with get_db_session() as session:
            repo = ProductRepository(session)
            ids = await repo.find_expired_or_stale_ids(settings.DEAL_STALE_HOURS)
            if ids:
                await repo.mark_expired(ids)

        if ids:
            logger.info(f"[AIEngine] Expired {len(ids)} stale deals.")
        return len(ids)

    # ── Picked for You ────────────────────────────────────────────────────────

    async def get_picked_for_you(
        self,
        categories: Optional[List[Category]] = None,
        interests: Optional[List[str]] = None,
        user_id: Optional[int] = None,
        limit: int = 40,
        offset: int = 0,
    ) -> tuple[Sequence[Product], int]:
        """
        Return AI-ranked Picked for You feed as (items, total).
        Uses explicit `interests` keywords and/or stored `UserInterest` weights
        + `preferred_categories` when `user_id` is provided.
        """
        user_weights: dict[str, float] = {}
        preferred_cats: set[Category] = set()

        async with get_db_session() as session:
            repo = ProductRepository(session)
            if user_id is not None:
                user = await UserRepository(session).get_by_id(user_id)
                if user and user.preferred_categories:
                    for raw_cat in user.preferred_categories.split(","):
                        try:
                            preferred_cats.add(Category(raw_cat.strip()))
                        except ValueError:
                            pass
                stored_interests = await UserInterestRepository(session).get_user_interests(user_id)
                for ui in stored_interests:
                    if ui.category_name:
                        user_weights[ui.category_name] = float(ui.interest_weight)

            if not interests and not user_weights and not preferred_cats:
                return await repo.get_active_products_with_total(
                    category=categories[0] if categories and len(categories) == 1 else None,
                    limit=limit,
                    offset=offset,
                ) if (categories and len(categories) == 1) else await self._picked_filtered(
                    repo, categories, limit, offset
                )

            candidates = await repo.get_all_active_candidates(limit=1000)

        interest_terms = [t.strip().lower() for t in (interests or []) if t.strip()]
        cat_set = set(categories or [])

        def _rank_key(product: Product) -> float:
            score = float(product.deal_score)
            if cat_set and product.category in cat_set:
                score += 0.25
            if product.category in preferred_cats:
                score += 0.20
            if product.category.value in user_weights:
                score += min(0.40, 0.15 * user_weights[product.category.value])
            if interest_terms:
                haystack = " ".join(
                    filter(
                        None,
                        [
                            product.name,
                            product.brand,
                            product.tags,
                            product.category.value,
                        ],
                    )
                ).lower()
                matches = sum(1 for term in interest_terms if term in haystack)
                if matches:
                    score += min(0.35, 0.15 * matches)
            return score

        if cat_set:
            filtered = [p for p in candidates if p.category in cat_set]
        else:
            filtered = list(candidates)

        ranked = sorted(filtered, key=_rank_key, reverse=True)
        total = len(ranked)
        return ranked[offset : offset + limit], total

    @staticmethod
    async def _picked_filtered(
        repo: ProductRepository,
        categories: Optional[List[Category]],
        limit: int,
        offset: int,
    ) -> tuple[Sequence[Product], int]:
        items = await repo.get_picked_for_you(
            categories=categories, limit=limit, offset=offset
        )
        # Count matching products cleanly
        if not categories:
            total = await repo.count_active()
        else:
            counts = await repo.get_category_counts()
            total = sum(counts.get(c, 0) for c in categories)
        return items, total
