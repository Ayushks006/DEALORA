import {
  PRODUCTS,
  BROWSABLE_PRODUCTS,
  RAW_PRODUCTS,
  TRENDING_PRODUCTS,
  AI_RECOMMENDATIONS,
  BIGGEST_DISCOUNTS,
} from '../data/products';
import { FEATURED_DEALS, getTopFeaturedDeals } from '../data/featuredDeals';
import { getCategoryBySlug } from '../data/categories';
import { getPriceSectionById } from '../data/priceSections';
import { Product, ProductFilterState } from '../types/product';
import { getEligibleProducts, isProductEligible } from '../utils/productEligibility';
import {
  MAX_BROWSING_PRICE_INR,
  getBrowsableProducts,
  hasExplicitSearchIntent,
  isWithinBrowsingPriceLimit,
} from '../utils/productVisibility';

export const DEFAULT_FILTERS: ProductFilterState = {
  query: '',
  category: 'all',
  subcategory: '',
  minPrice: '',
  maxPrice: '',
  priceRangePreset: '',
  platforms: [],
  minDiscount: 0,
  availability: 'all',
  sort: 'recommended',
};

export function filterAndSortProducts(
  source: Product[],
  filters: Partial<ProductFilterState>
): Product[] {
  const rawQuery = filters.query ?? '';
  const query = rawQuery.trim().toLowerCase();
  const category = filters.category ?? 'all';
  const subcategory = (filters.subcategory ?? '').trim().toLowerCase();
  const minPrice = filters.minPrice ? Number(filters.minPrice) : null;
  const maxPrice = filters.maxPrice ? Number(filters.maxPrice) : null;
  const platforms = filters.platforms ?? [];
  const minDiscount = filters.minDiscount ?? 0;
  const availability = filters.availability ?? 'all';
  const sort = filters.sort ?? 'recommended';

  // Visibility rule: products > ₹999 only appear on explicit non-generic search
  // AND only if the user hasn't capped maxPrice <= ₹999.
  const explicitSearch = hasExplicitSearchIntent(rawQuery);
  const cappedAtOrBelowLimit =
    maxPrice !== null && !Number.isNaN(maxPrice) && maxPrice <= MAX_BROWSING_PRICE_INR;
  const allowAboveLimit = explicitSearch && !cappedAtOrBelowLimit;

  const filtered = getEligibleProducts(source).filter((product) => {
    if (!allowAboveLimit && !isWithinBrowsingPriceLimit(product)) {
      return false;
    }

    if (query) {
      const categoryName = getCategoryBySlug(product.category)?.name ?? '';
      const searchable = [
        product.name,
        product.brand,
        product.category,
        categoryName,
        product.subcategory ?? '',
        product.platform,
        product.description,
      ]
        .join(' ')
        .toLowerCase();
      const tokens = query.split(/\s+/).filter(Boolean);
      if (!tokens.every((token) => searchable.includes(token))) return false;
    }

    if (category !== 'all' && product.category !== category) return false;

    if (
      subcategory &&
      (product.subcategory ?? '').toLowerCase() !== subcategory
    ) {
      return false;
    }

    if (minPrice !== null && !Number.isNaN(minPrice) && product.discountedPrice < minPrice) {
      return false;
    }

    if (maxPrice !== null && !Number.isNaN(maxPrice) && product.discountedPrice > maxPrice) {
      return false;
    }

    if (platforms.length > 0 && !platforms.includes(product.platform)) {
      return false;
    }

    if (minDiscount > 0 && product.discountPercentage < minDiscount) {
      return false;
    }

    if (availability !== 'all' && product.availability !== availability) {
      return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case 'lowest-price':
        return a.discountedPrice - b.discountedPrice;
      case 'highest-price':
        return b.discountedPrice - a.discountedPrice;
      case 'highest-discount':
        return b.discountPercentage - a.discountPercentage;
      case 'highest-original-price':
        return b.originalPrice - a.originalPrice;
      case 'newest-deals':
        return new Date(b.lastVerifiedAt).getTime() - new Date(a.lastVerifiedAt).getTime();
      case 'recommended':
      default:
        return b.aiDealScore - a.aiDealScore;
    }
  });
}

export function getProductById(id: string): Product | undefined {
  return RAW_PRODUCTS.find((p) => p.id === id);
}

export function getSimilarProducts(product: Product, limit = 4): Product[] {
  return getBrowsableProducts(PRODUCTS)
    .filter((p) => p.id !== product.id && p.category === product.category)
    .sort((a, b) => {
      const aSubMatch =
        product.subcategory && a.subcategory === product.subcategory ? 1 : 0;
      const bSubMatch =
        product.subcategory && b.subcategory === product.subcategory ? 1 : 0;
      if (aSubMatch !== bSubMatch) return bSubMatch - aSubMatch;
      return b.aiDealScore - a.aiDealScore;
    })
    .slice(0, limit);
}

export function getProductsByPriceBand(bandId: string): Product[] {
  const band = getPriceSectionById(bandId);
  if (!band) return [];
  return getBrowsableProducts(PRODUCTS)
    .filter(
      (p) => p.discountedPrice >= band.minPrice && p.discountedPrice <= band.maxPrice
    )
    .sort((a, b) => b.aiDealScore - a.aiDealScore);
}

export function getSearchSuggestions(query: string, limit = 6): string[] {
  const q = query.trim().toLowerCase();
  const baseTerms = Array.from(
    new Set([
      ...BROWSABLE_PRODUCTS.map((p) => p.brand),
      'USB-C Cable',
      'Niacinamide Serum',
      'Coffee Dripper',
      'Trench Waistcoat',
      'Gel Pens',
      'USB-C Hub',
    ])
  );
  if (!q) return baseTerms.slice(0, limit);

  const pool = hasExplicitSearchIntent(q) ? PRODUCTS : BROWSABLE_PRODUCTS;
  const matchedProducts = pool
    .filter((p) => {
      const categoryName = getCategoryBySlug(p.category)?.name ?? '';
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.platform.toLowerCase().includes(q) ||
        categoryName.toLowerCase().includes(q)
      );
    })
    .map((p) => p.name);

  return Array.from(
    new Set([
      ...matchedProducts,
      ...baseTerms.filter((t) => t.toLowerCase().includes(q)),
    ])
  ).slice(0, limit);
}

export {
  PRODUCTS,
  BROWSABLE_PRODUCTS,
  FEATURED_DEALS,
  getTopFeaturedDeals,
  TRENDING_PRODUCTS,
  AI_RECOMMENDATIONS,
  BIGGEST_DISCOUNTS,
  isProductEligible,
  getEligibleProducts,
  getBrowsableProducts,
  MAX_BROWSING_PRICE_INR,
};
