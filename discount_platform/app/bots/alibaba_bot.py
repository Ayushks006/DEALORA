"""
app/bots/alibaba_bot.py
────────────────────────
Alibaba / AliExpress integration via the Alibaba Open Platform API.

API: https://developers.alibaba.com/
Key endpoints used:
  - alibaba.affiliate.getHotProducts
  - alibaba.affiliate.searchProducts
  - alibaba.product.get  (product detail)

Requires: ALIBABA_APP_KEY, ALIBABA_APP_SECRET in .env
Prices returned by Alibaba are in USD; we convert to INR using a configurable
exchange rate (defaults to env var ALIBABA_USD_TO_INR, falls back to 84.0).

The bot focuses on products that ship to India and have significant discounts.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import time
from typing import List, Optional
from urllib.parse import urlencode

from app.bots.base import BaseBot, RawProduct
from app.core.config import get_settings
from app.core.logging import logger
from app.models.product import Category, Platform

settings = get_settings()

# Fallback USD → INR rate; override via env var ALIBABA_USD_TO_INR
USD_TO_INR: float = 84.0

ALIBABA_API_URL = "https://gw.api.alibaba.com/openapi/param2/2/portals.open/api.getHotProducts"

SEARCH_CATEGORIES = [
    "Clothing",
    "Electronics",
    "Sports & Entertainment",
    "Health & Beauty",
    "Computer & Office",
    "Phones & Accessories",
    "Home & Garden",
]


class AlibabaBot(BaseBot):
    platform = Platform.ALIBABA

    def __init__(self) -> None:
        super().__init__()
        self._app_key = settings.ALIBABA_APP_KEY
        self._app_secret = settings.ALIBABA_APP_SECRET

    # ── Main entry ────────────────────────────────────────────────────────────

    async def fetch_deals(self) -> List[RawProduct]:
        if not self._app_key or not self._app_secret:
            logger.warning(
                "[alibaba] API credentials not configured. Returning empty list. "
                "Set ALIBABA_APP_KEY and ALIBABA_APP_SECRET in .env"
            )
            return []

        products: list[RawProduct] = []
        seen_ids: set[str] = set()

        for category in SEARCH_CATEGORIES:
            try:
                batch = await self._fetch_category_deals(category)
                for p in batch:
                    if p.source_id not in seen_ids:
                        seen_ids.add(p.source_id)
                        products.append(p)
            except Exception as exc:
                logger.error(f"[alibaba] Category {category!r} failed: {exc}")

        return products

    # ── API calls ─────────────────────────────────────────────────────────────

    async def _fetch_category_deals(
        self, category: str, page_size: int = 50, page_no: int = 1
    ) -> List[RawProduct]:
        """
        Calls alibaba affiliate hot-products endpoint.
        Docs: https://developers.alibaba.com/docs/api.htm?apiId=38  (sample)
        """
        params = {
            "appKey": self._app_key,
            "signMethod": "hmac",
            "timestamp": str(int(time.time() * 1000)),
            "format": "json",
            "v": "2",
            "keywords": category,
            "pageSize": page_size,
            "pageNo": page_no,
            "countryCode": "IN",
            "currency": "INR",
        }
        params["sign"] = self._sign(params)

        resp = await self._get(settings.ALIBABA_BASE_URL + "/portals.open/api.getHotProducts/2", params=params)
        data = resp.json()
        return self._parse_response(data)

    # ── Signing ───────────────────────────────────────────────────────────────

    def _sign(self, params: dict) -> str:
        """HMAC-MD5 signature required by Alibaba Open Platform."""
        sorted_params = sorted(params.items())
        query_string = "".join(f"{k}{v}" for k, v in sorted_params)
        return (
            hmac.new(
                self._app_secret.encode("utf-8"),
                query_string.encode("utf-8"),
                hashlib.md5,
            )
            .hexdigest()
            .upper()
        )

    # ── Parser ────────────────────────────────────────────────────────────────

    def _parse_response(self, data: dict) -> List[RawProduct]:
        products = []
        try:
            # Alibaba API envelope: { "result": { "hits": { "hit": [...] } } }
            hits = (
                data.get("result", {})
                .get("hits", {})
                .get("hit", [])
            )
            for hit in hits:
                p = self._parse_hit(hit)
                if p:
                    products.append(p)
        except Exception as exc:
            logger.warning(f"[alibaba] Parse error: {exc}")
        return products

    def _parse_hit(self, hit: dict) -> Optional[RawProduct]:
        try:
            product_id = str(hit.get("productId") or hit.get("offerId", ""))
            if not product_id:
                return None

            subject = hit.get("subject") or hit.get("title", "Unknown")

            # Price normalisation (USD -> INR when source price is in USD)
            usd_to_inr = settings.ALIBABA_USD_TO_INR
            price_info = hit.get("tradePrice") or hit.get("salePrice") or {}
            if isinstance(price_info, dict):
                source_currency = str(price_info.get("currency", "USD")).upper()
                price_val = float(price_info.get("price", 0) or 0)
            else:
                source_currency = "USD"
                price_val = float(price_info or 0)

            def _to_inr(amount: float, cur: str) -> float:
                return round(amount * usd_to_inr, 2) if cur == "USD" else round(amount, 2)

            discounted_price = _to_inr(price_val, source_currency)

            # Alibaba often provides priceRange; convert max using source currency first
            price_range = hit.get("priceRange", {})
            original_price = 0.0
            if isinstance(price_range, dict):
                max_info = price_range.get("max", {})
                if isinstance(max_info, dict) and max_info.get("price") is not None:
                    mrp_cur = str(max_info.get("currency", source_currency)).upper()
                    mrp_raw = float(max_info.get("price", 0) or 0)
                    original_price = _to_inr(mrp_raw, mrp_cur)
                elif hit.get("originalPrice"):
                    original_price = _to_inr(float(hit["originalPrice"]), source_currency)
            elif hit.get("originalPrice"):
                original_price = _to_inr(float(hit["originalPrice"]), source_currency)

            if original_price <= 0:
                original_price = round(discounted_price * 1.2, 2)

            if discounted_price <= 0 or original_price <= 0 or discounted_price > original_price:
                return None

            disc_pct = self.calc_discount_percent(original_price, discounted_price)
            if disc_pct < settings.AI_MIN_DISCOUNT_PERCENT:
                return None

            images = hit.get("imageInfos", {}).get("imageInfo", [])
            image_url = None
            if images and isinstance(images, list):
                image_url = images[0].get("imageUrl")

            detail_url = hit.get("productDetailUrl") or f"https://www.aliexpress.com/item/{product_id}.html"

            categories_raw = []
            if hit.get("categories"):
                for c in hit["categories"].get("category", []):
                    categories_raw.append(c.get("name", ""))

            tags = categories_raw[:10]
            brand = hit.get("companyName")
            category = self._infer_category(subject, tags, brand=brand)
            expires_at = self.parse_expiry(
                hit.get("promotionEndTime")
                or hit.get("expiresAt")
                or hit.get("dealExpiresAt")
            )

            return RawProduct(
                source_id=product_id,
                platform=Platform.ALIBABA,
                name=subject,
                product_url=detail_url,
                original_price=original_price,
                discounted_price=discounted_price,
                discount_percent=disc_pct,
                image_url=image_url,
                brand=brand,
                category=category,
                tags=tags,
                currency="INR",
                is_available=bool(hit.get("isAvailable", True)),
                deal_expires_at=expires_at,
            )
        except Exception as exc:
            logger.debug(f"[alibaba] Hit parse error: {exc}")
            return None
