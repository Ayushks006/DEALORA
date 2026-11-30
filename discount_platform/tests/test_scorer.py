"""
tests/test_scorer.py
─────────────────────
Unit tests for the DealScorer.
"""
from __future__ import annotations

from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from app.engine.scorer import DealScorer
from app.models.product import Category, DealStatus, Platform


def _make_product(**kwargs) -> SimpleNamespace:
    defaults = dict(
        id=1,
        source_id="test-001",
        platform=Platform.FLIPKART,
        name="Test Product Super Good",
        product_url="https://example.com/p/1",
        image_url="https://example.com/img/1.jpg",
        brand="TestBrand",
        description="A great test product with detailed description",
        original_price=1000.0,
        discounted_price=499.0,
        discount_percent=50.1,
        currency="INR",
        category=Category.ELECTRONICS,
        status=DealStatus.ACTIVE,
        is_available=True,
        deal_score=0.0,
        popularity_score=0.7,
        quality_score=0.0,
        price_section=None,
        is_featured=False,
        first_seen_at=datetime.now(timezone.utc),
        last_checked_at=datetime.now(timezone.utc),
        last_updated_at=datetime.now(timezone.utc),
        tags="electronics,gadget",
        deal_expires_at=None,
    )
    defaults.update(kwargs)
    return SimpleNamespace(**defaults)


class TestDealScorer:
    def setup_method(self):
        self.scorer = DealScorer()

    def test_score_returns_list(self):
        products = [_make_product(id=i) for i in range(1, 4)]
        updates = self.scorer.score_products(products)
        assert len(updates) == 3

    def test_score_range(self):
        p = _make_product(discount_percent=80.0, discounted_price=200.0)
        updates = self.scorer.score_products([p])
        score = updates[0]["deal_score"]
        assert 0.0 <= score <= 1.0

    def test_higher_discount_scores_higher(self):
        p_low = _make_product(id=1, discount_percent=10.0)
        p_high = _make_product(id=2, discount_percent=80.0)
        updates = {u["id"]: u["deal_score"] for u in self.scorer.score_products([p_low, p_high])}
        assert updates[2] > updates[1]

    def test_price_section_assignment_99(self):
        p = _make_product(id=1, discounted_price=99.0)
        updates = self.scorer.score_products([p])
        assert updates[0]["price_section"] == 99

    def test_price_section_assignment_199(self):
        p = _make_product(id=1, discounted_price=190.0)
        updates = self.scorer.score_products([p])
        assert updates[0]["price_section"] == 199

    def test_price_section_none_for_outlier(self):
        p = _make_product(id=1, discounted_price=5000.0)
        updates = self.scorer.score_products([p])
        assert updates[0]["price_section"] is None

    def test_empty_input(self):
        assert self.scorer.score_products([]) == []

    def test_quality_score_full(self):
        p = _make_product()
        q = DealScorer._quality_score(p)
        assert q == 1.0

    def test_quality_score_missing_image(self):
        p = _make_product(image_url=None)
        q = DealScorer._quality_score(p)
        assert q < 1.0
