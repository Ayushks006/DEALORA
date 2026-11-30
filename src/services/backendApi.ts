/**
 * src/services/backendApi.ts
 * ─────────────────────────
 * React hooks and fetch functions that call the FastAPI backend.
 * All data is normalized through productMapper before being returned as Product[].
 */
import { useEffect, useRef, useState } from 'react';
import { apiRequest, ApiError, buildUrl } from './apiClient';
import { mapBackendProduct, toBackendCategories, toBackendPlatforms } from './productMapper';
import {
  BackendProduct,
  CategoryInfo,
  FeaturedDealsResponse,
  PickedForYouResponse,
  PriceSectionInfo,
  PriceSectionResponse,
  ProductListResponse,
} from './apiTypes';
import { Product, CategorySlug, ShoppingPlatform } from '../types/product';

// ── Shared async state shape ──────────────────────────────────────────────────

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  isBackendUnavailable: boolean;
}

function initialState<T>(): AsyncState<T> {
  return { data: null, loading: true, error: null, isBackendUnavailable: false };
}

function errorFromApiError(err: unknown): { error: string; isBackendUnavailable: boolean } {
  if (err instanceof ApiError) {
    return {
      error: err.isNetworkError
        ? 'Backend is unavailable. Showing placeholder content.'
        : err.detail || err.message,
      isBackendUnavailable: err.isNetworkError || err.isTimeout,
    };
  }
  return {
    error: err instanceof Error ? err.message : 'An unexpected error occurred.',
    isBackendUnavailable: false,
  };
}

// ── Generic reusable hook ─────────────────────────────────────────────────────

export function useBackendFetch<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: unknown[]
): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>(initialState<T>());
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    const controller = new AbortController();
    setState(initialState<T>());

    fetcherRef
      .current(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ data, loading: false, error: null, isBackendUnavailable: false });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          const { error, isBackendUnavailable } = errorFromApiError(err);
          setState({ data: null, loading: false, error, isBackendUnavailable });
        }
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}

// ── Products list ─────────────────────────────────────────────────────────────

export interface ProductQueryParams {
  q?: string;
  category?: CategorySlug | 'all';
  platforms?: ShoppingPlatform[];
  minPrice?: string;
  maxPrice?: string;
  minDiscount?: number;
  priceSection?: number;
  sort?: string;
  limit?: number;
  offset?: number;
}

export async function fetchProducts(
  params: ProductQueryParams,
  signal?: AbortSignal
): Promise<{ items: Product[]; total: number }> {
  const backendCategories = toBackendCategories(params.category ?? 'all');
  const backendPlatforms = toBackendPlatforms(params.platforms ?? []);

  const raw = await apiRequest<ProductListResponse>('/products', {
    params: {
      q: params.q || undefined,
      categories: backendCategories,
      platforms: backendPlatforms,
      min_price: params.minPrice ? Number(params.minPrice) : undefined,
      max_price: params.maxPrice ? Number(params.maxPrice) : undefined,
      min_discount: params.minDiscount && params.minDiscount > 0 ? params.minDiscount : undefined,
      price_section: params.priceSection,
      sort: params.sort || 'recommended',
      limit: params.limit ?? 40,
      offset: params.offset ?? 0,
    },
    signal,
  });
  return {
    items: raw.items.map(mapBackendProduct),
    total: raw.total,
  };
}

export function useProducts(
  params: ProductQueryParams,
  deps: unknown[]
): AsyncState<{ items: Product[]; total: number }> {
  return useBackendFetch(
    (signal) => fetchProducts(params, signal),
    deps
  );
}

// ── Featured deals ────────────────────────────────────────────────────────────

export async function fetchFeaturedDeals(signal?: AbortSignal): Promise<Product[]> {
  const raw = await apiRequest<FeaturedDealsResponse>('/products/featured', { signal });
  return raw.deals.map(mapBackendProduct);
}

export function useFeaturedDeals(): AsyncState<Product[]> {
  return useBackendFetch((signal) => fetchFeaturedDeals(signal), []);
}

// ── Single product ────────────────────────────────────────────────────────────

