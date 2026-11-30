"""
tests/test_deduplicator.py
───────────────────────────
Unit tests for the Deduplicator.
"""
from __future__ import annotations

from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from app.engine.deduplicator import Deduplicator, _name_similarity
from app.models.product import Category, DealStatus, Platform


def _make_product(**kwargs) -> SimpleNamespace:
    defaults = dict(
        id=1,
        source_id="src-1",
        platform=Platform.FLIPKART,
        name="Noise Cancelling Wireless Earbuds",
        product_url="https://example.com/1",
        image_url=None,
        brand="Sony",
        description=None,
        original_price=3000.0,
        discounted_price=1200.0,
        discount_percent=60.0,
        currency="INR",
        category=Category.ELECTRONICS,
        tags="",
        status=DealStatus.ACTIVE,
        is_available=True,
        deal_score=0.6,
        popularity_score=0.5,
        quality_score=0.8,
        price_section=None,
        is_featured=False,
        first_seen_at=datetime.now(timezone.utc),
        last_checked_at=datetime.now(timezone.utc),
        last_updated_at=datetime.now(timezone.utc),
        deal_expires_at=None,
    )
    defaults.update(kwargs)
    return SimpleNamespace(**defaults)


class TestNameSimilarity:
    def test_identical(self):
        assert _name_similarity("wireless earbuds sony", "wireless earbuds sony") == 1.0

    def test_partial(self):
        sim = _name_similarity(
            "Noise Cancelling Wireless Earbuds Sony",
            "Sony Wireless Earbuds Noise Cancelling",
        )
        assert sim > 0.9

    def test_different(self):
        sim = _name_similarity("Running Shoes", "Kitchen Blender")
        assert sim < 0.1


class TestDeduplicator:
    def setup_method(self):
        self.dedup = Deduplicator()

    def test_no_duplicates_same_platform(self):
        """Products from same platform should never be flagged as duplicates."""
        p1 = _make_product(id=1, platform=Platform.FLIPKART, discounted_price=1200.0)
        p2 = _make_product(id=2, platform=Platform.FLIPKART, discounted_price=1200.0)
        result = self.dedup.find_duplicates_to_suppress([p1, p2])
        assert len(result) == 0

    def test_cross_platform_duplicate_suppresses_lower_score(self):
        p1 = _make_product(
            id=1,
            platform=Platform.FLIPKART,
            deal_score=0.8,
            discounted_price=1200.0,
        )
        p2 = _make_product(
            id=2,
            platform=Platform.MYNTRA,
            deal_score=0.5,
            discounted_price=1215.0,
        )
        result = self.dedup.find_duplicates_to_suppress([p1, p2])
        # p2 has lower score → should be suppressed
        assert 2 in result
        assert 1 not in result

    def test_different_products_not_flagged(self):
        p1 = _make_product(
            id=1, platform=Platform.FLIPKART, name="Protein Powder Chocolate 1kg"
        )
        p2 = _make_product(
            id=2, platform=Platform.MYNTRA, name="Denim Slim Fit Jeans Blue"
        )
        result = self.dedup.find_duplicates_to_suppress([p1, p2])
        assert len(result) == 0
