import {
  AvailabilityStatus,
  CategorySlug,
  Product,
  ShoppingPlatform,
} from '../types/product';
import { classifyDestinationUrl } from '../utils/productDestination';
import {
  BackendCategory,
  BackendPlatform,
  BackendProduct,
} from './apiTypes';

const FALLBACK_IMAGE_BY_CATEGORY: Record<CategorySlug, string> = {
  fashion: '/images/categories/fashion.jpg',
  electronics:
    'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80',
  groceries:
    'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80',
  'beauty-skincare':
    'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=80',
  'kids-toys':
    'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?auto=format&fit=crop&w=800&q=80',
  'home-kitchen':
    'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80',
  'sports-fitness':
    'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80',
  footwear:
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80',
  'health-nutrition':
    'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=800&q=80',
  'books-stationery':
    'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
};

const PLATFORM_MAP: Record<BackendPlatform, ShoppingPlatform> = {
  flipkart: 'Flipkart',
  myntra: 'Myntra',
  alibaba: 'Alibaba',
};

const REVERSE_PLATFORM_MAP: Record<ShoppingPlatform, BackendPlatform> = {
  Flipkart: 'flipkart',
  Myntra: 'myntra',
  Alibaba: 'alibaba',
};

const CATEGORY_TO_SLUG: Record<BackendCategory, CategorySlug> = {
  Clothing: 'fashion',
  Skincare: 'beauty-skincare',
  'Health & Nutrition': 'health-nutrition',
  Electronics: 'electronics',
  'Computer Components': 'electronics',
  Gaming: 'electronics',
  'Home & Living': 'home-kitchen',
  Footwear: 'footwear',
  Accessories: 'electronics',
  Sports: 'sports-fitness',
  Books: 'books-stationery',
  Other: 'home-kitchen',
};

const SLUG_TO_BACKEND_CATEGORIES: Record<CategorySlug, BackendCategory[]> = {
  fashion: ['Clothing'],
  electronics: ['Electronics', 'Computer Components', 'Gaming', 'Accessories'],
  groceries: ['Health & Nutrition'],
  'beauty-skincare': ['Skincare'],
  'kids-toys': ['Other'],
  'home-kitchen': ['Home & Living', 'Other'],
  'sports-fitness': ['Sports'],
  footwear: ['Footwear'],
  'health-nutrition': ['Health & Nutrition'],
  'books-stationery': ['Books'],
};

export function toFrontendCategorySlug(category: BackendCategory): CategorySlug {
  return CATEGORY_TO_SLUG[category] ?? 'home-kitchen';
}

export function toBackendCategories(
  slug: CategorySlug | 'all',
  subcategory?: string
): BackendCategory[] | undefined {
  if (slug === 'all') return undefined;
  if (subcategory) {
    const sub = subcategory.trim().toLowerCase();
    if (sub === 'gaming') return ['Gaming'];
    if (sub === 'computer components') return ['Computer Components'];
    if (sub === 'accessories') return ['Accessories'];
  }
  return SLUG_TO_BACKEND_CATEGORIES[slug];
}

export function toBackendPlatforms(
  platforms: ShoppingPlatform[]
): BackendPlatform[] | undefined {
  if (!platforms || platforms.length === 0) return undefined;
  return platforms.map((p) => REVERSE_PLATFORM_MAP[p]).filter(Boolean);
}

function mapAvailability(item: BackendProduct): AvailabilityStatus {
  if (!item.is_available || item.status === 'out_of_stock' || item.status === 'expired') {
    return 'Out of Stock';
  }
  return 'In Stock';
}

function parseTimestamp(iso: string | null): number | null {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? null : parsed;
}

export function mapBackendProduct(item: BackendProduct): Product {
  const category = toFrontendCategorySlug(item.category);
  const platform = PLATFORM_MAP[item.platform] ?? 'Flipkart';
  const image = item.image_url?.trim() || FALLBACK_IMAGE_BY_CATEGORY[category];
  const discountPercentage = Math.round(item.discount_percent);
  const aiDealScore = Math.max(0, Math.min(100, Math.round(item.deal_score * 100)));
  const popularity = Math.max(
    0,
    Math.min(100, Math.round((item.popularity_score || item.deal_score) * 100))
  );

  const subcategory =
    item.category === 'Computer Components' ||
    item.category === 'Gaming' ||
    item.category === 'Accessories'
      ? item.category
      : undefined;

  return {
    id: String(item.id),
    name: item.name,
    description:
      item.description?.trim() ||
      `${item.brand ? `${item.brand} · ` : ''}Curated ${discountPercentage}% off deal on ${platform}.`,
    brand: item.brand?.trim() || platform,
    image,
    additionalImages: image ? [image] : [],
    category,
    subcategory,
    originalPrice: item.original_price,
    discountedPrice: item.discounted_price,
    discountPercentage,
    platform,
    discountSource: `${platform} Live Feed`,
    isDemoData: false,
    hasVerifiedDirectUrl:
      classifyDestinationUrl(item.product_url, platform, true) ===
      'VERIFIED_DIRECT_PRODUCT_URL',
    priceVerificationStatus: item.source_id.startsWith('demo-') ? 'cached' : 'verified',
    priceVerificationNote: item.source_id.startsWith('demo-')
      ? 'Demo seed data · Subject to marketplace confirmation'
      : 'Synced from active platform feed',
    productUrl: item.product_url,
    availability: mapAvailability(item),
    expirationTimestamp: parseTimestamp(item.deal_expires_at),
    lastVerifiedAt: item.last_checked_at || item.last_updated_at,
    featured: item.is_featured,
    trending: aiDealScore >= 60,
    popularity,
    aiDealScore,
    aiReason: item.is_featured
      ? `Featured Deal · Score ${aiDealScore}/100`
      : `Deal Score · ${aiDealScore}/100`,
  };
}
