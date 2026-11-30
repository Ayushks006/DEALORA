"""
scripts/seed_demo.py
────────────────────
Populates the configured database with realistic sample deals across Flipkart,
Myntra, and Alibaba, then runs the AIEngine full pipeline (scoring, price
bands, deduplication, featured selection).

Usage (from discount_platform/):
    python -m scripts.seed_demo
"""
from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone

from app.bots.base import RawProduct
from app.bots.orchestrator import CollectionOrchestrator
from app.db.init_db import init_db
from app.db.repository import CollectionLogRepository
from app.db.session import get_db_session
from app.engine.ai_engine import AIEngine
from app.models.product import Category, Platform


def build_sample_products() -> list[RawProduct]:
    now_naive = datetime.now(timezone.utc).replace(tzinfo=None)
    exp = now_naive + timedelta(days=5)

    return [
        # ₹99 band (±20%: 79.2 – 118.8)
        RawProduct(
            source_id="demo-fk-99-pen",
            platform=Platform.FLIPKART,
            name="Muji Smooth Gel Ink Pen Pack of 5",
            description="0.5mm smooth gel ink pens for everyday notes and journaling.",
            brand="Muji",
            product_url="https://www.flipkart.com/muji-gel-pen-pack/p/demo1",
            original_price=249.0,
            discounted_price=99.0,
            discount_percent=60.24,
            image_url="https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?auto=format&fit=crop&w=800&q=80",
            category=Category.BOOKS,
            deal_expires_at=exp,
        ),
        RawProduct(
            source_id="demo-ab-99-cable",
            platform=Platform.ALIBABA,
            name="Braided USB-C Fast Charging Cable 1.5m",
            description="Durable nylon-braided Type-C cable supporting 60W PD fast charging.",
            brand="UGREEN",
            product_url="https://www.alibaba.com/product-detail/demo-usbc-cable.html",
            original_price=299.0,
            discounted_price=95.0,
            discount_percent=68.23,
            image_url="https://images.unsplash.com/photo-1618410320928-25228d811631?auto=format&fit=crop&w=800&q=80",
            category=Category.ELECTRONICS,
            deal_expires_at=exp,
        ),
        # ₹199 band (±20%: 159.2 – 238.8)
        RawProduct(
            source_id="demo-fk-199-oats",
            platform=Platform.FLIPKART,
            name="Quaker Rolled Oats 1kg High-Fiber Pack",
            description="100% wholegrain rolled oats for healthy daily breakfast.",
            brand="Quaker",
            product_url="https://www.flipkart.com/quaker-rolled-oats-1kg/p/demo2",
            original_price=399.0,
            discounted_price=199.0,
            discount_percent=50.13,
            image_url="https://images.unsplash.com/photo-1517673132405-a56a62b18caf?auto=format&fit=crop&w=800&q=80",
            category=Category.HEALTH_NUTRITION,
            deal_expires_at=exp,
        ),
        RawProduct(
            source_id="demo-mn-199-tee",
            platform=Platform.MYNTRA,
            name="Roadster Pure Cotton Crew Neck T-Shirt",
            description="Breathable 100% combed cotton solid t-shirt in relaxed fit.",
            brand="Roadster",
            product_url="https://www.myntra.com/tshirts/roadster/demo3/buy",
            original_price=599.0,
            discounted_price=199.0,
            discount_percent=66.78,
            image_url="https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80",
            category=Category.CLOTHING,
            deal_expires_at=exp,
        ),
        # ₹399 band (±20%: 319.2 – 478.8)
        RawProduct(
            source_id="demo-mn-399-cleanser",
            platform=Platform.MYNTRA,
            name="Minimalist Salicylic Acid 2% Face Cleanser 100ml",
            description="Gentle daily exfoliating cleanser for clear, balanced skin.",
            brand="Minimalist",
            product_url="https://www.myntra.com/face-wash/minimalist/demo4/buy",
            original_price=699.0,
            discounted_price=349.0,
            discount_percent=50.07,
            image_url="https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=800&q=80",
            category=Category.SKINCARE,
            deal_expires_at=exp,
        ),
        RawProduct(
            source_id="demo-ab-399-hub",
            platform=Platform.ALIBABA,
            name="4-Port USB-C 3.0 Aluminum Hub Adapter",
            description="Compact multi-port USB-C hub with 5Gbps data transfer.",
            brand="UGREEN",
            product_url="https://www.alibaba.com/product-detail/demo-usbc-hub.html",
            original_price=999.0,
            discounted_price=399.0,
            discount_percent=60.06,
            image_url="https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=800&q=80",
            category=Category.ACCESSORIES,
            deal_expires_at=exp,
        ),
        # ₹599 band (±20%: 479.2 – 718.8)
        RawProduct(
            source_id="demo-fk-599-mouse",
            platform=Platform.FLIPKART,
            name="Logitech G102 Lightsync Gaming Mouse",
            description="8000 DPI gaming-grade optical sensor with customizable RGB.",
            brand="Logitech",
            product_url="https://www.flipkart.com/logitech-g102-gaming-mouse/p/demo5",
            original_price=1495.0,
            discounted_price=599.0,
            discount_percent=59.93,
            image_url="https://images.unsplash.com/photo-1527814050087-3793815479db?auto=format&fit=crop&w=800&q=80",
            category=Category.GAMING,
            deal_expires_at=exp,
        ),
        RawProduct(
            source_id="demo-mn-599-serum",
            platform=Platform.MYNTRA,
            name="The Derma Co 10% Niacinamide Face Serum 30ml",
            description="Dermatologist-tested niacinamide serum for even skin tone.",
            brand="The Derma Co",
            product_url="https://www.myntra.com/serum/the-derma-co/demo6/buy",
            original_price=1199.0,
            discounted_price=549.0,
            discount_percent=54.21,
            image_url="https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80",
            category=Category.SKINCARE,
            deal_expires_at=exp,
        ),
        # ₹999 band (±20%: 799.2 – 1198.8)
        RawProduct(
            source_id="demo-mn-999-sneakers",
            platform=Platform.MYNTRA,
            name="Puma Smash v2 Canvas Sneakers",
            description="Classic low-top court sneakers with cushioned SoftFoam+ insole.",
            brand="Puma",
            product_url="https://www.myntra.com/casual-shoes/puma/demo7/buy",
            original_price=2999.0,
            discounted_price=999.0,
            discount_percent=66.69,
            image_url="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
            category=Category.FOOTWEAR,
            deal_expires_at=exp,
        ),
        RawProduct(
            source_id="demo-fk-999-earbuds",
            platform=Platform.FLIPKART,
            name="boAt Airdopes 141 ANC Wireless Earbuds",
            description="42H playback, 32dB Active Noise Cancellation, ASAP Charge.",
            brand="boAt",
            product_url="https://www.flipkart.com/boat-airdopes-141/p/demo8",
            original_price=2990.0,
            discounted_price=899.0,
            discount_percent=69.93,
            image_url="https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80",
            category=Category.ELECTRONICS,
            deal_expires_at=exp,
        ),
        RawProduct(
            source_id="demo-fk-999-whey",
            platform=Platform.FLIPKART,
            name="MuscleBlaze Beginner's Whey Protein 1kg Chocolate",
            description="12g protein per serving with added digestive enzymes.",
            brand="MuscleBlaze",
            product_url="https://www.flipkart.com/muscleblaze-whey-1kg/p/demo9",
            original_price=1999.0,
            discounted_price=999.0,
            discount_percent=50.03,
            image_url="https://images.unsplash.com/photo-1593095948071-474c5cc2989d?auto=format&fit=crop&w=800&q=80",
            category=Category.HEALTH_NUTRITION,
            deal_expires_at=exp,
        ),
        RawProduct(
            source_id="demo-ab-999-lamp",
            platform=Platform.ALIBABA,
            name="Minimalist Rechargeable LED Desk Lamp",
            description="3-level touch dimming warm-to-cool LED desk lamp with USB-C.",
            brand="Baseus",
            product_url="https://www.alibaba.com/product-detail/demo-led-lamp.html",
            original_price=2200.0,
            discounted_price=849.0,
            discount_percent=61.41,
            image_url="https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80",
            category=Category.HOME_LIVING,
            deal_expires_at=exp,
        ),
        # Higher-value featured/trending deals
        RawProduct(
            source_id="demo-fk-ssd",
            platform=Platform.FLIPKART,
            name="Crucial P3 500GB PCIe 3.0 NVMe M.2 SSD",
            description="Read speeds up to 3500MB/s for laptops and gaming desktops.",
            brand="Crucial",
            product_url="https://www.flipkart.com/crucial-p3-500gb-ssd/p/demo10",
            original_price=4999.0,
            discounted_price=2399.0,
            discount_percent=52.01,
            image_url="https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=800&q=80",
            category=Category.COMPUTER_COMPONENTS,
            deal_expires_at=exp,
        ),
        RawProduct(
            source_id="demo-mn-jacket",
            platform=Platform.MYNTRA,
            name="H&M Relaxed Fit Cotton Denim Overshirt",
            description="Mid-weight washed cotton twill overshirt with chest pockets.",
            brand="H&M",
            product_url="https://www.myntra.com/shirts/hm/demo11/buy",
            original_price=3499.0,
            discounted_price=1499.0,
            discount_percent=57.16,
            image_url="https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=800&q=80",
            category=Category.CLOTHING,
            deal_expires_at=exp,
        ),
        RawProduct(
            source_id="demo-fk-mat",
            platform=Platform.FLIPKART,
            name="Boldfit 6mm Anti-Slip TPE Yoga Mat",
            description="Dual-layer eco-friendly TPE mat with carry strap.",
            brand="Boldfit",
            product_url="https://www.flipkart.com/boldfit-yoga-mat-6mm/p/demo12",
            original_price=1299.0,
            discounted_price=449.0,
            discount_percent=65.43,
            image_url="https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?auto=format&fit=crop&w=800&q=80",
            category=Category.SPORTS,
            deal_expires_at=exp,
        ),
        RawProduct(
            source_id="demo-fk-atomic",
            platform=Platform.FLIPKART,
            name="Atomic Habits by James Clear (Paperback)",
            description="Tiny Changes, Remarkable Results — international bestseller.",
            brand="Penguin",
            product_url="https://www.flipkart.com/atomic-habits-book/p/demo13",
            original_price=799.0,
            discounted_price=299.0,
            discount_percent=62.58,
            image_url="https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=800&q=80",
            category=Category.BOOKS,
            deal_expires_at=exp,
        ),
    ]


async def main() -> None:
    await init_db()
    orchestrator = CollectionOrchestrator()
    items = build_sample_products()

    for platform in (Platform.FLIPKART, Platform.MYNTRA, Platform.ALIBABA):
        batch = [p for p in items if p.platform == platform]
        if not batch:
            continue
        async with get_db_session() as session:
            log = await CollectionLogRepository(session).start_run(platform)
            log_id = log.id
        await orchestrator._persist(platform, batch, log_id)

    ai = AIEngine()
    summary = await ai.run_full_pipeline()
    print(f"Seed complete: {summary}")


if __name__ == "__main__":
    asyncio.run(main())
