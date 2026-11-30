"""
app/bots/flipkart_bot.py
─────────────────────────
Flipkart Affiliate API integration.

Flipkart exposes products via its Affiliate API:
  GET /affiliate/api/<affiliate_id>/json/all_category_deals_json
  GET /affiliate/api/<affiliate_id>/json/<category>_category_json

Docs: https://affiliate.flipkart.com/

NOTE: Replace FLIPKART_API_KEY and FLIPKART_AFFILIATE_ID in .env with real credentials.
      If the affiliate API is unavailable, set FLIPKART_API_KEY="" and the bot will
      return an empty list (the platform degrades gracefully).
"""
from __future__ import annotations

import hashlib
import json
from typing import List

from app.bots.base import BaseBot, RawProduct
from app.core.config import get_settings
from app.core.logging import logger
from app.models.product import Category, Platform

settings = get_settings()

# Flipkart Affiliate API category endpoints
CATEGORY_ENDPOINTS = [
    "all",
    "mobiles",
    "electronics",
    "computers",
    "clothing",
    "footwear",
    "home_furniture",
    "sports_fitness",
    "health_beauty",
    "books",
]


class FlipkartBot(BaseBot):
    platform = Platform.FLIPKART

    def __init__(self) -> None:
        super().__init__()
        self._base = settings.FLIPKART_BASE_URL
        self._affiliate_id = settings.FLIPKART_AFFILIATE_ID
        self._api_key = settings.FLIPKART_API_KEY

    # ── Main entry ────────────────────────────────────────────────────────────

    async def fetch_deals(self) -> List[RawProduct]:
        if not self._api_key or not self._affiliate_id:
            logger.warning(
                "[flipkart] API credentials not configured. Returning empty list. "
                "Set FLIPKART_API_KEY and FLIPKART_AFFILIATE_ID in .env"
            )
            return []

        products: list[RawProduct] = []
        seen_ids: set[str] = set()

        for category_slug in CATEGORY_ENDPOINTS:
            try:
                batch = await self._fetch_category(category_slug)
                for p in batch:
                    if p.source_id not in seen_ids:
                        seen_ids.add(p.source_id)
                        products.append(p)
            except Exception as exc:
                logger.error(f"[flipkart] Category {category_slug!r} failed: {exc}")

        return products

    # ── Category fetch ────────────────────────────────────────────────────────

    async def _fetch_category(self, category_slug: str) -> List[RawProduct]:
        """
        Flipkart Affiliate API endpoint:
          GET /affiliate/api/{affiliate_id}/json/{category_slug}_category_json
        Returns paginated JSON: { "apiGroups": { ... "apiBlock": [ ... ] } }
        """
        if category_slug == "all":
            url = (
                f"{self._base}/affiliate/api/{self._affiliate_id}/json/"
                "all_category_deals_json"
            )
        else:
            url = (
                f"{self._base}/affiliate/api/{self._affiliate_id}/json/"
                f"{category_slug}_category_json"
            )

        response = await self._get(
            url,
            headers={
                "Fk-Affiliate-Id": self._affiliate_id,
                "Fk-Affiliate-Token": self._api_key,
            },
        )
        data = response.json()
        return self._parse_response(data)

    # ── Parser ────────────────────────────────────────────────────────────────

    def _parse_response(self, data: dict) -> List[RawProduct]:
        """
        Parse Flipkart Affiliate API JSON structure into RawProduct list.
        The API wraps items under apiGroups -> apiBlock -> value -> products.
        """
        products = []

        try:
            api_groups = data.get("apiGroups", {})
            for group_key, group_val in api_groups.items():
                blocks = (
                    group_val.get("apiBlock", [])
                    if isinstance(group_val, dict)
                    else []
                )
                for block in blocks:
                    value = block.get("value", {})
                    items = value.get("products", [])
                    for item in items:
                        p = self._parse_item(item)
                        if p:
                            products.append(p)
        except Exception as exc:
            logger.warning(f"[flipkart] Parse error: {exc}")

        return products

    def _parse_item(self, item: dict) -> RawProduct | None:
        """Map a single Flipkart product dict to RawProduct."""
        try:
            product_base = item.get("productBaseInfo", {})
            product_attrs = product_base.get("productAttributes", {})
            price_info = product_attrs.get("discountedPrice", {})

            # Flipkart returns prices in paise; convert to rupees
            original_paise = float(
                product_attrs.get("maximumRetailPrice", {}).get("amount", 0)
            )
            discounted_paise = float(
                price_info.get("amount", original_paise)
            )

            original_price = original_paise / 100
            discounted_price = discounted_paise / 100

            if original_price <= 0 or discounted_price <= 0:
                return None

            # Skip trivial discounts
            disc_pct = self.calc_discount_percent(original_price, discounted_price)
            if disc_pct < settings.AI_MIN_DISCOUNT_PERCENT:
                return None

            product_url = product_base.get("productUrl", "")
            if not product_url:
                return None

            source_id = product_attrs.get("productId", "")
            if not source_id:
                source_id = hashlib.md5(product_url.encode()).hexdigest()[:16]

            name = product_attrs.get("title", "Unknown")
            description = product_attrs.get("description")
            brand = product_attrs.get("brand")
            tags_raw = product_attrs.get("tags", [])
            if isinstance(tags_raw, str):
                tags_raw = [tags_raw]

            category = self._infer_category(
                name, tags_raw, description=description, brand=brand
            )

            image_urls = product_attrs.get("imageUrls", {})
            image_url = None
            for size in ("700x700", "400x400", "200x200"):
                if size in image_urls:
                    image_url = image_urls[size].get("url")
                    break

            expires_at = self.parse_expiry(
                product_attrs.get("offerEndTime")
                or product_attrs.get("validTill")
                or product_attrs.get("dealExpiresAt")
            )

            return RawProduct(
                source_id=str(source_id),
                platform=Platform.FLIPKART,
                name=name,
                product_url=product_url,
                original_price=original_price,
                discounted_price=discounted_price,
                discount_percent=disc_pct,
                image_url=image_url,
                description=description,
                brand=brand,
                category=category,
                tags=tags_raw[:10],
                currency="INR",
                is_available=bool(product_attrs.get("inStock", True)),
                deal_expires_at=expires_at,
            )
        except Exception as exc:
            logger.debug(f"[flipkart] Skipping item due to parse error: {exc}")
            return None
