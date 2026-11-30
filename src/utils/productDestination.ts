import { Product, ShoppingPlatform } from '../types/product';
import { isProductEligible, isValidDestinationUrl } from './productEligibility';

export type DestinationUrlClassification =
  | 'VERIFIED_DIRECT_PRODUCT_URL'
  | 'MARKETPLACE_SEARCH_URL'
  | 'MARKETPLACE_CATEGORY_URL'
  | 'INVALID_URL'
  | 'UNVERIFIED_OR_UNAVAILABLE';

/**
 * Classifies a marketplace destination URL to prevent generic search pages,
 * category listings, or unverified links from being presented as direct deals.
 */
export function classifyDestinationUrl(
  url: string,
  platform: ShoppingPlatform,
  hasVerifiedDirectUrl = false
): DestinationUrlClassification {
  if (!isValidDestinationUrl(url)) {
    return 'INVALID_URL';
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'INVALID_URL';
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();
  const search = parsed.search.toLowerCase();

  if (platform === 'Flipkart') {
    if (!host.includes('flipkart.com')) return 'INVALID_URL';
    if (path.includes('/search') || parsed.searchParams.has('q')) {
      return 'MARKETPLACE_SEARCH_URL';
    }
    const isDirectListing = /\/p\/itm[a-z0-9]+/i.test(parsed.pathname);
    if (!isDirectListing) {
      return path === '/' ? 'UNVERIFIED_OR_UNAVAILABLE' : 'MARKETPLACE_CATEGORY_URL';
    }
    return hasVerifiedDirectUrl
      ? 'VERIFIED_DIRECT_PRODUCT_URL'
      : 'UNVERIFIED_OR_UNAVAILABLE';
  }

  if (platform === 'Myntra') {
    if (!host.includes('myntra.com')) return 'INVALID_URL';
    if (path.includes('/search') || parsed.searchParams.has('rawquery')) {
      return 'MARKETPLACE_SEARCH_URL';
    }
    const isDirectListing = /\/\d+\/buy\/?$/i.test(parsed.pathname);
    if (!isDirectListing) {
      return path === '/' ? 'UNVERIFIED_OR_UNAVAILABLE' : 'MARKETPLACE_CATEGORY_URL';
    }
    return hasVerifiedDirectUrl
      ? 'VERIFIED_DIRECT_PRODUCT_URL'
      : 'UNVERIFIED_OR_UNAVAILABLE';
  }

  if (platform === 'Alibaba') {
    if (!host.includes('alibaba.com')) return 'INVALID_URL';
    if (
      path.includes('/trade/search') ||
      path.includes('/search') ||
      search.includes('searchtext=')
    ) {
      return 'MARKETPLACE_SEARCH_URL';
    }
    const isDirectListing = /\/product-detail\//i.test(parsed.pathname);
    if (!isDirectListing) {
      return path === '/' ? 'UNVERIFIED_OR_UNAVAILABLE' : 'MARKETPLACE_CATEGORY_URL';
    }
    return hasVerifiedDirectUrl
      ? 'VERIFIED_DIRECT_PRODUCT_URL'
      : 'UNVERIFIED_OR_UNAVAILABLE';
  }

  return 'UNVERIFIED_OR_UNAVAILABLE';
}

export function canOpenDirectDeal(product: Product): boolean {
  if (!isProductEligible(product)) return false;
  return (
    classifyDestinationUrl(
      product.productUrl,
      product.platform,
      Boolean(product.hasVerifiedDirectUrl)
    ) === 'VERIFIED_DIRECT_PRODUCT_URL'
  );
}

export function getSafeDirectDealUrl(product: Product): string | null {
  return canOpenDirectDeal(product) ? product.productUrl : null;
}

export const DIRECT_LINK_UNAVAILABLE_MESSAGE =
  'Direct product link currently unavailable';
