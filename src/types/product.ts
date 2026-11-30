export type ShoppingPlatform = 'Flipkart' | 'Myntra' | 'Alibaba';

export type AvailabilityStatus = 'In Stock' | 'Limited Stock' | 'Out of Stock';

export type CategorySlug =
  | 'fashion'
  | 'electronics'
  | 'groceries'
  | 'beauty-skincare'
  | 'kids-toys'
  | 'home-kitchen'
  | 'sports-fitness'
  | 'footwear'
  | 'health-nutrition'
  | 'books-stationery';

export interface Product {
  id: string;
  name: string;
  description: string;
  brand: string;
  image: string;
  additionalImages: string[];
  category: CategorySlug;
  subcategory?: string;
  originalPrice: number;
  discountedPrice: number;
  discountPercentage: number;
  platform: ShoppingPlatform;
  /** Known source attribution for the discount (e.g. 'Flipkart Demo Feed'). */
  discountSource: string;
  /** Clearly flags prototype mock data vs live marketplace APIs. */
  isDemoData: boolean;
  /** True only when productUrl has been verified as an exact direct listing. */
  hasVerifiedDirectUrl?: boolean;
  /** Verification status for the offer's pricing against live marketplace listings. */
  priceVerificationStatus?: 'verified' | 'unverified' | 'cached' | 'mismatch';
  /** Human-readable explanation of verification status or timestamp. */
  priceVerificationNote?: string;
  productUrl: string;
  availability: AvailabilityStatus;
  /** Actual offer expiration epoch ms when reliably known; null/undefined otherwise. */
  expirationTimestamp?: number | null;
  /** ISO timestamp of last mock verification check. */
  lastVerifiedAt: string;
  featured?: boolean;
  trending?: boolean;
  popularity: number;
  /** Prototype demonstration score (0–100) representing future AI ranking. */
  aiDealScore: number;
  aiReason?: string;
  specs?: Record<string, string>;
}

export interface CategoryDefinition {
  slug: CategorySlug;
  name: string;
  description: string;
  image: string;
  subcategories: string[];
  accentTint: string;
}

export interface PriceBandConfig {
  id: string;
  pricePoint: number;
  label: string;
  minPrice: number;
  maxPrice: number;
  tagline: string;
  description: string;
  badgeText: string;
}

export type SortOption =
  | 'recommended'
  | 'lowest-price'
  | 'highest-price'
  | 'highest-discount'
  | 'highest-original-price'
  | 'newest-deals';

export interface ProductFilterState {
  query: string;
  category: CategorySlug | 'all';
  subcategory: string;
  minPrice: string;
  maxPrice: string;
  priceRangePreset: string;
  platforms: ShoppingPlatform[];
  minDiscount: number;
  availability: AvailabilityStatus | 'all';
  sort: SortOption;
}