export async function fetchProductById(
  id: string,
  signal?: AbortSignal
): Promise<Product | null> {
  const numericId = parseInt(id, 10);
  if (Number.isNaN(numericId)) return null;
  try {
    const raw = await apiRequest<BackendProduct>(`/products/${numericId}`, { signal });
    return mapBackendProduct(raw);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export function useProductById(id: string): AsyncState<Product | null> {
  return useBackendFetch((signal) => fetchProductById(id, signal), [id]);
}

// ── Similar products (same backend category, different id) ────────────────────

export async function fetchSimilarProducts(
  product: Product,
  limit = 4,
  signal?: AbortSignal
): Promise<Product[]> {
  const backendCategories = toBackendCategories(product.category);
  const raw = await apiRequest<ProductListResponse>('/products', {
    params: {
      categories: backendCategories,
      limit: limit + 10,
      sort: 'recommended',
    },
    signal,
  });
  return raw.items
    .map(mapBackendProduct)
    .filter((p) => p.id !== product.id)
    .slice(0, limit);
}

// ── Price sections ────────────────────────────────────────────────────────────

export async function fetchPriceSections(signal?: AbortSignal): Promise<PriceSectionInfo[]> {
  return apiRequest<PriceSectionInfo[]>('/products/price-sections', { signal });
}

export async function fetchPriceSectionProducts(
  section: number,
  params: {
    categories?: string[];
    platforms?: string[];
    minDiscount?: number;
    sort?: string;
    limit?: number;
    offset?: number;
  } = {},
  signal?: AbortSignal
): Promise<{ items: Product[]; total: number; minPrice: number; maxPrice: number }> {
  const raw = await apiRequest<PriceSectionResponse>(`/products/price-section/${section}`, {
    params: {
      categories: params.categories,
      platforms: params.platforms,
      min_discount: params.minDiscount && params.minDiscount > 0 ? params.minDiscount : undefined,
      sort: params.sort || 'recommended',
      limit: params.limit ?? 50,
      offset: params.offset ?? 0,
    },
    signal,
  });
  return {
    items: raw.items.map(mapBackendProduct),
    total: raw.total,
    minPrice: raw.min_price,
    maxPrice: raw.max_price,
  };
}

export function usePriceSectionProducts(
  section: number,
  params: Parameters<typeof fetchPriceSectionProducts>[1],
  deps: unknown[]
): AsyncState<{ items: Product[]; total: number; minPrice: number; maxPrice: number }> {
  return useBackendFetch(
    (signal) => fetchPriceSectionProducts(section, params, signal),
    [section, ...deps]
  );
}

// ── Categories ────────────────────────────────────────────────────────────────

export async function fetchCategoryInfo(signal?: AbortSignal): Promise<CategoryInfo[]> {
  return apiRequest<CategoryInfo[]>('/products/categories', { signal });
}

// ── Picked for You ────────────────────────────────────────────────────────────

export interface PickedForYouParams {
  categories?: CategorySlug[];
  interests?: string[];
  limit?: number;
  offset?: number;
}

export async function fetchPickedForYou(
  params: PickedForYouParams = {},
  signal?: AbortSignal
): Promise<{ items: Product[]; total: number }> {
  const backendCategories = params.categories
    ?.flatMap((slug) => toBackendCategories(slug) ?? []);

  const raw = await apiRequest<PickedForYouResponse>('/products/picked-for-you', {
    params: {
      categories: backendCategories,
      interests: params.interests,
      limit: params.limit ?? 40,
      offset: params.offset ?? 0,
    },
    signal,
  });
  return {
    items: raw.items.map(mapBackendProduct),
    total: raw.total,
  };
}

export function usePickedForYou(
  params: PickedForYouParams = {},
  deps: unknown[]
): AsyncState<{ items: Product[]; total: number }> {
  return useBackendFetch(
    (signal) => fetchPickedForYou(params, signal),
    deps
  );
}

// ── Search ────────────────────────────────────────────────────────────────────

export interface SearchParams {
  q: string;
  category?: CategorySlug | 'all';
  platforms?: ShoppingPlatform[];
  minPrice?: string;
  maxPrice?: string;
  minDiscount?: number;
  sort?: string;
  limit?: number;
  offset?: number;
}

export async function searchProducts(
  params: SearchParams,
  signal?: AbortSignal
): Promise<{ items: Product[]; total: number }> {
  const backendCategories = toBackendCategories(params.category ?? 'all');
  const backendPlatforms = toBackendPlatforms(params.platforms ?? []);

  const raw = await apiRequest<ProductListResponse>('/search', {
    params: {
      q: params.q,
      categories: backendCategories,
      platforms: backendPlatforms,
      min_price: params.minPrice ? Number(params.minPrice) : undefined,
      max_price: params.maxPrice ? Number(params.maxPrice) : undefined,
      min_discount: params.minDiscount && params.minDiscount > 0 ? params.minDiscount : undefined,
      sort: params.sort || 'recommended',
      limit: params.limit ?? 40,
      offset: params.offset ?? 0,
    },
    signal,
  });
  return {
    items: raw.items.map(mapBackendProduct),
    total: raw.total,
  };
}

export function useSearch(
  params: SearchParams,
  enabled: boolean,
  deps: unknown[]
): AsyncState<{ items: Product[]; total: number }> {
  const [state, setState] = useState<AsyncState<{ items: Product[]; total: number }>>(
    () => ({ data: null, loading: false, error: null, isBackendUnavailable: false })
  );
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useEffect(() => {
    if (!enabled || !params.q.trim()) {
      setState({ data: { items: [], total: 0 }, loading: false, error: null, isBackendUnavailable: false });
      return;
    }
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));

    searchProducts(paramsRef.current, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ data, loading: false, error: null, isBackendUnavailable: false });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          const { error, isBackendUnavailable } = errorFromApiError(err);
          setState({ data: null, loading: false, error, isBackendUnavailable });
        }
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}

// ── Backend health / availability probe ───────────────────────────────────────

export async function checkBackendHealth(): Promise<boolean> {
  try {
    await apiRequest<unknown>('/', { timeoutMs: 4000 });
    return true;
  } catch {
    return false;
  }
}

// ── URL builder export (used in SearchBar live suggestions) ───────────────────
export { buildUrl };
