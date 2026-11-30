export type BackendPlatform = 'flipkart' | 'myntra' | 'alibaba';

export type BackendCategory =
  | 'Clothing'
  | 'Skincare'
  | 'Health & Nutrition'
  | 'Electronics'
  | 'Computer Components'
  | 'Gaming'
  | 'Home & Living'
  | 'Footwear'
  | 'Accessories'
  | 'Sports'
  | 'Books'
  | 'Other';

export type BackendDealStatus =
  | 'active'
  | 'expired'
  | 'out_of_stock'
  | 'pending_validation';

export interface BackendProduct {
  id: number;
  source_id: string;
  platform: BackendPlatform;
  name: string;
  product_url: string;
  image_url: string | null;
  brand: string | null;
  description: string | null;
  original_price: number;
  discounted_price: number;
  discount_percent: number;
  currency: string;
  category: BackendCategory;
  tags: string | null;
  status: BackendDealStatus;
  is_available: boolean;
  deal_expires_at: string | null;
  deal_score: number;
  popularity_score: number;
  quality_score: number;
  price_section: number | null;
  is_featured: boolean;
  first_seen_at: string;
  last_checked_at: string;
  last_updated_at: string;
}

export interface ProductListResponse {
  total: number;
  limit: number;
  offset: number;
  items: BackendProduct[];
}

export interface FeaturedDealsResponse {
  date: string;
  deals: BackendProduct[];
}

export interface PriceSectionInfo {
  section: number;
  label: string;
  min_price: number;
  max_price: number;
  count: number;
}

export interface PriceSectionResponse {
  section: number;
  min_price: number;
  max_price: number;
  total: number;
  limit: number;
  offset: number;
  items: BackendProduct[];
}

export interface CategoryInfo {
  category: BackendCategory;
  count: number;
}

export interface PickedForYouResponse {
  total: number;
  limit: number;
  offset: number;
  items: BackendProduct[];
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  refresh_token: string | null;
  user_id: number;
  email: string;
  name: string;
}

export interface UserProfileResponse {
  id: number;
  supabase_auth_id: string | null;
  name: string;
  email: string;
  preferred_categories: string | null;
  created_at: string;
}

export interface UserInterestItem {
  category: BackendCategory;
  interest_weight: number;
}

export interface UserInterestsUpdateRequest {
  interests: UserInterestItem[];
  preferred_categories?: BackendCategory[];
}

export interface UserInterestSchema {
  id: number;
  user_id: number;
  category_id: number;
  category_name: string | null;
  interest_weight: number;
  updated_at: string;
}

export interface SearchHistorySchema {
  id: number;
  user_id: number | null;
  keyword: string;
  category: string | null;
  platform: string | null;
  min_price: number | null;
  max_price: number | null;
  timestamp: string;
}
