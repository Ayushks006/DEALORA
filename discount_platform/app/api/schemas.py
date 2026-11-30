"""
app/api/schemas.py
───────────────────
Pydantic v2 response/request schemas for all API endpoints.
"""
from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict

from app.models.product import Category, DealStatus, Platform


# ── Product Schemas ───────────────────────────────────────────────────────────

class ProductBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source_id: str
    platform: Platform
    name: str
    product_url: str
    image_url: Optional[str] = None
    brand: Optional[str] = None
    description: Optional[str] = None
    original_price: float
    discounted_price: float
    discount_percent: float
    currency: str
    category: Category
    tags: Optional[str] = None
    status: DealStatus
    is_available: bool
    deal_expires_at: Optional[datetime] = None
    deal_score: float
    popularity_score: float = 0.0
    quality_score: float = 0.0
    price_section: Optional[int] = None
    is_featured: bool
    first_seen_at: datetime
    last_checked_at: datetime
    last_updated_at: datetime


class ProductListResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: List[ProductBase]


class FeaturedDealsResponse(BaseModel):
    date: str
    deals: List[ProductBase]


class PriceSectionInfo(BaseModel):
    section: int
    label: str
    min_price: float
    max_price: float
    count: int


class PriceSectionResponse(BaseModel):
    section: int
    min_price: float
    max_price: float
    total: int
    limit: int
    offset: int
    items: List[ProductBase]


class CategoryInfo(BaseModel):
    category: Category
    count: int


class PickedForYouResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: List[ProductBase]


# ── Admin / System Schemas ────────────────────────────────────────────────────

class CollectionTriggerResponse(BaseModel):
    status: str
    platform: Optional[str] = None
    summary: Optional[dict] = None
    message: str


class AIEngineRunResponse(BaseModel):
    status: str
    summary: Optional[dict] = None
    message: str


class HealthResponse(BaseModel):
    status: str
    version: str
    db: str
    active_products: int


class CollectionLogSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    platform: Platform
    started_at: datetime
    finished_at: Optional[datetime]
    products_fetched: int
    products_new: int
    products_updated: int
    products_expired: int
    errors: int
    notes: Optional[str]


class StatsResponse(BaseModel):
    active_products: int
    featured_today: int
    price_sections: dict[str, int]
    platforms: dict[str, int]


# ── Auth & User Schemas ───────────────────────────────────────────────────────

class SignUpRequest(BaseModel):
    email: str
    password: str
    name: str
    preferred_categories: Optional[List[Category]] = None


class LoginRequest(BaseModel):
    email: str
    password: str


class AuthTokenResponse(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    user_id: int
    email: str
    name: str


class UserProfileSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    supabase_auth_id: Optional[str] = None
    name: str
    email: str
    preferred_categories: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class UserInterestItem(BaseModel):
    category: Category
    interest_weight: float = 1.0


class UserInterestsUpdateRequest(BaseModel):
    interests: List[UserInterestItem]
    preferred_categories: Optional[List[Category]] = None


class UserInterestSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    category_id: int
    category_name: Optional[str] = None
    interest_weight: float
    updated_at: datetime


class SearchHistorySchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: Optional[int] = None
    keyword: str
    category: Optional[str] = None
    platform: Optional[str] = None
    min_price: Optional[float] = None
    max_price: Optional[float] = None
    timestamp: datetime
