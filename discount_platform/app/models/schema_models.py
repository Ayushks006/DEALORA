"""
app/models/schema_models.py
───────────────────────────
Complete PostgreSQL / Supabase relational schema with 9 connected tables:
1. Users
2. Platforms
3. Categories
4. Products
5. Deals
6. FeaturedDeals
7. UserInterests
8. SearchHistory
9. CollectionLogs

Includes all primary keys, foreign keys, relationships, constraints, and indexes.
Fully backward compatible with existing Product, FeaturedDeal, and CollectionLog.
"""
from __future__ import annotations

import enum
from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

PKInt = BigInteger().with_variant(Integer, "sqlite")


def utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Base(DeclarativeBase):
    pass


# ── Enums ─────────────────────────────────────────────────────────────────────

class PlatformEnum(str, enum.Enum):
    FLIPKART = "flipkart"
    MYNTRA = "myntra"
    ALIBABA = "alibaba"


class CategoryEnum(str, enum.Enum):
    CLOTHING = "Clothing"
    SKINCARE = "Skincare"
    HEALTH_NUTRITION = "Health & Nutrition"
    ELECTRONICS = "Electronics"
    COMPUTER_COMPONENTS = "Computer Components"
    GAMING = "Gaming"
    HOME_LIVING = "Home & Living"
    FOOTWEAR = "Footwear"
    ACCESSORIES = "Accessories"
    SPORTS = "Sports"
    BOOKS = "Books"
    OTHER = "Other"


class DealStatus(str, enum.Enum):
    ACTIVE = "active"
    EXPIRED = "expired"
    OUT_OF_STOCK = "out_of_stock"
    PENDING_VALIDATION = "pending_validation"


# Aliases for backwards compatibility with existing imports
Platform = PlatformEnum
Category = CategoryEnum


# ── 1. Users ──────────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(PKInt, primary_key=True, autoincrement=True)
    supabase_auth_id: Mapped[Optional[str]] = mapped_column(String(64), unique=True, index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(256), nullable=False)
    email: Mapped[str] = mapped_column(String(256), unique=True, index=True, nullable=False)
    preferred_categories: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # JSON or comma-separated
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, onupdate=utcnow_naive, server_default=func.now())

    # Relationships
    interests: Mapped[List[UserInterest]] = relationship("UserInterest", back_populates="user", cascade="all, delete-orphan")
    searches: Mapped[List[SearchHistory]] = relationship("SearchHistory", back_populates="user", cascade="all, delete-orphan")


# ── 2. Platforms ──────────────────────────────────────────────────────────────

class PlatformModel(Base):
    __tablename__ = "platforms"

    id: Mapped[int] = mapped_column(PKInt, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)  # flipkart, myntra, alibaba
    display_name: Mapped[str] = mapped_column(String(128), nullable=False)
    base_url: Mapped[str] = mapped_column(String(512), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="active", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, onupdate=utcnow_naive, server_default=func.now())

    # Relationships
    collection_logs: Mapped[List[CollectionLog]] = relationship("CollectionLog", back_populates="platform_rel")


# ── 3. Categories ─────────────────────────────────────────────────────────────

class CategoryModel(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(PKInt, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, server_default=func.now())

    # Relationships
    interests: Mapped[List[UserInterest]] = relationship("UserInterest", back_populates="category_rel")


# ── 4. Products ───────────────────────────────────────────────────────────────

class Product(Base):
    """
    Central product record. One row per unique product-on-platform combination.
    Maintains all legacy attributes while adding foreign keys & relational fields.
    """
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(PKInt, primary_key=True, autoincrement=True)

    # Identification
    source_id: Mapped[str] = mapped_column(String(256), nullable=False, index=True)
    platform: Mapped[PlatformEnum] = mapped_column(Enum(PlatformEnum, native_enum=False), nullable=False)
    platform_id: Mapped[Optional[int]] = mapped_column(PKInt, ForeignKey("platforms.id", ondelete="SET NULL"), nullable=True)
    product_url: Mapped[str] = mapped_column(Text, nullable=False)
    fingerprint: Mapped[Optional[str]] = mapped_column(String(128), index=True, nullable=True)

    # Content
    name: Mapped[str] = mapped_column(String(512), nullable=False)
    title: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    image_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    brand: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)

    # Pricing
    original_price: Mapped[float] = mapped_column(Float, nullable=False)
    discounted_price: Mapped[float] = mapped_column(Float, nullable=False)
    discount_percent: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(8), default="INR", nullable=False)
    inr_price: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    # Categorisation
    category: Mapped[CategoryEnum] = mapped_column(
        Enum(CategoryEnum, native_enum=False), nullable=False, default=CategoryEnum.OTHER
    )
    category_id: Mapped[Optional[int]] = mapped_column(PKInt, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True)
    tags: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Availability
    status: Mapped[DealStatus] = mapped_column(
        Enum(DealStatus, native_enum=False), nullable=False, default=DealStatus.PENDING_VALIDATION
    )
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    deal_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    # AI Scores (cached on Product for ultra-fast query filtering)
    deal_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    popularity_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    quality_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    # Price section assignment (99/199/399/599/999 or NULL)
    price_section: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)

    # Featured flag (top 4)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)

    # Timestamps
    first_seen_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=utcnow_naive, server_default=func.now())
    last_checked_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=utcnow_naive, server_default=func.now(), onupdate=utcnow_naive)
    last_updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=utcnow_naive, server_default=func.now())

    # Relationships
    deal_metrics: Mapped[Optional[Deal]] = relationship("Deal", back_populates="product", uselist=False, cascade="all, delete-orphan")
    featured_deal_entries: Mapped[List[FeaturedDeal]] = relationship("FeaturedDeal", back_populates="product_rel")

    __table_args__ = (
        UniqueConstraint("source_id", "platform", name="uq_product_platform"),
        Index("ix_product_category_status", "category", "status"),
        Index("ix_product_discount_score", "discount_percent", "deal_score"),
        Index("ix_product_featured_status", "is_featured", "status"),
    )

    def __repr__(self) -> str:
        return f"<Product id={self.id} name={self.name!r} platform={self.platform} price={self.discounted_price}>"


