import { PRODUCTS } from './products';
import { Product } from '../types/product';
import { getEligibleProducts } from '../utils/productEligibility';

/**
 * Curated product IDs for the Top 4 Featured Deals section in exact display order.
 */
export const CURATED_FEATURED_DEAL_IDS = [
  'braided-usbc-cable-100w',
  'whey-isolate-unflavoured',
  'minimalist-lip-balm-spf30',
  'nothing-phone-2a-plus',
] as const;

/**
 * Returns the curated Top N Featured Deals in exact order from eligible products.
 * Allows curated > ₹999 picks in this section without changing normal browsing limits.
 */
export function getTopFeaturedDeals(
  source: Product[] = PRODUCTS,
  limit = 4
): Product[] {
  const eligible = getEligibleProducts(source);
  const byId = new Map(eligible.map((product) => [product.id, product]));

  const curated = CURATED_FEATURED_DEAL_IDS.map((id) => byId.get(id)).filter(
    (product): product is Product => Boolean(product)
  );

  if (curated.length >= limit) {
    return curated.slice(0, limit);
  }

  const curatedIds = new Set(curated.map((product) => product.id));
  const fallback = eligible
    .filter((product) => !curatedIds.has(product.id))
    .sort((a, b) => {
      if (a.discountedPrice !== b.discountedPrice) {
        return a.discountedPrice - b.discountedPrice;
      }
      return b.discountPercentage - a.discountPercentage;
    });

  return [...curated, ...fallback].slice(0, limit);
}

export const FEATURED_DEALS: Product[] = getTopFeaturedDeals();
