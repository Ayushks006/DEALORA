"""
tests/test_bots.py
───────────────────
Unit tests for bot validation and base utilities.
"""
from __future__ import annotations

import pytest

from app.bots.base import BaseBot, RawProduct
from app.bots.orchestrator import CollectionOrchestrator
from app.models.product import Category, Platform


class TestRawProductToDict:
    def test_basic_conversion(self):
        raw = RawProduct(
            source_id="abc123",
            platform=Platform.FLIPKART,
            name="Wireless Earphones",
            product_url="https://flipkart.com/p/abc123",
            original_price=2999.0,
            discounted_price=999.0,
            discount_percent=66.7,
            image_url="https://img.flipkart.com/earphones.jpg",
            brand="Sony",
            category=Category.ELECTRONICS,
            tags=["electronics", "audio"],
            currency="INR",
        )
        d = raw.to_db_dict()
        assert d["source_id"] == "abc123"
        assert d["platform"] == Platform.FLIPKART
        assert d["discount_percent"] == 66.7
        assert d["tags"] == "electronics,audio"

    def test_empty_tags(self):
        raw = RawProduct(
            source_id="xyz",
            platform=Platform.MYNTRA,
            name="Denim Jeans",
            product_url="https://myntra.com/jeans",
            original_price=1500.0,
            discounted_price=600.0,
            discount_percent=60.0,
        )
        d = raw.to_db_dict()
        assert d["tags"] is None


class TestDiscountCalculation:
    def test_standard_discount(self):
        result = BaseBot.calc_discount_percent(1000.0, 500.0)
        assert result == 50.0

    def test_zero_original(self):
        result = BaseBot.calc_discount_percent(0.0, 500.0)
        assert result == 0.0

    def test_no_discount(self):
        result = BaseBot.calc_discount_percent(1000.0, 1000.0)
        assert result == 0.0


class TestCategoryInference:
    def test_electronics(self):
        cat = BaseBot._infer_category("Samsung Mobile Phone", [])
        assert cat == Category.ELECTRONICS

    def test_gaming(self):
        cat = BaseBot._infer_category("Xbox Gaming Controller PS5", [])
        assert cat == Category.GAMING

    def test_health(self):
        cat = BaseBot._infer_category("Whey Protein Powder 1kg", ["supplement"])
        assert cat == Category.HEALTH_NUTRITION

    def test_clothing(self):
        cat = BaseBot._infer_category("Men's Cotton T-shirt", [])
        assert cat == Category.CLOTHING

    def test_skincare_cream_not_ram(self):
        cat = BaseBot._infer_category("Hydrating Face Cream SPF 50", [])
        assert cat == Category.SKINCARE

    def test_gaming_mouse_is_gaming(self):
        cat = BaseBot._infer_category("RGB Gaming Mouse & Mousepad", [])
        assert cat == Category.GAMING

    def test_cpu_is_computer_components(self):
        cat = BaseBot._infer_category("AMD Ryzen 5 5600 CPU Processor", [])
        assert cat == Category.COMPUTER_COMPONENTS

    def test_fallback_other(self):
        cat = BaseBot._infer_category("Random Product XYZ", [])
        assert cat == Category.OTHER


class TestBotParsers:
    def test_flipkart_parser(self):
        from app.bots.flipkart_bot import FlipkartBot

        bot = FlipkartBot()
        payload = {
            "apiGroups": {
                "affiliate": {
                    "apiBlock": [
                        {
                            "value": {
                                "products": [
                                    {
                                        "productBaseInfo": {
                                            "productUrl": "https://flipkart.com/item/1",
                                            "productAttributes": {
                                                "productId": "FK100",
                                                "title": "Rolled Oats 1kg Pack",
                                                "brand": "Quaker",
                                                "description": "Wholegrain healthy oats",
                                                "maximumRetailPrice": {"amount": 30000},
                                                "discountedPrice": {"amount": 19900},
                                                "imageUrls": {"400x400": {"url": "https://img/oats.jpg"}},
                                                "tags": ["oats", "breakfast"],
                                                "inStock": True,
                                            },
                                        }
                                    }
                                ]
                            }
                        }
                    ]
                }
            }
        }
        items = bot._parse_response(payload)
        assert len(items) == 1
        assert items[0].source_id == "FK100"
        assert items[0].original_price == 300.0
        assert items[0].discounted_price == 199.0
        assert items[0].category == Category.HEALTH_NUTRITION
        assert items[0].image_url == "https://img/oats.jpg"

    def test_myntra_parser_out_of_stock_empty_sizes(self):
        from app.bots.myntra_bot import MyntraBot

        bot = MyntraBot()
        item = {
            "productId": 999,
            "productName": "Slim Fit Denim Jacket",
            "brand": "Roadster",
            "price": {"mrp": 2000, "discounted": 999},
            "slug": "jackets/roadster/999/buy",
            "images": [{"src": "https://img.myntra.com/j.jpg"}],
            "sizes": [],
        }
        parsed = bot._parse_item(item)
        assert parsed is not None
        assert parsed.is_available is False
        assert parsed.category == Category.CLOTHING
        assert parsed.discounted_price == 999.0

    def test_alibaba_parser_usd_to_inr_mrp(self):
        from app.bots.alibaba_bot import AlibabaBot

        bot = AlibabaBot()
        payload = {
            "result": {
                "hits": {
                    "hit": [
                        {
                            "productId": "ALI55",
                            "subject": "Mechanical Gaming Keyboard RGB",
                            "tradePrice": {"currency": "USD", "price": "10.0"},
                            "priceRange": {"max": {"currency": "USD", "price": "20.0"}},
                            "imageInfos": {"imageInfo": [{"imageUrl": "https://img.ali/kbd.jpg"}]},
                            "productDetailUrl": "https://aliexpress.com/item/ALI55.html",
                            "companyName": "TechGear",
                        }
                    ]
                }
            }
        }
        items = bot._parse_response(payload)
        assert len(items) == 1
        assert items[0].discounted_price == 840.0
        assert items[0].original_price == 1680.0
        assert items[0].discount_percent == 50.0
        assert items[0].category == Category.GAMING


class TestOrchestrator:
    def test_validate_valid_product(self):
        raw = RawProduct(
            source_id="ok1",
            platform=Platform.FLIPKART,
            name="Good Product Name",
            product_url="https://flipkart.com/p/1",
            original_price=1000.0,
            discounted_price=500.0,
            discount_percent=50.0,
        )
        assert CollectionOrchestrator._validate(raw) is True

    def test_validate_missing_url(self):
        raw = RawProduct(
            source_id="bad1",
            platform=Platform.FLIPKART,
            name="Good Name",
            product_url="",
            original_price=1000.0,
            discounted_price=500.0,
            discount_percent=50.0,
        )
        assert CollectionOrchestrator._validate(raw) is False

    def test_validate_low_discount(self):
        raw = RawProduct(
            source_id="bad2",
            platform=Platform.FLIPKART,
            name="Good Name Too",
            product_url="https://example.com",
            original_price=100.0,
            discounted_price=98.0,
            discount_percent=2.0,
        )
        assert CollectionOrchestrator._validate(raw) is False

    def test_validate_discounted_higher_than_original(self):
        raw = RawProduct(
            source_id="bad3",
            platform=Platform.FLIPKART,
            name="Weird Product",
            product_url="https://example.com",
            original_price=100.0,
            discounted_price=200.0,
            discount_percent=50.0,
        )
        assert CollectionOrchestrator._validate(raw) is False
