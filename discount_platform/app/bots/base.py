"""
app/bots/base.py
────────────────
Abstract base class for all platform collection bots.
Handles retry logic, rate-limiting, and standard logging.
"""
from __future__ import annotations

import abc
import asyncio
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import List, Optional

import httpx
from tenacity import (
    AsyncRetrying,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from app.core.config import get_settings
from app.core.logging import logger
from app.engine.categorizer import categorize_product
from app.models.product import Category, Platform

settings = get_settings()


@dataclass
class RawProduct:
    """
    Normalised product data returned by every bot.
    All bots MUST map their platform-specific response to this structure.
    """
    source_id: str
    platform: Platform
    name: str
    product_url: str
    original_price: float
    discounted_price: float
    discount_percent: float
    image_url: Optional[str] = None
    description: Optional[str] = None
    brand: Optional[str] = None
    category: Category = Category.OTHER
    tags: list[str] = field(default_factory=list)
    currency: str = "INR"
    is_available: bool = True
    deal_expires_at: Optional[datetime] = None

    def to_db_dict(self) -> dict:
        return {
            "source_id": self.source_id,
            "platform": self.platform,
            "name": self.name,
            "product_url": self.product_url,
            "original_price": self.original_price,
            "discounted_price": self.discounted_price,
            "discount_percent": self.discount_percent,
            "image_url": self.image_url,
            "description": self.description,
            "brand": self.brand,
            "category": self.category,
            "tags": ",".join(self.tags) if self.tags else None,
            "currency": self.currency,
            "is_available": self.is_available,
            "deal_expires_at": self.deal_expires_at,
        }


class BaseBot(abc.ABC):
    """
    Every platform bot extends this class and implements `fetch_deals()`.
    """

    platform: Platform  # must be set by subclass

    def __init__(self) -> None:
        self._client: Optional[httpx.AsyncClient] = None
        self._semaphore = asyncio.Semaphore(settings.BOT_CONCURRENCY_LIMIT)

    # ── HTTP helpers ──────────────────────────────────────────────────────────

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                timeout=settings.BOT_REQUEST_TIMEOUT,
                follow_redirects=True,
                headers={"User-Agent": "DiscountPlatformBot/1.0"},
            )
        return self._client

    async def _request(self, method: str, url: str, **kwargs) -> httpx.Response:
        """HTTP request with exponential-backoff retry."""
        client = await self._get_client()
        async for attempt in AsyncRetrying(
            stop=stop_after_attempt(settings.BOT_MAX_RETRIES),
            wait=wait_exponential(
                multiplier=settings.BOT_RETRY_DELAY, min=1, max=30
            ),
            retry=retry_if_exception_type(
                (httpx.RequestError, httpx.TimeoutException)
            ),
            reraise=True,
        ):
            with attempt:
                async with self._semaphore:
                    response = await client.request(method, url, **kwargs)
                    response.raise_for_status()
                    return response

    async def _get(self, url: str, **kwargs) -> httpx.Response:
        return await self._request("GET", url, **kwargs)

    # ── Abstract interface ────────────────────────────────────────────────────

    @abc.abstractmethod
    async def fetch_deals(self) -> List[RawProduct]:
        """
        Fetch current deals from the platform.
        Must return a list of RawProduct objects.
        """

    # ── Lifecycle ─────────────────────────────────────────────────────────────

    async def run(self) -> List[RawProduct]:
        """Public entry point.  Logs start/end, calls fetch_deals()."""
        logger.info(f"[{self.platform.value}] Bot starting collection run …")
        try:
            products = await self.fetch_deals()
            logger.info(
                f"[{self.platform.value}] Collected {len(products)} products."
            )
            return products
        except Exception as exc:
            logger.error(f"[{self.platform.value}] Bot failed: {exc}")
            raise
        finally:
            if self._client and not self._client.is_closed:
                await self._client.aclose()

    # ── Utility helpers ───────────────────────────────────────────────────────

    @staticmethod
    def calc_discount_percent(original: float, discounted: float) -> float:
        if original <= 0:
            return 0.0
        return round(((original - discounted) / original) * 100, 2)

    @staticmethod
    def _infer_category(
        name: str,
        tags: list[str],
        description: Optional[str] = None,
        brand: Optional[str] = None,
    ) -> Category:
        """Delegate category inference to the shared categorizer."""
        return categorize_product(
            name=name, tags=tags, description=description, brand=brand
        )

    @staticmethod
    def parse_expiry(value: object) -> Optional[datetime]:
        """Parse an ISO-8601 string or Unix timestamp (s or ms) into naive UTC datetime."""
        if not value:
            return None
        try:
            if isinstance(value, (int, float)):
                ts = float(value)
                if ts > 1e12:  # epoch milliseconds
                    ts /= 1000.0
                return datetime.fromtimestamp(ts, tz=timezone.utc).replace(tzinfo=None)
            if isinstance(value, str):
                text = value.strip()
                if text.isdigit():
                    return BaseBot.parse_expiry(int(text))
                dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
                if dt.tzinfo is not None:
                    dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
                return dt
            if isinstance(value, datetime):
                if value.tzinfo is not None:
                    return value.astimezone(timezone.utc).replace(tzinfo=None)
                return value
        except (ValueError, OSError, OverflowError):
            return None
        return None
