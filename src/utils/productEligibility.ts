import { Product } from '../types/product';

/**
 * Centrally calculates rounded integer discount percentage from MRP and selling price.
 * Returns 0 if prices are invalid or no genuine discount exists.
 */
export function calculateDiscountPercentage(
  originalPrice: number,
  discountedPrice: number
): number {
  if (
    !Number.isFinite(originalPrice) ||
    !Number.isFinite(discountedPrice) ||
    originalPrice <= 0 ||
    discountedPrice <= 0 ||
    discountedPrice >= originalPrice
  ) {
    return 0;
  }

  return Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
}

export function isValidDestinationUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isOfferExpired(
  expirationTimestamp?: number | null,
  now = Date.now()
): boolean {
  if (expirationTimestamp === null || expirationTimestamp === undefined) {
    return false;
  }
  return expirationTimestamp <= now;
}

/**
 * Centralized product eligibility gate for DEALORA.
 * A product is eligible only when:
 * 1. originalPrice > discountedPrice (both positive finite numbers)
 * 2. Calculated discountPercentage > 0
 * 3. Offer is active (not expired and not Out of Stock)
 * 4. Valid destination URL exists
 * 5. Discount information has a known source
 */
export function isProductEligible(product: Product, now = Date.now()): boolean {
  if (
    !Number.isFinite(product.originalPrice) ||
    !Number.isFinite(product.discountedPrice) ||
    product.originalPrice <= 0 ||
    product.discountedPrice <= 0 ||
    product.originalPrice <= product.discountedPrice
  ) {
    return false;
  }

  const computedDiscount = calculateDiscountPercentage(
    product.originalPrice,
    product.discountedPrice
  );
  if (computedDiscount <= 0 || product.discountPercentage <= 0) {
    return false;
  }

  if (product.availability === 'Out of Stock') {
    return false;
  }

  if (isOfferExpired(product.expirationTimestamp, now)) {
    return false;
  }

  if (!isValidDestinationUrl(product.productUrl)) {
    return false;
  }

  if (!product.platform || !product.discountSource?.trim()) {
    return false;
  }

  return true;
}

export function normalizeProduct(
  raw: Omit<Product, 'discountPercentage'>
): Product {
  return {
    ...raw,
    discountPercentage: calculateDiscountPercentage(
      raw.originalPrice,
      raw.discountedPrice
    ),
  };
}

export function getEligibleProducts(
  products: Product[],
  now = Date.now()
): Product[] {
  return products.filter((product) => isProductEligible(product, now));
}
