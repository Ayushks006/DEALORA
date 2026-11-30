"""Initial Supabase PostgreSQL 9-table schema

Revision ID: 0001_initial_supabase_schema
Revises:
Create Date: 2026-11-30 07:25:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_supabase_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

PKInt = sa.BigInteger().with_variant(sa.Integer(), "sqlite")


def upgrade() -> None:
    # 1. users
    op.create_table(
        "users",
        sa.Column("id", PKInt, autoincrement=True, nullable=False),
        sa.Column("supabase_auth_id", sa.String(length=64), nullable=True),
        sa.Column("name", sa.String(length=256), nullable=False),
        sa.Column("email", sa.String(length=256), nullable=False),
        sa.Column("preferred_categories", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_supabase_auth_id", "users", ["supabase_auth_id"], unique=True)

    # 2. platforms
    op.create_table(
        "platforms",
        sa.Column("id", PKInt, autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=64), nullable=False),
        sa.Column("display_name", sa.String(length=128), nullable=False),
        sa.Column("base_url", sa.String(length=512), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_platforms_name", "platforms", ["name"], unique=True)

    # 3. categories
    op.create_table(
        "categories",
        sa.Column("id", PKInt, autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_categories_name", "categories", ["name"], unique=True)

    # 4. products
    op.create_table(
        "products",
        sa.Column("id", PKInt, autoincrement=True, nullable=False),
        sa.Column("source_id", sa.String(length=256), nullable=False),
        sa.Column("platform", sa.String(length=16), nullable=False),
        sa.Column("platform_id", PKInt, nullable=True),
        sa.Column("product_url", sa.Text(), nullable=False),
        sa.Column("fingerprint", sa.String(length=128), nullable=True),
        sa.Column("name", sa.String(length=512), nullable=False),
        sa.Column("title", sa.String(length=512), nullable=True),
        sa.Column("image_url", sa.Text(), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("brand", sa.String(length=256), nullable=True),
        sa.Column("original_price", sa.Float(), nullable=False),
        sa.Column("discounted_price", sa.Float(), nullable=False),
        sa.Column("discount_percent", sa.Float(), nullable=False),
        sa.Column("currency", sa.String(length=8), nullable=False),
        sa.Column("inr_price", sa.Float(), nullable=True),
        sa.Column("category", sa.String(length=32), nullable=False),
        sa.Column("category_id", PKInt, nullable=True),
        sa.Column("tags", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("is_available", sa.Boolean(), nullable=False),
        sa.Column("deal_expires_at", sa.DateTime(), nullable=True),
        sa.Column("deal_score", sa.Float(), nullable=False),
        sa.Column("popularity_score", sa.Float(), nullable=False),
        sa.Column("quality_score", sa.Float(), nullable=False),
        sa.Column("price_section", sa.Integer(), nullable=True),
        sa.Column("is_featured", sa.Boolean(), nullable=False),
        sa.Column("first_seen_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("last_checked_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("last_updated_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["platform_id"], ["platforms.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("source_id", "platform", name="uq_product_platform"),
    )
    op.create_index("ix_products_fingerprint", "products", ["fingerprint"], unique=False)
    op.create_index("ix_products_is_featured", "products", ["is_featured"], unique=False)
    op.create_index("ix_products_price_section", "products", ["price_section"], unique=False)
    op.create_index("ix_products_source_id", "products", ["source_id"], unique=False)
    op.create_index("ix_product_category_status", "products", ["category", "status"], unique=False)
    op.create_index("ix_product_discount_score", "products", ["discount_percent", "deal_score"], unique=False)
    op.create_index("ix_product_featured_status", "products", ["is_featured", "status"], unique=False)

    # 5. deals
    op.create_table(
        "deals",
        sa.Column("id", PKInt, autoincrement=True, nullable=False),
        sa.Column("product_id", PKInt, nullable=False),
        sa.Column("discount_score", sa.Float(), nullable=False),
        sa.Column("price_score", sa.Float(), nullable=False),
        sa.Column("popularity_score", sa.Float(), nullable=False),
        sa.Column("freshness_score", sa.Float(), nullable=False),
        sa.Column("data_quality_score", sa.Float(), nullable=False),
        sa.Column("final_ai_score", sa.Float(), nullable=False),
        sa.Column("price_band", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("expiry", sa.DateTime(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("product_id"),
    )
    op.create_index("ix_deals_final_ai_score", "deals", ["final_ai_score"], unique=False)
    op.create_index("ix_deals_price_band", "deals", ["price_band"], unique=False)
    op.create_index("ix_deals_product_id", "deals", ["product_id"], unique=True)

    # 6. featured_deals
    op.create_table(
        "featured_deals",
        sa.Column("id", PKInt, autoincrement=True, nullable=False),
        sa.Column("product_id", PKInt, nullable=False),
        sa.Column("slot", sa.Integer(), nullable=False),
        sa.Column("ranking_position", sa.Integer(), nullable=True),
        sa.Column("category", sa.String(length=64), nullable=True),
        sa.Column("selected_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("start_time", sa.DateTime(), nullable=True),
        sa.Column("expiry_time", sa.DateTime(), nullable=True),
        sa.Column("is_locked", sa.Boolean(), nullable=False),
        sa.Column("valid_date", sa.String(length=10), nullable=False),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slot", "valid_date", name="uq_featured_slot_date"),
    )
    op.create_index("ix_featured_deals_product_id", "featured_deals", ["product_id"], unique=False)
    op.create_index("ix_featured_deals_valid_date", "featured_deals", ["valid_date"], unique=False)

    # 7. user_interests
    op.create_table(
        "user_interests",
        sa.Column("id", PKInt, autoincrement=True, nullable=False),
        sa.Column("user_id", PKInt, nullable=False),
        sa.Column("category_id", PKInt, nullable=False),
        sa.Column("category_name", sa.String(length=128), nullable=True),
        sa.Column("interest_weight", sa.Float(), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "category_id", name="uq_user_category_interest"),
    )
    op.create_index("ix_user_interests_category_id", "user_interests", ["category_id"], unique=False)
    op.create_index("ix_user_interests_user_id", "user_interests", ["user_id"], unique=False)

    # 8. search_history
    op.create_table(
        "search_history",
        sa.Column("id", PKInt, autoincrement=True, nullable=False),
        sa.Column("user_id", PKInt, nullable=True),
        sa.Column("keyword", sa.String(length=256), nullable=False),
        sa.Column("category", sa.String(length=128), nullable=True),
        sa.Column("platform", sa.String(length=64), nullable=True),
        sa.Column("min_price", sa.Float(), nullable=True),
        sa.Column("max_price", sa.Float(), nullable=True),
        sa.Column("timestamp", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_search_history_keyword", "search_history", ["keyword"], unique=False)
    op.create_index("ix_search_history_timestamp", "search_history", ["timestamp"], unique=False)
    op.create_index("ix_search_history_user_id", "search_history", ["user_id"], unique=False)

    # 9. collection_logs
    op.create_table(
        "collection_logs",
        sa.Column("id", PKInt, autoincrement=True, nullable=False),
        sa.Column("platform", sa.String(length=16), nullable=False),
        sa.Column("platform_id", PKInt, nullable=True),
        sa.Column("collection_status", sa.String(length=32), nullable=False),
        sa.Column("started_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("finished_at", sa.DateTime(), nullable=True),
        sa.Column("products_fetched", sa.Integer(), nullable=False),
        sa.Column("products_new", sa.Integer(), nullable=False),
        sa.Column("products_updated", sa.Integer(), nullable=False),
        sa.Column("products_expired", sa.Integer(), nullable=False),
        sa.Column("rejected_products", sa.Integer(), nullable=False),
        sa.Column("errors", sa.Integer(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["platform_id"], ["platforms.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    op.drop_table("collection_logs")
    op.drop_table("search_history")
    op.drop_table("user_interests")
    op.drop_table("featured_deals")
    op.drop_table("deals")
    op.drop_table("products")
    op.drop_table("categories")
    op.drop_table("platforms")
    op.drop_table("users")
