"""
app/engine/deduplicator.py
───────────────────────────
Duplicate-detection pipeline.

After bots ingest products from multiple platforms, the same physical product
may appear across Flipkart, Myntra, and Alibaba.  This module identifies
near-duplicates using:

  1. Exact source_id + platform match  → handled by DB UNIQUE constraint
  2. Name similarity (fuzzy token matching)
  3. Same discounted price ± 1% and similar name

The deduplicator marks lower-scored duplicates as EXPIRED so they don't appear
in listings, keeping only the best deal for a given product.
"""
from __future__ import annotations

import re
from typing import Sequence

from app.core.logging import logger
from app.models.product import DealStatus, Product


def _tokenise(text: str) -> set[str]:
    """Lower-case alpha-numeric tokens, length ≥ 3."""
    return {
        t for t in re.split(r"\W+", text.lower()) if len(t) >= 3
    }


def _name_similarity(a: str, b: str) -> float:
    """Jaccard similarity of token sets."""
    tokens_a = _tokenise(a)
    tokens_b = _tokenise(b)
    if not tokens_a or not tokens_b:
        return 0.0
    intersection = tokens_a & tokens_b
    union = tokens_a | tokens_b
    return len(intersection) / len(union)


class Deduplicator:
    """
    Given a list of active products, returns the IDs of lower-quality duplicates
    that should be suppressed (marked EXPIRED).
    """

    NAME_SIMILARITY_THRESHOLD = 0.75   # ≥75% token overlap → candidate duplicate
    PRICE_TOLERANCE_PCT = 0.05         # ±5% price match

    def find_duplicates_to_suppress(
        self, products: Sequence[Product]
    ) -> list[int]:
        """
        Returns a list of product IDs to be suppressed.
        O(n²) — acceptable for typical catalogue sizes (< 50k products).
        For very large catalogues, replace with TF-IDF + cosine similarity index.
        """
        active = [p for p in products if p.status == DealStatus.ACTIVE]
        to_suppress: set[int] = set()

        logger.info(f"[deduplicator] Checking {len(active)} active products for duplicates …")

        for i in range(len(active)):
            if active[i].id in to_suppress:
                continue
            for j in range(i + 1, len(active)):
                if active[j].id in to_suppress:
                    continue
                if self._are_duplicates(active[i], active[j]):
                    # Keep the product with higher deal_score
                    loser = (
                        active[j]
                        if active[i].deal_score >= active[j].deal_score
                        else active[i]
                    )
                    to_suppress.add(loser.id)
                    logger.debug(
                        f"[deduplicator] Suppressing id={loser.id} "
                        f"({loser.name!r}) as duplicate."
                    )

        logger.info(f"[deduplicator] Found {len(to_suppress)} duplicates to suppress.")
        return list(to_suppress)

    def _are_duplicates(self, a: Product, b: Product) -> bool:
        # Same platform products are never cross-platform duplicates
        if a.platform == b.platform:
            return False

        name_sim = _name_similarity(a.name, b.name)
        if name_sim < self.NAME_SIMILARITY_THRESHOLD:
            return False

        # Price check: within tolerance
        avg_price = (a.discounted_price + b.discounted_price) / 2
        if avg_price <= 0:
            return False
        price_diff_pct = abs(a.discounted_price - b.discounted_price) / avg_price
        return price_diff_pct <= self.PRICE_TOLERANCE_PCT
