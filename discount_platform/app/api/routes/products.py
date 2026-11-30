"""
app/api/routes/products.py
───────────────────────────
Public product listing endpoints.

GET /products                   – filtered product list
GET /products/featured          – today's 4 featured deals
GET /products/price-sections    – configured price-band ranges & product counts
GET /products/price-section/{n} – products in a specific price band
GET /products/categories        – available categories & counts
GET /products/picked-for-you    – AI-ranked personalised feed
GET /products/{id}              – single product detail
"""
from __future__ import annotations

from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import (
    CategoryInfo,
    FeaturedDealsResponse,
    PickedForYouResponse,
    PriceSectionInfo,
    PriceSectionResponse,
    ProductBase,
    ProductListResponse,
)
from app.core.auth import get_optional_user
from app.core.config import get_settings
from app.db.repository import ProductRepository
from app.db.session import get_db
from app.engine.ai_engine import AIEngine
from app.models.product import Category, Platform, User

router = APIRouter(prefix="/products", tags=["Products"])
settings = get_settings()

VALID_PRICE_SECTIONS = settings.PRICE_BAND_CENTERS  # [99, 199, 399, 599, 999]


def _parse_categories(raw_values: Optional[List[str]]) -> Optional[List[Category]]:
    """Support both ?categories=Clothing&categories=Gaming and ?categories=Clothing,Gaming."""
    if not raw_values:
        return None
    parsed: list[Category] = []
    for entry in raw_values:
        for part in entry.split(","):
            name = part.strip()
            if not name:
                continue
            try:
                parsed.append(Category(name))
            except ValueError as exc:
                valid = [c.value for c in Category]
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid category {name!r}. Must be one of {valid}",
                ) from exc
    return parsed or None


def _parse_interests(raw_values: Optional[List[str]]) -> Optional[List[str]]:
    if not raw_values:
        return None
    terms: list[str] = []
    for entry in raw_values:
        terms.extend(p.strip() for p in entry.split(",") if p.strip())
    return terms or None


def _parse_platforms(raw_values: Optional[List[str]]) -> Optional[List[Platform]]:
    """Support both ?platforms=flipkart&platforms=myntra and ?platforms=flipkart,myntra."""
    if not raw_values:
        return None
    parsed: list[Platform] = []
    for entry in raw_values:
        for part in entry.split(","):
            name = part.strip().lower()
            if not name:
                continue
            try:
                parsed.append(Platform(name))
            except ValueError as exc:
                valid = [p.value for p in Platform]
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid platform {name!r}. Must be one of {valid}",
                ) from exc
    return parsed or None


# ── GET /products ─────────────────────────────────────────────────────────────

