"""
app/db/repository.py
─────────────────────
Data-access layer: all DB read/write operations for the 9-table PostgreSQL schema.
Keeps business logic decoupled from SQLAlchemy specifics.
"""
from __future__ import annotations

import hashlib
import re
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional, Sequence

from sqlalchemy import and_, delete, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.product import (
    Category,
    CategoryModel,
    CollectionLog,
    Deal,
    DealStatus,
    FeaturedDeal,
    Platform,
    PlatformModel,
    Product,
    SearchHistory,
    User,
    UserInterest,
    WishlistItem,
    utcnow_naive,
)


def _normalize_naive_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


def _matching_categories_for_token(token: str) -> list[Category]:
    tok = token.lower()
    return [cat for cat in Category if tok in cat.value.lower()]


def _compute_fingerprint(name: str, brand: Optional[str]) -> str:
    tokens = sorted(t for t in re.split(r"\W+", f"{brand or ''} {name}".lower()) if len(t) >= 2)
    return hashlib.sha256(" ".join(tokens).encode("utf-8")).hexdigest()[:32]


class ProductRepository:

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    # ── Reference Lookup Helpers ──────────────────────────────────────────────

    async def _resolve_platform_id(self, platform: Platform) -> Optional[int]:
        res = await self.session.execute(
            select(PlatformModel.id).where(PlatformModel.name == platform.value)
        )
        return res.scalar_one_or_none()

    async def _resolve_category_id(self, category: Category) -> Optional[int]:
        res = await self.session.execute(
            select(CategoryModel.id).where(CategoryModel.name == category.value)
        )
        return res.scalar_one_or_none()

    # ── Shared active / filter conditions ─────────────────────────────────────

    @staticmethod
    def _active_conditions(now: Optional[datetime] = None) -> list:
        current = now or utcnow_naive()
        return [
            Product.status == DealStatus.ACTIVE,
            Product.is_available.is_(True),
            or_(
                Product.deal_expires_at.is_(None),
                Product.deal_expires_at > current,
            ),
        ]

    def _build_filter_conditions(
        self,
        category: Optional[Category] = None,
        categories: Optional[List[Category]] = None,
        platform: Optional[Platform] = None,
        platforms: Optional[List[Platform]] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        min_discount: Optional[float] = None,
        search_query: Optional[str] = None,
        price_section: Optional[int] = None,
    ) -> list:
        conditions = self._active_conditions()

        if categories:
            conditions.append(Product.category.in_(categories))
        elif category:
            conditions.append(Product.category == category)
        if platforms:
            conditions.append(Product.platform.in_(platforms))
        elif platform:
            conditions.append(Product.platform == platform)
        if min_price is not None:
            conditions.append(Product.discounted_price >= min_price)
        if max_price is not None:
            conditions.append(Product.discounted_price <= max_price)
        if min_discount is not None:
            conditions.append(Product.discount_percent >= min_discount)
        if price_section is not None:
            conditions.append(Product.price_section == price_section)
        if search_query:
            tokens = [t.strip() for t in search_query.split() if t.strip()]
            for token in tokens:
                like = f"%{token}%"
                token_clauses = [
                    Product.name.ilike(like),
                    Product.brand.ilike(like),
                    Product.tags.ilike(like),
                    Product.description.ilike(like),
                ]
                matching_cats = _matching_categories_for_token(token)
                if matching_cats:
                    token_clauses.append(Product.category.in_(matching_cats))
                conditions.append(or_(*token_clauses))

        return conditions

    # ── Upsert ───────────────────────────────────────────────────────────────

    async def upsert_product(self, data: dict) -> tuple[Product, bool]:
        """
        Insert or update a product. Returns (product, created: bool).
        Populates title, inr_price, fingerprint, platform_id, and category_id.
        """
        payload = dict(data)
        if "deal_expires_at" in payload:
            payload["deal_expires_at"] = _normalize_naive_utc(payload["deal_expires_at"])

        payload.setdefault("title", payload.get("name"))
        payload.setdefault("inr_price", payload.get("discounted_price"))
        payload.setdefault(
            "fingerprint",
            _compute_fingerprint(payload.get("name", ""), payload.get("brand")),
        )

        if payload.get("platform_id") is None and isinstance(payload.get("platform"), Platform):
            payload["platform_id"] = await self._resolve_platform_id(payload["platform"])
        if payload.get("category_id") is None and isinstance(payload.get("category"), Category):
            payload["category_id"] = await self._resolve_category_id(payload["category"])

        now = utcnow_naive()
        result = await self.session.execute(
            select(Product).where(
                and_(
                    Product.source_id == payload["source_id"],
                    Product.platform == payload["platform"],
                )
            )
        )
        product: Optional[Product] = result.scalar_one_or_none()

        if product is None:
            product = Product(**payload)
            product.first_seen_at = now
            product.last_updated_at = now
            created = True
            self.session.add(product)
        else:
            for key, value in payload.items():
                setattr(product, key, value)
            product.last_updated_at = now
            created = False

        product.last_checked_at = now
        await self.session.flush()
        return product, created

    # ── Queries ──────────────────────────────────────────────────────────────

    async def get_product_by_id(self, product_id: int) -> Optional[Product]:
        result = await self.session.execute(
            select(Product).where(Product.id == product_id)
        )
        return result.scalar_one_or_none()

    async def get_active_products(
        self,
        category: Optional[Category] = None,
        platform: Optional[Platform] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        min_discount: Optional[float] = None,
        search_query: Optional[str] = None,
        price_section: Optional[int] = None,
        limit: int = 100,
        offset: int = 0,
    ) -> Sequence[Product]:
        """Filtered query over active, unexpired products."""
        items, _ = await self.get_active_products_with_total(
            category=category,
            platform=platform,
            min_price=min_price,
            max_price=max_price,
            min_discount=min_discount,
            search_query=search_query,
            price_section=price_section,
            limit=limit,
            offset=offset,
        )
        return items

    async def get_active_products_with_total(
        self,
        category: Optional[Category] = None,
        categories: Optional[List[Category]] = None,
        platform: Optional[Platform] = None,
        platforms: Optional[List[Platform]] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        min_discount: Optional[float] = None,
        search_query: Optional[str] = None,
        price_section: Optional[int] = None,
        sort: str = "recommended",
        limit: int = 100,
        offset: int = 0,
    ) -> tuple[Sequence[Product], int]:
        """Filtered query returning (items, total_matching_count)."""
        conditions = self._build_filter_conditions(
            category=category,
            categories=categories,
            platform=platform,
            platforms=platforms,
            min_price=min_price,
            max_price=max_price,
            min_discount=min_discount,
            search_query=search_query,
            price_section=price_section,
        )

        total_res = await self.session.execute(
            select(func.count()).select_from(Product).where(and_(*conditions))
        )
        total = int(total_res.scalar_one())

        order_map = {
            "recommended": (Product.deal_score.desc(), Product.discount_percent.desc()),
            "lowest-price": (Product.discounted_price.asc(), Product.deal_score.desc()),
            "highest-price": (Product.discounted_price.desc(), Product.deal_score.desc()),
            "highest-discount": (Product.discount_percent.desc(), Product.deal_score.desc()),
            "highest-original-price": (Product.original_price.desc(), Product.deal_score.desc()),
            "newest-deals": (Product.first_seen_at.desc(), Product.deal_score.desc()),
        }
        order_clauses = order_map.get(sort, order_map["recommended"])

        stmt = (
            select(Product)
            .where(and_(*conditions))
            .order_by(*order_clauses)
            .limit(limit)
            .offset(offset)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all(), total

    async def get_featured_products_today(self) -> Sequence[Product]:
        """Return today's active, unexpired featured products ordered by slot."""
        today = date.today().isoformat()
        stmt = (
            select(Product)
            .join(FeaturedDeal, FeaturedDeal.product_id == Product.id)
            .where(
                and_(
                    FeaturedDeal.valid_date == today,
                    *self._active_conditions(),
                )
            )
            .order_by(FeaturedDeal.slot)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_products_for_price_section(
        self, section: int, limit: int = 50, offset: int = 0
    ) -> Sequence[Product]:
        items, _ = await self.get_active_products_with_total(
            price_section=section, limit=limit, offset=offset
        )
        return items

    async def get_products_for_price_section_with_total(
        self,
        section: int,
        categories: Optional[List[Category]] = None,
        platforms: Optional[List[Platform]] = None,
        min_discount: Optional[float] = None,
        sort: str = "recommended",
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[Sequence[Product], int]:
        return await self.get_active_products_with_total(
            price_section=section,
            categories=categories,
            platforms=platforms,
            min_discount=min_discount,
            sort=sort,
            limit=limit,
            offset=offset,
        )

    async def get_picked_for_you(
        self,
        categories: Optional[List[Category]] = None,
        limit: int = 40,
        offset: int = 0,
    ) -> Sequence[Product]:
        """Return AI-ranked Picked for You feed."""
        conditions = self._active_conditions()
        if categories:
            conditions.append(Product.category.in_(categories))
        stmt = (
            select(Product)
            .where(and_(*conditions))
            .order_by(Product.deal_score.desc(), Product.discount_percent.desc())
            .limit(limit)
            .offset(offset)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_all_active_candidates(self, limit: int = 1000) -> Sequence[Product]:
        """Return active, unexpired products ordered by deal_score for AI ranking."""
        stmt = (
            select(Product)
            .where(and_(*self._active_conditions()))
            .order_by(Product.deal_score.desc())
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_all_active_for_scoring(self) -> Sequence[Product]:
        result = await self.session.execute(
            select(Product).where(Product.status != DealStatus.EXPIRED)
        )
        return result.scalars().all()

    async def count_active(self) -> int:
        result = await self.session.execute(
            select(func.count()).select_from(Product).where(and_(*self._active_conditions()))
        )
        return int(result.scalar_one())

    async def get_price_section_counts(self) -> dict[int, int]:
        rows = await self.session.execute(
            select(Product.price_section, func.count())
            .where(and_(*self._active_conditions(), Product.price_section.is_not(None)))
            .group_by(Product.price_section)
        )
        return {int(row[0]): int(row[1]) for row in rows.all()}

    async def get_category_counts(self) -> dict[Category, int]:
        rows = await self.session.execute(
            select(Product.category, func.count())
            .where(and_(*self._active_conditions()))
            .group_by(Product.category)
        )
        return {row[0]: int(row[1]) for row in rows.all()}

    async def bulk_update_scores(self, updates: list[dict]) -> None:
        """
        Update Product cached scores/price_section and upsert the relational Deal record.
        """
        product_cols = {
            "category",
            "deal_score",
            "popularity_score",
            "quality_score",
            "price_section",
        }
        for item in updates:
            pid = item["id"]
            values = {k: v for k, v in item.items() if k in product_cols}
            if isinstance(values.get("category"), Category):
                cat_id = await self._resolve_category_id(values["category"])
                if cat_id is not None:
                    values["category_id"] = cat_id
            if values:
                await self.session.execute(
                    update(Product).where(Product.id == pid).values(**values)
                )

            # Sync detailed AI scoring breakdown into the `deals` table
            prod = await self.get_product_by_id(pid)
            if prod is not None:
                deal_res = await self.session.execute(
                    select(Deal).where(Deal.product_id == pid)
                )
                deal = deal_res.scalar_one_or_none()
                deal_payload = {
                    "discount_score": float(item.get("discount_score", 0.0)),
                    "price_score": float(item.get("price_score", 0.0)),
                    "popularity_score": float(item.get("popularity_score", 0.0)),
                    "freshness_score": float(item.get("freshness_score", 0.0)),
                    "data_quality_score": float(item.get("quality_score", 0.0)),
                    "final_ai_score": float(item.get("deal_score", 0.0)),
                    "price_band": item.get("price_section"),
                    "status": prod.status,
                    "expiry": prod.deal_expires_at,
                    "updated_at": utcnow_naive(),
                }
                if deal is None:
                    self.session.add(Deal(product_id=pid, **deal_payload))
                else:
                    for dk, dv in deal_payload.items():
                        setattr(deal, dk, dv)

    async def clear_featured_flag(self) -> None:
        await self.session.execute(update(Product).values(is_featured=False))

    async def set_featured_products(self, product_ids: list[int]) -> None:
        today = date.today().isoformat()
        now = utcnow_naive()
        expiry_time = now + timedelta(hours=24)
        await self.clear_featured_flag()
        for slot, pid in enumerate(product_ids, start=1):
            await self.session.execute(
                update(Product).where(Product.id == pid).values(is_featured=True)
            )
            prod = await self.get_product_by_id(pid)
            cat_name = prod.category.value if prod and prod.category else None

            existing = await self.session.execute(
                select(FeaturedDeal).where(
                    and_(
                        FeaturedDeal.slot == slot,
                        FeaturedDeal.valid_date == today,
                    )
                )
            )
            fd = existing.scalar_one_or_none()
            if fd:
                fd.product_id = pid
                fd.ranking_position = slot
                fd.category = cat_name
                fd.selected_at = now
                fd.start_time = now
                fd.expiry_time = expiry_time
                fd.is_locked = True
            else:
                self.session.add(
                    FeaturedDeal(
                        product_id=pid,
                        slot=slot,
                        ranking_position=slot,
                        category=cat_name,
                        valid_date=today,
                        selected_at=now,
                        start_time=now,
                        expiry_time=expiry_time,
                        is_locked=True,
                    )
                )
        await self.session.flush()

    async def mark_expired(self, product_ids: list[int]) -> None:
        if not product_ids:
            return
        await self.session.execute(
            update(Product)
            .where(Product.id.in_(product_ids))
            .values(status=DealStatus.EXPIRED, is_available=False, is_featured=False)
        )
        await self.session.execute(
            update(Deal)
            .where(Deal.product_id.in_(product_ids))
            .values(status=DealStatus.EXPIRED, updated_at=utcnow_naive())
        )

    async def find_expired_or_stale_ids(self, stale_hours: int) -> list[int]:
        """Return IDs of active deals whose expiration passed or check timestamp is stale."""
        now = utcnow_naive()
        stale_cutoff = now - timedelta(hours=stale_hours)
        result = await self.session.execute(
            select(Product.id).where(
                and_(
                    Product.status == DealStatus.ACTIVE,
                    or_(
                        and_(
                            Product.deal_expires_at.is_not(None),
                            Product.deal_expires_at < now,
                        ),
                        Product.last_checked_at < stale_cutoff,
                    ),
                )
            )
        )
        return [int(pid) for pid in result.scalars().all()]


# ── Collection Log Repository ─────────────────────────────────────────────────

class CollectionLogRepository:

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def start_run(self, platform: Platform) -> CollectionLog:
        plat_res = await self.session.execute(
            select(PlatformModel.id).where(PlatformModel.name == platform.value)
        )
        platform_id = plat_res.scalar_one_or_none()

        log = CollectionLog(
            platform=platform,
            platform_id=platform_id,
            collection_status="running",
            started_at=utcnow_naive(),
        )
        self.session.add(log)
        await self.session.flush()
        return log

    async def finish_run(self, log_id: int, **kwargs) -> None:
        await self.session.execute(
            update(CollectionLog)
            .where(CollectionLog.id == log_id)
            .values(finished_at=utcnow_naive(), **kwargs)
        )

    async def get_recent_logs(self, limit: int = 20) -> Sequence[CollectionLog]:
        result = await self.session.execute(
            select(CollectionLog)
            .order_by(CollectionLog.started_at.desc())
            .limit(limit)
        )
        return result.scalars().all()


# ── User, Interests & Search History Repositories ─────────────────────────────

class UserRepository:

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_by_id(self, user_id: int) -> Optional[User]:
        res = await self.session.execute(select(User).where(User.id == user_id))
        return res.scalar_one_or_none()

    async def get_by_auth_id(self, supabase_auth_id: str) -> Optional[User]:
        res = await self.session.execute(
            select(User).where(User.supabase_auth_id == supabase_auth_id)
        )
        return res.scalar_one_or_none()

    async def get_by_email(self, email: str) -> Optional[User]:
        res = await self.session.execute(select(User).where(User.email == email))
        return res.scalar_one_or_none()

    async def get_or_create_from_supabase(
        self,
        supabase_auth_id: str,
        email: str,
        name: str,
        preferred_categories: Optional[str] = None,
    ) -> User:
        user = await self.get_by_auth_id(supabase_auth_id)
        if user is None and email:
            user = await self.get_by_email(email)

        now = utcnow_naive()
        if user is None:
            user = User(
                supabase_auth_id=supabase_auth_id,
                email=email,
                name=name or email.split("@")[0],
                preferred_categories=preferred_categories,
                created_at=now,
                updated_at=now,
            )
            self.session.add(user)
        else:
            if not user.supabase_auth_id:
                user.supabase_auth_id = supabase_auth_id
            if name and user.name != name:
                user.name = name
            user.updated_at = now

        await self.session.flush()
        return user

    async def update_preferences(
        self, user_id: int, preferred_categories: Optional[List[Category]]
    ) -> Optional[User]:
        user = await self.get_by_id(user_id)
        if user is None:
            return None
        user.preferred_categories = (
            ",".join(c.value for c in preferred_categories)
            if preferred_categories
            else None
        )
        user.updated_at = utcnow_naive()
        await self.session.flush()
        return user


class UserInterestRepository:

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_user_interests(self, user_id: int) -> Sequence[UserInterest]:
        res = await self.session.execute(
            select(UserInterest)
            .where(UserInterest.user_id == user_id)
            .order_by(UserInterest.interest_weight.desc())
        )
        return res.scalars().all()

    async def set_user_interests(
        self, user_id: int, interests: list[tuple[Category, float]]
    ) -> Sequence[UserInterest]:
        """Replace a user's interest weights cleanly inside the active transaction."""
        await self.session.execute(
            delete(UserInterest).where(UserInterest.user_id == user_id)
        )
        now = utcnow_naive()
        for cat, weight in interests:
            cat_res = await self.session.execute(
                select(CategoryModel).where(CategoryModel.name == cat.value)
            )
            cat_model = cat_res.scalar_one_or_none()
            if cat_model is None:
                cat_model = CategoryModel(name=cat.value, description=cat.value)
                self.session.add(cat_model)
                await self.session.flush()

            self.session.add(
                UserInterest(
                    user_id=user_id,
                    category_id=cat_model.id,
                    category_name=cat.value,
                    interest_weight=max(0.1, float(weight)),
                    created_at=now,
                    updated_at=now,
                )
            )
        await self.session.flush()
        return await self.get_user_interests(user_id)


class SearchHistoryRepository:

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def log_search(
        self,
        keyword: str,
        user_id: Optional[int] = None,
        category: Optional[Category] = None,
        platform: Optional[Platform] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
    ) -> SearchHistory:
        entry = SearchHistory(
            user_id=user_id,
            keyword=keyword[:256],
            category=category.value if category else None,
            platform=platform.value if platform else None,
            min_price=min_price,
            max_price=max_price,
            timestamp=utcnow_naive(),
        )
        self.session.add(entry)
        await self.session.flush()
        return entry

    async def get_user_history(
        self, user_id: int, limit: int = 25
    ) -> Sequence[SearchHistory]:
        res = await self.session.execute(
            select(SearchHistory)
            .where(SearchHistory.user_id == user_id)
            .order_by(SearchHistory.timestamp.desc())
            .limit(limit)
        )
        return res.scalars().all()


class WishlistRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_user_wishlist_products(self, user_id: int) -> Sequence[Product]:
        stmt = (
            select(Product)
            .join(WishlistItem, WishlistItem.product_id == Product.id)
            .where(WishlistItem.user_id == user_id)
            .order_by(WishlistItem.created_at.desc())
        )
        res = await self.session.execute(stmt)
        return res.scalars().all()

    async def add_item(self, user_id: int, product_id: int) -> WishlistItem:
        res = await self.session.execute(
            select(WishlistItem).where(
                and_(
                    WishlistItem.user_id == user_id,
                    WishlistItem.product_id == product_id,
                )
            )
        )
        existing = res.scalar_one_or_none()
        if existing is not None:
            return existing
        item = WishlistItem(user_id=user_id, product_id=product_id, created_at=utcnow_naive())
        self.session.add(item)
        await self.session.flush()
        return item

    async def remove_item(self, user_id: int, product_id: int) -> bool:
        res = await self.session.execute(
            delete(WishlistItem).where(
                and_(
                    WishlistItem.user_id == user_id,
                    WishlistItem.product_id == product_id,
                )
            )
        )
        return (res.rowcount or 0) > 0

    async def clear_user_wishlist(self, user_id: int) -> int:
        res = await self.session.execute(
            delete(WishlistItem).where(WishlistItem.user_id == user_id)
        )
        return int(res.rowcount or 0)
