"""
app/api/routes/users.py
───────────────────────
User-specific personalization endpoints (interests, search history, recommendations).
"""
from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import (
    PickedForYouResponse,
    ProductBase,
    SearchHistorySchema,
    UserInterestSchema,
    UserInterestsUpdateRequest,
)
from app.core.auth import get_current_user
from app.db.repository import (
    ProductRepository,
    SearchHistoryRepository,
    UserInterestRepository,
    UserRepository,
    WishlistRepository,
)
from app.db.session import get_db
from app.engine.ai_engine import AIEngine
from app.models.product import User

router = APIRouter(prefix="/users", tags=["Users & Personalization"])


@router.get(
    "/me/interests",
    response_model=List[UserInterestSchema],
    summary="Get current user's category interest weights",
)
async def get_my_interests(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = await UserInterestRepository(db).get_user_interests(current_user.id)
    return [UserInterestSchema.model_validate(r) for r in rows]


@router.put(
    "/me/interests",
    response_model=List[UserInterestSchema],
    summary="Update current user's category interest weights",
)
async def update_my_interests(
    payload: UserInterestsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.preferred_categories is not None:
        await UserRepository(db).update_preferences(
            current_user.id, payload.preferred_categories
        )

    pairs = [(item.category, item.interest_weight) for item in payload.interests]
    rows = await UserInterestRepository(db).set_user_interests(current_user.id, pairs)
    return [UserInterestSchema.model_validate(r) for r in rows]


@router.get(
    "/me/search-history",
    response_model=List[SearchHistorySchema],
    summary="Get current user's recent search history",
)
async def get_my_search_history(
    limit: int = Query(25, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = await SearchHistoryRepository(db).get_user_history(
        current_user.id, limit=limit
    )
    return [SearchHistorySchema.model_validate(r) for r in rows]


@router.get(
    "/me/recommendations",
    response_model=PickedForYouResponse,
    summary="Personalized deal recommendations for current user",
)
async def get_my_recommendations(
    limit: int = Query(40, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
):
    engine = AIEngine()
    products, total = await engine.get_picked_for_you(
        user_id=current_user.id,
        limit=limit,
        offset=offset,
    )
    return PickedForYouResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=[ProductBase.model_validate(p) for p in products],
    )


@router.get(
    "/me/wishlist",
    response_model=List[ProductBase],
    summary="Get current user's saved wishlist products",
)
async def get_my_wishlist(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = await WishlistRepository(db).get_user_wishlist_products(current_user.id)
    return [ProductBase.model_validate(p) for p in rows]


@router.post(
    "/me/wishlist/{product_id}",
    response_model=ProductBase,
    summary="Add a product to current user's wishlist",
)
async def add_to_my_wishlist(
    product_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    product = await ProductRepository(db).get_product_by_id(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    await WishlistRepository(db).add_item(current_user.id, product_id)
    return ProductBase.model_validate(product)


@router.delete(
    "/me/wishlist/{product_id}",
    summary="Remove a product from current user's wishlist",
)
async def remove_from_my_wishlist(
    product_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    removed = await WishlistRepository(db).remove_item(current_user.id, product_id)
    return {"removed": removed, "product_id": product_id}


@router.delete(
    "/me/wishlist",
    summary="Clear all items from current user's wishlist",
)
async def clear_my_wishlist(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cleared = await WishlistRepository(db).clear_user_wishlist(current_user.id)
    return {"cleared": cleared}
