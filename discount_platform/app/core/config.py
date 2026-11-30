"""
app/core/config.py
──────────────────
Centralised settings loaded from .env / environment variables.
Supports Supabase PostgreSQL (via SQLAlchemy 2.0 + psycopg) and Supabase Auth.
"""
from __future__ import annotations

from functools import lru_cache
from typing import List

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ── App ──────────────────────────────────────────────────────────────
    APP_ENV: str = "development"
    APP_SECRET_KEY: str = "change-me"
    APP_TITLE: str = "Discount Discovery Platform"
    APP_VERSION: str = "1.0.0"
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000

    # ── Supabase & PostgreSQL Database ───────────────────────────────────
    DATABASE_URL: str = ""
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""

    # Connection Pooling
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    DB_POOL_TIMEOUT: int = 30
    DB_SSL_MODE: str = "require"

    # ── Redis ────────────────────────────────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"

    # ── Flipkart ─────────────────────────────────────────────────────────
    FLIPKART_API_KEY: str = ""
    FLIPKART_AFFILIATE_ID: str = ""
    FLIPKART_BASE_URL: str = "https://affiliate-api.flipkart.net"

    # ── Myntra ───────────────────────────────────────────────────────────
    MYNTRA_API_KEY: str = ""
    MYNTRA_BASE_URL: str = "https://api.myntra.com"

    # ── Alibaba ──────────────────────────────────────────────────────────
    ALIBABA_APP_KEY: str = ""
    ALIBABA_APP_SECRET: str = ""
    ALIBABA_BASE_URL: str = "https://gw.api.alibaba.com/openapi"
    ALIBABA_USD_TO_INR: float = 84.0

    # ── Bot settings ─────────────────────────────────────────────────────
    BOT_REQUEST_TIMEOUT: int = 30
    BOT_MAX_RETRIES: int = 3
    BOT_RETRY_DELAY: int = 2
    BOT_CONCURRENCY_LIMIT: int = 5

    # ── AI Engine ────────────────────────────────────────────────────────
    AI_FEATURED_REFRESH_HOUR: int = 0
    AI_SECTION_REFRESH_INTERVAL_HOURS: int = 2
    AI_PICKED_REFRESH_INTERVAL_HOURS: int = 2
    AI_MIN_DISCOUNT_PERCENT: float = 5.0
    DEAL_STALE_HOURS: int = 48

    # ── Price Bands ──────────────────────────────────────────────────────
    PRICE_BAND_TOLERANCE_PERCENT: float = 20.0
    PRICE_BAND_CENTERS: List[int] = [99, 199, 399, 599, 999]

    # ── Logging ──────────────────────────────────────────────────────────
    LOG_LEVEL: str = "INFO"

    # ── CORS ─────────────────────────────────────────────────────────────
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            return [x.strip() for x in v.split(",") if x.strip()]
        return v

    @field_validator("PRICE_BAND_CENTERS", mode="before")
    @classmethod
    def parse_price_bands(cls, v):
        if isinstance(v, str):
            return [int(x.strip()) for x in v.split(",")]
        return v

    @model_validator(mode="after")
    def validate_production_secret(self):
        if self.APP_ENV.lower() == "production":
            weak_secrets = {"", "change-me", "change-me-to-a-long-random-secret"}
            if self.APP_SECRET_KEY in weak_secrets or len(self.APP_SECRET_KEY) < 16:
                raise RuntimeError(
                    "APP_SECRET_KEY must be set to a strong secret (>=16 chars) in production."
                )
        return self

    @property
    def normalized_database_url(self) -> str:
        """
        Return a SQLAlchemy-compatible database URL.
        Normalizes Supabase/PostgreSQL URLs to use the pure-Python pg8000 driver.
        """
        raw = (self.DATABASE_URL or "").strip()
        if not raw:
            if self.APP_ENV == "production":
                raise RuntimeError(
                    "DATABASE_URL must be set to your Supabase PostgreSQL connection string in production."
                )
            return "sqlite+aiosqlite:///./data/discount_platform.db"

        if raw.startswith("postgres://"):
            return "postgresql+pg8000://" + raw[len("postgres://"):]
        if raw.startswith("postgresql://"):
            return "postgresql+pg8000://" + raw[len("postgresql://"):]
        if raw.startswith("postgresql+psycopg://"):
            return "postgresql+pg8000://" + raw[len("postgresql+psycopg://"):]
        if raw.startswith("postgresql+asyncpg://"):
            return "postgresql+pg8000://" + raw[len("postgresql+asyncpg://"):]
        return raw

    @property
    def is_postgres(self) -> bool:
        return self.normalized_database_url.startswith("postgresql")

    @property
    def is_supabase_configured(self) -> bool:
        return bool(self.SUPABASE_URL and self.SUPABASE_ANON_KEY)

    def price_band_range(self, center: int) -> tuple[float, float]:
        """Return (low, high) inclusive bounds for a price-band center."""
        tolerance = center * (self.PRICE_BAND_TOLERANCE_PERCENT / 100)
        return (center - tolerance, center + tolerance)


@lru_cache
def get_settings() -> Settings:
    return Settings()