@router.get("", response_model=ProductListResponse, summary="List active products")
async def list_products(
    q: Optional[str] = Query(None, description="Keyword search (name, brand, tags)"),
    category: Optional[Category] = Query(None, description="Filter by category"),
    categories: Optional[List[str]] = Query(
        None, description="Filter by multiple categories (repeatable or comma-separated)"
    ),
    platform: Optional[Platform] = Query(None, description="Filter by platform"),
    platforms: Optional[List[str]] = Query(
        None, description="Filter by multiple platforms (repeatable or comma-separated)"
    ),
    min_price: Optional[float] = Query(None, ge=0, description="Minimum discounted price"),
    max_price: Optional[float] = Query(None, ge=0, description="Maximum discounted price"),
    min_discount: Optional[float] = Query(None, ge=0, le=100, description="Minimum discount %"),
    price_section: Optional[int] = Query(
        None, description="Price band: 99/199/399/599/999"
    ),
    sort: str = Query("recommended", description="Sort order"),
    limit: int = Query(40, ge=1, le=200, description="Items per page"),
    offset: int = Query(0, ge=0, description="Pagination offset"),
    db: AsyncSession = Depends(get_db),
):
    if price_section is not None and price_section not in VALID_PRICE_SECTIONS:
        raise HTTPException(
            status_code=400,
            detail=f"price_section must be one of {VALID_PRICE_SECTIONS}",
        )
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status_code=400,
            detail="min_price cannot be greater than max_price",
        )

    parsed_categories = _parse_categories(categories)
    parsed_platforms = _parse_platforms(platforms)

    repo = ProductRepository(db)
    products, total = await repo.get_active_products_with_total(
        category=category,
        categories=parsed_categories,
        platform=platform,
        platforms=parsed_platforms,
        min_price=min_price,
        max_price=max_price,
        min_discount=min_discount,
        search_query=q,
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


# ── GET /products/featured ────────────────────────────────────────────────────

@router.get(
    "/featured",
    response_model=FeaturedDealsResponse,
    summary="Today's 4 featured deals",
)
async def get_featured_deals(db: AsyncSession = Depends(get_db)):
    repo = ProductRepository(db)
    products = await repo.get_featured_products_today()
    return FeaturedDealsResponse(
        date=date.today().isoformat(),
        deals=[ProductBase.model_validate(p) for p in products],
    )


# ── GET /products/price-sections ──────────────────────────────────────────────

@router.get(
    "/price-sections",
    response_model=List[PriceSectionInfo],
    summary="List configured price bands and active product counts",
)
async def list_price_sections(db: AsyncSession = Depends(get_db)):
    repo = ProductRepository(db)
    counts = await repo.get_price_section_counts()
    result = []
    for center in VALID_PRICE_SECTIONS:
        low, high = settings.price_band_range(center)
        result.append(
            PriceSectionInfo(
                section=center,
                label=f"{center} Deals",
                min_price=round(low, 2),
                max_price=round(high, 2),
                count=counts.get(center, 0),
            )
        )
    return result


# ── GET /products/price-section/{section} ─────────────────────────────────────

@router.get(
    "/price-section/{section}",
    response_model=PriceSectionResponse,
    summary="Products in a price band",
)
async def get_price_section(
    section: int,
    categories: Optional[List[str]] = Query(None),
    platforms: Optional[List[str]] = Query(None),
    min_discount: Optional[float] = Query(None, ge=0, le=100),
    sort: str = Query("recommended"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    if section not in VALID_PRICE_SECTIONS:
        raise HTTPException(
            status_code=400,
            detail=f"section must be one of {VALID_PRICE_SECTIONS}",
        )

    low, high = settings.price_band_range(section)
    parsed_categories = _parse_categories(categories)
    parsed_platforms = _parse_platforms(platforms)
    repo = ProductRepository(db)
    products, total = await repo.get_products_for_price_section_with_total(
        section=section,
        categories=parsed_categories,
        platforms=parsed_platforms,
        min_discount=min_discount,
        sort=sort,
        limit=limit,
        offset=offset,
    )
    return PriceSectionResponse(
        section=section,
        min_price=round(low, 2),
        max_price=round(high, 2),
        total=total,
        limit=limit,
        offset=offset,
        items=[ProductBase.model_validate(p) for p in products],
    )


# ── GET /products/categories ──────────────────────────────────────────────────

@router.get(
    "/categories",
    response_model=List[CategoryInfo],
    summary="List product categories with active counts",
)
async def list_categories(db: AsyncSession = Depends(get_db)):
    repo = ProductRepository(db)
    counts = await repo.get_category_counts()
    return [
        CategoryInfo(category=cat, count=counts.get(cat, 0))
        for cat in Category
    ]


# ── GET /products/picked-for-you ──────────────────────────────────────────────

@router.get(
    "/picked-for-you",
    response_model=PickedForYouResponse,
    summary="AI-ranked Picked for You feed",
)
async def picked_for_you(
    categories: Optional[List[str]] = Query(
        None, description="Category filter (repeatable or comma-separated)"
    ),
    interests: Optional[List[str]] = Query(
        None, description="User interest keywords (repeatable or comma-separated)"
    ),
    limit: int = Query(40, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: Optional[User] = Depends(get_optional_user),
):
    parsed_categories = _parse_categories(categories)
    parsed_interests = _parse_interests(interests)
    engine = AIEngine()
    products, total = await engine.get_picked_for_you(
        categories=parsed_categories,
        interests=parsed_interests,
        user_id=current_user.id if current_user else None,
        limit=limit,
        offset=offset,
    )
    return PickedForYouResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=[ProductBase.model_validate(p) for p in products],
    )


# ── GET /products/{id} ────────────────────────────────────────────────────────

@router.get("/{product_id}", response_model=ProductBase, summary="Get a single product")
async def get_product(product_id: int, db: AsyncSession = Depends(get_db)):
    repo = ProductRepository(db)
    product = await repo.get_product_by_id(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return ProductBase.model_validate(product)
