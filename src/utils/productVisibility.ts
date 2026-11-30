import { Product } from '../types/product';
import { getEligibleProducts } from './productEligibility';

/**
 * Centralized normal-browsing price ceiling (INR).
 * Products with discountedPrice > MAX_BROWSING_PRICE_INR are hidden from
 * general discovery/browsing and only appear on explicit search or direct URL.
 */
export const MAX_BROWSING_PRICE_INR = 999;

const GENERIC_SEARCH_TERMS = new Set([
  'all',
  'deal',
  'deals',
  'discount',
  'discounts',
  'offer',
  'offers',
  'sale',
  'product',
  'products',
  'item',
  'items',
  'best',
  'top',
  'trending',
  'cheap',
]);

export function isWithinBrowsingPriceLimit(
  product: Product,
  maxPrice = MAX_BROWSING_PRICE_INR
): boolean {
  return product.discountedPrice <= maxPrice;
}

export function getBrowsableProducts(
  products: Product[],
  maxPrice = MAX_BROWSING_PRICE_INR
): Product[] {
  return getEligibleProducts(products).filter((product) =>
    isWithinBrowsingPriceLimit(product, maxPrice)
  );
}

/**
 * Returns true only when the user enters a specific product, brand, or
 * keyword query (not empty or generic browsing words like "deals" or "all").
 */
export function hasExplicitSearchIntent(query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (normalized.length < 2) return false;
  if (GENERIC_SEARCH_TERMS.has(normalized)) return false;
  return true;
}