# ── 5. Deals (Detailed AI Scoring Table) ───────────────────────────────────────

class Deal(Base):
    __tablename__ = "deals"

    id: Mapped[int] = mapped_column(PKInt, primary_key=True, autoincrement=True)
    product_id: Mapped[int] = mapped_column(PKInt, ForeignKey("products.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    discount_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    price_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    popularity_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    freshness_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    data_quality_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    final_ai_score: Mapped[float] = mapped_column(Float, default=0.0, index=True, nullable=False)
    price_band: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    status: Mapped[DealStatus] = mapped_column(Enum(DealStatus, native_enum=False), default=DealStatus.ACTIVE, nullable=False)
    expiry: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, onupdate=utcnow_naive, server_default=func.now())

    # Relationships
    product: Mapped[Product] = relationship("Product", back_populates="deal_metrics")


# ── 6. Featured Deals ─────────────────────────────────────────────────────────

class FeaturedDeal(Base):
    __tablename__ = "featured_deals"

    id: Mapped[int] = mapped_column(PKInt, primary_key=True, autoincrement=True)
    product_id: Mapped[int] = mapped_column(PKInt, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    slot: Mapped[int] = mapped_column(Integer, nullable=False)   # 1-4
    ranking_position: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    category: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    selected_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, server_default=func.now())
    start_time: Mapped[Optional[datetime]] = mapped_column(DateTime, default=utcnow_naive, nullable=True)
    expiry_time: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    is_locked: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    valid_date: Mapped[str] = mapped_column(String(10), nullable=False, index=True)  # YYYY-MM-DD

    # Relationships
    product_rel: Mapped[Product] = relationship("Product", back_populates="featured_deal_entries")

    __table_args__ = (
        UniqueConstraint("slot", "valid_date", name="uq_featured_slot_date"),
    )


# ── 7. User Interests ─────────────────────────────────────────────────────────

class UserInterest(Base):
    __tablename__ = "user_interests"

    id: Mapped[int] = mapped_column(PKInt, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(PKInt, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    category_id: Mapped[int] = mapped_column(PKInt, ForeignKey("categories.id", ondelete="CASCADE"), nullable=False, index=True)
    category_name: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    interest_weight: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, onupdate=utcnow_naive, server_default=func.now())

    # Relationships
    user: Mapped[User] = relationship("User", back_populates="interests")
    category_rel: Mapped[CategoryModel] = relationship("CategoryModel", back_populates="interests")

    __table_args__ = (
        UniqueConstraint("user_id", "category_id", name="uq_user_category_interest"),
    )


# ── 8. Search History ─────────────────────────────────────────────────────────

class SearchHistory(Base):
    __tablename__ = "search_history"

    id: Mapped[int] = mapped_column(PKInt, primary_key=True, autoincrement=True)
    user_id: Mapped[Optional[int]] = mapped_column(PKInt, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    keyword: Mapped[str] = mapped_column(String(256), nullable=False, index=True)
    category: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    platform: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    min_price: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    max_price: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, server_default=func.now(), index=True)

    # Relationships
    user: Mapped[Optional[User]] = relationship("User", back_populates="searches")


# ── 9. Collection Logs ────────────────────────────────────────────────────────

class CollectionLog(Base):
    __tablename__ = "collection_logs"

    id: Mapped[int] = mapped_column(PKInt, primary_key=True, autoincrement=True)
    platform: Mapped[PlatformEnum] = mapped_column(Enum(PlatformEnum, native_enum=False), nullable=False)
    platform_id: Mapped[Optional[int]] = mapped_column(PKInt, ForeignKey("platforms.id", ondelete="SET NULL"), nullable=True)
    collection_status: Mapped[str] = mapped_column(String(32), default="completed", nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, server_default=func.now())
    finished_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    products_fetched: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    products_new: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    products_updated: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    products_expired: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    rejected_products: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    errors: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    platform_rel: Mapped[Optional[PlatformModel]] = relationship("PlatformModel", back_populates="collection_logs")


# ── 10. Wishlist Items ────────────────────────────────────────────────────────

class WishlistItem(Base):
    __tablename__ = "wishlist_items"

    id: Mapped[int] = mapped_column(PKInt, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(PKInt, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id: Mapped[int] = mapped_column(PKInt, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow_naive, server_default=func.now())

    __table_args__ = (
        UniqueConstraint("user_id", "product_id", name="uq_user_wishlist_product"),
    )
