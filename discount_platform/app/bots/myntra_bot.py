"""
app/bots/myntra_bot.py
───────────────────────
Myntra integration.

Myntra does not publish a free public API for external partners.
This bot uses Myntra's internal catalogue search endpoint, which is the same
endpoint the Myntra website uses.  Access must comply with Myntra's Terms of
Service.  For a production deployment, replace with an official affiliate or
partner API if one becomes available.

Endpoint:
  GET https://www.myntra.com/gateway/v2/product/list
  Params: rawQuery, sort, f (filters JSON), p (page), rows

If MYNTRA_API_KEY is configured (future official API), the bot uses that path.
"""
from __future__ import annotations

import hashlib
from typing import List
from urllib.parse import quote_plus

from app.bots.base import BaseBot, RawProduct
from app.core.config import get_settings
from app.core.logging import logger
from app.models.product import Category, DealStatus, Platform

settings = get_settings()

# Categories / search terms to cycle through
SEARCH_TERMS = [
    "men clothing sale",
    "women clothing sale",
    "footwear sale",
    "accessories sale",
    "activewear sale",
    "skincare sale",
    "bags sale",
]

MYNTRA_SEARCH_URL = "https://www.myntra.com/gateway/v2/product/list"


class MyntraBot(BaseBot):
    platform = Platform.MYNTRA

    def __init__(self) -> None:
        super().__init__()
        self._api_key = settings.MYNTRA_API_KEY

    # ── Main entry ────────────────────────────────────────────────────────────

    async def fetch_deals(self) -> List[RawProduct]:
        products: list[RawProduct] = []
        seen_ids: set[str] = set()

        for term in SEARCH_TERMS:
            try:
                batch = await self._search_products(term)
                for p in batch:
                    if p.source_id not in seen_ids:
                        seen_ids.add(p.source_id)
                        products.append(p)
            except Exception as exc:
                logger.error(f"[myntra] Search for {term!r} failed: {exc}")

        return products

    # ── Search request ────────────────────────────────────────────────────────

    async def _search_products(self, query: str, pages: int = 3) -> List[RawProduct]:
        """Paginated search over Myntra's catalogue."""
        all_products = []
        rows = 50

        for page in range(1, pages + 1):
            params = {
                "rawQuery": query,
                "sort": "popularity",
                "p": page,
                "rows": rows,
            }

            # If official API key is present, use partner endpoint
            if self._api_key:
                url = settings.MYNTRA_BASE_URL + "/products/search"
                headers = {
                    "Authorization": f"Bearer {self._api_key}",
                    "Content-Type": "application/json",
                }
                try:
                    resp = await self._get(url, params=params, headers=headers)
                    data = resp.json()
                except Exception:
                    break
            else:
                # Fallback: Myntra internal catalogue endpoint
                headers = {
                    "Accept": "application/json",
                    "X-Myntraweb-Platform": "desktop",
                    "Referer": "https://www.myntra.com/",
                }
                try:
                    resp = await self._get(
                        MYNTRA_SEARCH_URL, params=params, headers=headers
                    )
                    data = resp.json()
                except Exception as exc:
                    logger.warning(f"[myntra] Page {page} failed: {exc}")
                    break

            items = self._extract_items(data)
            if not items:
                break

            for item in items:
                p = self._parse_item(item)
                if p:
                    all_products.append(p)

        return all_products

    # ── Parser helpers ────────────────────────────────────────────────────────

    def _extract_items(self, data: dict) -> list:
        """Navigate Myntra response JSON to the product list."""
        # Official API shape: { "products": [...] }
        if "products" in data:
            return data["products"]
        # Internal catalogue shape: { "searchData": { "results": { "products": [...] } } }
        try:
            return (
                data.get("searchData", {})
                .get("results", {})
                .get("products", [])
            )
        except Exception:
            return []

    def _parse_item(self, item: dict) -> RawProduct | None:
        try:
            pid = str(item.get("productId") or item.get("id", ""))
            if not pid:
                pid = hashlib.md5(str(item).encode()).hexdigest()[:16]

            name = item.get("productName") or item.get("name", "Unknown")
            brand = item.get("brand") or item.get("brandName", "")

            # Price handling
            price_info = item.get("price", {})
            if isinstance(price_info, dict):
                original_price = float(
                    price_info.get("mrp") or price_info.get("max", 0)
                )
                discounted_price = float(
                    price_info.get("discounted") or price_info.get("min", original_price)
                )
            else:
                original_price = float(item.get("mrp", 0) or item.get("originalPrice", 0))
                discounted_price = float(item.get("price", original_price))

            if original_price <= 0 or discounted_price <= 0:
                return None

            disc_pct = self.calc_discount_percent(original_price, discounted_price)
            if disc_pct < settings.AI_MIN_DISCOUNT_PERCENT:
                return None

            # Slug-based URL
            slug = item.get("slug") or item.get("landingPageUrl") or ""
            if slug and not slug.startswith("http"):
                product_url = f"https://www.myntra.com/{slug}"
            else:
                product_url = slug or f"https://www.myntra.com/{pid}"

            images = item.get("images") or []
            image_url = None
            if images and isinstance(images, list):
                image_url = images[0].get("src") or images[0].get("url")
            elif isinstance(item.get("imageUrl"), str):
                image_url = item["imageUrl"]

            categories_raw = item.get("category") or item.get("primaryCategories") or []
            if isinstance(categories_raw, str):
                categories_raw = [categories_raw]

            tags = categories_raw[:10]
            category = self._infer_category(name, tags, brand=brand)

            sizes = item.get("sizes")
            if isinstance(sizes, list):
                is_available = any(
                    s.get("available", True) if isinstance(s, dict) else True
                    for s in sizes
                )
            else:
                is_available = bool(item.get("inStock", True))

            expires_at = self.parse_expiry(
                item.get("discountEndTime")
                or item.get("expiresAt")
                or item.get("dealExpiresAt")
            )

            return RawProduct(
                source_id=pid,
                platform=Platform.MYNTRA,
                name=name,
                product_url=product_url,
                original_price=original_price,
                discounted_price=discounted_price,
                discount_percent=disc_pct,
                image_url=image_url,
                brand=brand,
                category=category,
                tags=tags,
                currency="INR",
                is_available=is_available,
                deal_expires_at=expires_at,
            )
        except Exception as exc:
            logger.debug(f"[myntra] Parse error: {exc}")
            return None
