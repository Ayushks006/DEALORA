"""
app/models/product.py
─────────────────────
Exposes all ORM models for SQLAlchemy operations.
Imports from schema_models to provide the full 9-table schema while keeping
complete backward-compatibility for all existing imports.
"""
from app.models.schema_models import (
    Base,
    Category,
    CategoryEnum,
    CategoryModel,
    CollectionLog,
    Deal,
    DealStatus,
    FeaturedDeal,
    PKInt,
    Platform,
    PlatformEnum,
    PlatformModel,
    Product,
    SearchHistory,
    User,
    UserInterest,
    WishlistItem,
    utcnow_naive,
)

__all__ = [
    "Base",
    "PKInt",
    "utcnow_naive",
    "Platform",
    "PlatformEnum",
    "Category",
    "CategoryEnum",
    "DealStatus",
    "Product",
    "FeaturedDeal",
    "CollectionLog",
    "User",
    "PlatformModel",
    "CategoryModel",
    "Deal",
    "UserInterest",
    "SearchHistory",
    "WishlistItem",
]
