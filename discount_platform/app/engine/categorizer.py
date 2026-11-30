"""
app/engine/categorizer.py
─────────────────────────
Rule-based product categorizer shared by collection bots and the AI engine.
Uses boundary-aware keyword matching ordered from specific domains (Gaming,
Computer Components, Skincare, Health & Nutrition) to broader categories.
"""
from __future__ import annotations

import re
from typing import Iterable, Optional

from app.models.product import Category

# Ordered intentionally: more specific categories precede broader ones so
# e.g. "Gaming Mouse" -> Gaming and "Face Cream" -> Skincare (not RAM/Components).
CATEGORY_KEYWORDS: list[tuple[Category, list[str]]] = [
    (
        Category.GAMING,
        [
            "gaming", "gamer", "game", "controller", "gamepad", "joystick",
            "console", "xbox", "playstation", "ps5", "ps4", "nintendo",
            "steam deck", "mousepad", "gaming mouse", "gaming keyboard",
            "gaming headset", "gaming chair",
        ],
    ),
    (
        Category.COMPUTER_COMPONENTS,
        [
            "cpu", "gpu", "ram", "ssd", "hdd", "nvme", "motherboard",
            "processor", "ryzen", "intel core", "graphics card", "rtx", "gtx",
            "radeon", "power supply", "psu", "pc cooler", "liquid cooler",
            "heatsink", "cabinet",
        ],
    ),
    (
        Category.SKINCARE,
        [
            "skincare", "moisturizer", "moisturiser", "serum", "sunscreen",
            "spf", "face wash", "cleanser", "toner", "face cream", "night cream",
            "day cream", "lotion", "face mask", "eye cream", "niacinamide",
            "hyaluronic", "retinol", "salicylic", "lip balm",
        ],
    ),
    (
        Category.HEALTH_NUTRITION,
        [
            "protein", "whey", "casein", "supplement", "vitamin", "oats",
            "oatmeal", "muesli", "granola", "nutrition", "probiotic",
            "collagen", "omega", "multivitamin", "creatine", "bcaa",
            "peanut butter", "chia", "flax",
        ],
    ),
    (
        Category.FOOTWEAR,
        [
            "shoes", "shoe", "sneakers", "sneaker", "sandals", "boots",
            "slippers", "heels", "loafers", "flip flops", "running shoe",
        ],
    ),
    (
        Category.CLOTHING,
        [
            "shirt", "t-shirt", "tshirt", "dress", "jeans", "kurta", "kurti",
            "saree", "lehenga", "top", "jacket", "hoodie", "sweater", "shorts",
            "trousers", "pants", "blazer", "suit", "denim", "sweatshirt",
            "activewear", "clothing",
        ],
    ),
    (
        Category.ELECTRONICS,
        [
            "phone", "smartphone", "mobile", "laptop", "tablet", "tv",
            "television", "headphone", "headphones", "earphone", "earphones",
            "earbuds", "speaker", "camera", "charger", "cable", "monitor",
            "keyboard", "mouse", "smartwatch", "power bank", "router",
        ],
    ),
    (
        Category.HOME_LIVING,
        [
            "furniture", "sofa", "bed", "bedsheet", "mattress", "pillow",
            "curtain", "kitchen", "cookware", "utensil", "lamp", "decor",
            "blender", "mixer",
        ],
    ),
    (
        Category.SPORTS,
        [
            "yoga", "gym", "fitness", "dumbbell", "treadmill", "cycle",
            "bicycle", "badminton", "cricket", "football", "sports",
        ],
    ),
    (
        Category.BOOKS,
        ["book", "books", "novel", "textbook", "paperback", "hardcover"],
    ),
    (
        Category.ACCESSORIES,
        [
            "bag", "backpack", "wallet", "watch", "jewellery", "jewelry",
            "necklace", "ring", "bracelet", "sunglasses", "belt", "purse",
            "handbag",
        ],
    ),
]

# Precompile boundary-aware patterns so short tokens (e.g. "ram", "cpu", "tv")
# never match inside unrelated words like "cream" or "activity".
_COMPILED_PATTERNS: list[tuple[Category, list[re.Pattern[str]]]] = [
    (
        cat,
        [re.compile(rf"\b{re.escape(kw)}\b", re.IGNORECASE) for kw in keywords],
    )
    for cat, keywords in CATEGORY_KEYWORDS
]


def categorize_product(
    name: str,
    tags: Optional[Iterable[str]] = None,
    description: Optional[str] = None,
    brand: Optional[str] = None,
) -> Category:
    """
    Infer the best-matching Category from product title, tags, brand, and description.
    Scores each category by number of keyword hits; ties break by specificity order.
    """
    parts = [name or ""]
    if brand:
        parts.append(brand)
    if tags:
        if isinstance(tags, str):
            parts.append(tags)
        else:
            parts.extend(t for t in tags if t)
    if description:
        parts.append(description)

    text = " ".join(parts).strip()
    if not text:
        return Category.OTHER

    best_category = Category.OTHER
    best_hits = 0

    for category, patterns in _COMPILED_PATTERNS:
        hits = sum(1 for pat in patterns if pat.search(text))
        if hits > best_hits:
            best_hits = hits
            best_category = category

    return best_category
