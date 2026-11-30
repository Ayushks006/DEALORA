"""
app/api/routes/search.py
─────────────────────────
Dedicated search endpoint with combined keyword + filter support.

GET /search?q=protein+powder&category=Health+%26+Nutrition&min_price=100&max_price=600
"""
from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.products import _parse_categories, _parse_platforms
from app.api.schemas import ProductBase, ProductListResponse
from app.core.auth import get_optional_user
from app.core.config import get_settings
from app.db.repository import ProductRepository, SearchHistoryRepository
from app.db.session import get_db
from app.models.product import Category, Platform, User

router = APIRouter(prefix="/search", tags=["Search"])
settings = get_settings()


@router.get("", response_model=ProductListResponse, summary="Search products")
async def search_products(
    q: str = Query(..., min_length=1, description="Search query"),
    category: Optional[Category] = Query(None),
    categories: Optional[List[str]] = Query(None),
    platform: Optional[Platform] = Query(None),
    platforms: Optional[List[str]] = Query(None),
    min_price: Optional[float] = Query(None, ge=0),
    max_price: Optional[float] = Query(None, ge=0),
    min_discount: Optional[float] = Query(None, ge=0, le=100),
    price_section: Optional[int] = Query(None),
    sort: str = Query("recommended"),
    limit: int = Query(40, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """
    Tokenized search across product names, brands, tags, descriptions, and categories.
    Can be combined with category, platform, price, discount, and price_section filters.
    """
    if price_section is not None and price_section not in settings.PRICE_BAND_CENTERS:
        raise HTTPException(
            status_code=400,
            detail=f"price_section must be one of {settings.PRICE_BAND_CENTERS}",
        )
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status_code=400,
            detail="min_price cannot be greater than max_price",
        )

    parsed_categories = _parse_categories(categories)
    parsed_platforms = _parse_platforms(platforms)

    await SearchHistoryRepository(db).log_search(
        keyword=q,
        user_id=current_user.id if current_user else None,
        category=category or (parsed_categories[0] if parsed_categories else None),
        platform=platform or (parsed_platforms[0] if parsed_platforms else None),
        min_price=min_price,
        max_price=max_price,
    )

    repo = ProductRepository(db)
    products, total = await repo.get_active_products_with_total(
        search_query=q,
        category=category,
        categories=parsed_categories,
        platform=platform,
        platforms=parsed_platforms,
        min_price=min_price,
        max_price=max_price,
        min_discount=min_discount,
        price_section=price_section,
        sort=sort,
        limit=limit,
        offset=offset,
    )

    return ProductListResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=[ProductBase.model_validate(p) for p in products],
    )
