"""
app/engine/scorer.py
─────────────────────
Deal scoring engine.

Computes a composite deal_score for each product that drives:
  - Featured Deal selection  (top 4)
  - Price section ranking
  - Picked for You ordering

Score components (each normalised to 0-1):
  discount_score   = discount_percent / 100
  price_score      = inverse of price position (cheaper = higher for a band)
  popularity_score = external signal (reviews, ratings) if available, else neutral
  freshness_score  = how recently the deal was added (decays over time)
  quality_score    = validated by quality signals (name completeness, image, etc.)

Final score = weighted sum of the above components.
"""
from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Sequence

from app.core.config import get_settings
from app.core.logging import logger
from app.engine.categorizer import categorize_product
from app.models.product import Category, Product

settings = get_settings()

# ── Weights ───────────────────────────────────────────────────────────────────
WEIGHT_DISCOUNT = 0.40
WEIGHT_PRICE = 0.10
WEIGHT_POPULARITY = 0.20
WEIGHT_FRESHNESS = 0.15
WEIGHT_QUALITY = 0.15


class DealScorer:
    """
    Stateless scoring engine.
    Call score_products() with a list of Product ORM objects;
    it returns a list of score dicts ready for bulk_update_scores().
    """

    def score_products(self, products: Sequence[Product]) -> list[dict]:
        """
        Score all products and return update dicts.
        Each dict: { "id": int, "deal_score": float,
                     "price_section": int | None, "quality_score": float }
        """
        if not products:
            return []

        updates = []
        now = datetime.now(timezone.utc)

        for product in products:
            d_score = self._discount_score(product.discount_percent)
            p_score = self._price_score(product.discounted_price)
            pop_score = self._popularity_score(product)
            fresh_score = self._freshness_score(product.first_seen_at, now)
            q_score = self._quality_score(product)

            composite = (
                WEIGHT_DISCOUNT * d_score
                + WEIGHT_PRICE * p_score
                + WEIGHT_POPULARITY * pop_score
                + WEIGHT_FRESHNESS * fresh_score
                + WEIGHT_QUALITY * q_score
            )

            price_section = self._assign_price_section(product.discounted_price)
            category = product.category
            if category == Category.OTHER:
                tags = [t.strip() for t in (product.tags or "").split(",") if t.strip()]
                category = categorize_product(
                    name=product.name,
                    tags=tags,
                    description=product.description,
                    brand=product.brand,
                )

            updates.append(
                {
                    "id": product.id,
                    "category": category,
                    "deal_score": round(composite, 6),
                    "discount_score": round(d_score, 6),
                    "price_score": round(p_score, 6),
                    "popularity_score": round(pop_score, 6),
                    "freshness_score": round(fresh_score, 6),
                    "quality_score": round(q_score, 6),
                    "price_section": price_section,
                }
            )

        logger.debug(f"[scorer] Scored {len(updates)} products.")
        return updates

    # ── Component scorers ─────────────────────────────────────────────────────

    @staticmethod
    def _discount_score(discount_percent: float) -> float:
        """Higher discount → higher score. Clipped to [0, 1]."""
        return min(discount_percent / 100.0, 1.0)

    @staticmethod
    def _price_score(price: float) -> float:
        """
        Products under ₹200 score highest; score diminishes logarithmically.
        Inverse log scale so cheap-but-discounted items are rewarded.
        """
        if price <= 0:
            return 0.0
        # Score = 1 - log(price) / log(max_price); cap max at 50000
        max_price = 50_000.0
        return max(0.0, 1.0 - math.log(price + 1) / math.log(max_price + 1))

    @staticmethod
    def _popularity_score(product: Product) -> float:
        """
        Uses stored popularity_score from previous pass or external data.
        Returns 0.5 (neutral) if no external signal is available.
        """
        if product.popularity_score and product.popularity_score > 0:
            return min(product.popularity_score, 1.0)
        return 0.5  # neutral prior

    @staticmethod
    def _freshness_score(first_seen: datetime, now: datetime) -> float:
        """
        Deals added within the last 2 hours score 1.0.
        Score decays exponentially with half-life of 24 hours.
        """
        if first_seen.tzinfo is None:
            first_seen = first_seen.replace(tzinfo=timezone.utc)
        age_hours = (now - first_seen).total_seconds() / 3600
        half_life = 24.0
        return math.exp(-0.693 * age_hours / half_life)  # 0.693 ≈ ln(2)

    @staticmethod
    def _quality_score(product: Product) -> float:
        """
        Heuristic data-quality score based on completeness of product data.
        """
        score = 0.0
        if product.name and len(product.name) > 10:
            score += 0.3
        if product.image_url:
            score += 0.3
        if product.brand:
            score += 0.2
        if product.description and len(product.description) > 20:
            score += 0.2
        return score

    # ── Price section assignment ──────────────────────────────────────────────

    @staticmethod
    def _assign_price_section(price: float) -> int | None:
        """
        Assign the product to the nearest price-band center:
        99 / 199 / 399 / 599 / 999
        Uses tolerance from settings (default ±20%).
        Returns None if price falls outside all bands.
        """
        centers = settings.PRICE_BAND_CENTERS  # e.g. [99, 199, 399, 599, 999]
        tolerance_pct = settings.PRICE_BAND_TOLERANCE_PERCENT / 100.0

        best_center = None
        best_distance = float("inf")

        for center in centers:
            low = center * (1 - tolerance_pct)
            high = center * (1 + tolerance_pct)
            if low <= price <= high:
                distance = abs(price - center)
                if distance < best_distance:
                    best_distance = distance
                    best_center = center

        return best_center
