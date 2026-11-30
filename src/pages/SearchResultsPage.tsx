import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RotateCcw, X } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { SearchBarWithFilter } from '../components/search/SearchBarWithFilter';
import { FilterDrawer } from '../components/filters/FilterDrawer';
import { ProductCard } from '../components/products/ProductCard';
import { ErrorBanner, ProductGridSkeleton } from '../components/common/ApiStateUi';
import {
  DEFAULT_FILTERS,
  filterAndSortProducts,
  MAX_BROWSING_PRICE_INR,
  PRODUCTS,
} from '../services/productService';
import { fetchProducts, searchProducts } from '../services/backendApi';
import {
  hasExplicitSearchIntent,
  isWithinBrowsingPriceLimit,
} from '../utils/productVisibility';
import {
  AvailabilityStatus,
  CategorySlug,
  Product,
  ProductFilterState,
  ShoppingPlatform,
  SortOption,
} from '../types/product';
import { getCategoryBySlug } from '../data/categories';

function parseParamsToFilters(params: URLSearchParams): Partial<ProductFilterState> {
  return {
    query: params.get('q') ?? '',
    category: (params.get('category') as CategorySlug | 'all') ?? 'all',
    platforms: (params.get('platforms')?.split(',').filter(Boolean) ??
      []) as ShoppingPlatform[],
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
    minDiscount: Number(params.get('minDiscount') ?? 0) || 0,
    availability: (params.get('availability') as AvailabilityStatus | 'all') ?? 'all',
    sort: (params.get('sort') as SortOption) ?? 'recommended',
  };
}

export function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filters, setFilters] = useState<ProductFilterState>(() => ({
    ...DEFAULT_FILTERS,
    ...parseParamsToFilters(searchParams),
  }));
  const [liveResults, setLiveResults] = useState<Product[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isBackendUnavailable, setIsBackendUnavailable] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  const updateFilters = useCallback((patch: Partial<ProductFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.category !== 'all') count += 1;
    if (filters.minPrice || filters.maxPrice) count += 1;
    if (filters.platforms.length > 0) count += 1;
    if (filters.minDiscount > 0) count += 1;
    if (filters.availability !== 'all') count += 1;
    return count;
  }, [filters]);

  useEffect(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    const q = filters.query.trim();
    const explicitSearch = hasExplicitSearchIntent(q);
    const parsedMax = filters.maxPrice ? Number(filters.maxPrice) : null;
    const effectiveMaxPrice =
      !explicitSearch && (parsedMax === null || Number.isNaN(parsedMax) || parsedMax > MAX_BROWSING_PRICE_INR)
        ? String(MAX_BROWSING_PRICE_INR)
        : filters.maxPrice;

    setLoading(true);
    setError(null);
    setIsBackendUnavailable(false);

    const request = q
      ? searchProducts(
          {
            q,
            category: filters.category,
            platforms: filters.platforms,
            minPrice: filters.minPrice,
            maxPrice: effectiveMaxPrice,
            minDiscount: filters.minDiscount,
            sort: filters.sort,
            limit: 60,
          },
          controller.signal
        )
      : fetchProducts(
          {
            category: filters.category,
            platforms: filters.platforms,
            minPrice: filters.minPrice,
            maxPrice: effectiveMaxPrice,
            minDiscount: filters.minDiscount,
            sort: filters.sort,
            limit: 60,
          },
          controller.signal
        );

    request
      .then((res) => {
        if (controller.signal.aborted) return;
        // Enforce ₹999 browsing cap for non-explicit queries
        const items = explicitSearch
          ? res.items
          : res.items.filter((p) => isWithinBrowsingPriceLimit(p));
        setLiveResults(items);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : 'Search failed';
        const unavailable = Boolean(
          (err as { isNetworkError?: boolean; isTimeout?: boolean })?.isNetworkError ||
            (err as { isNetworkError?: boolean; isTimeout?: boolean })?.isTimeout
        );
        setError(msg);
        setIsBackendUnavailable(unavailable);
        setLiveResults(null);
        setLoading(false);
      });

    return () => controller.abort();
  }, [filters, retryKey]);

  const filteredProducts = useMemo(() => {
    if (liveResults !== null) {
      if (filters.availability === 'all') return liveResults;
      return liveResults.filter((p) => p.availability === filters.availability);
    }
    if (isBackendUnavailable) {
      return filterAndSortProducts(PRODUCTS, filters);
    }
    return [];
  }, [liveResults, isBackendUnavailable, filters]);

  const syncFiltersToParams = useCallback(
    (next: ProductFilterState) => {
      const params = new URLSearchParams();
      if (next.query.trim()) params.set('q', next.query.trim());
      if (next.category !== 'all') params.set('category', next.category);
      if (next.platforms.length > 0) params.set('platforms', next.platforms.join(','));
      if (next.minPrice) params.set('minPrice', next.minPrice);
      if (next.maxPrice) params.set('maxPrice', next.maxPrice);
      if (next.minDiscount > 0) params.set('minDiscount', String(next.minDiscount));
      if (next.availability !== 'all') params.set('availability', next.availability);
      if (next.sort !== 'recommended') params.set('sort', next.sort);
      setSearchParams(params);
    },
    [setSearchParams]
  );

  useEffect(() => {
    setFilters((prev) => ({
      ...DEFAULT_FILTERS,
      ...prev,
      ...parseParamsToFilters(searchParams),
    }));
  }, [searchParams, setFilters]);

  const applyAndSync = (patch: Partial<ProductFilterState>) => {
    const next = { ...filters, ...patch };
    updateFilters(patch);
    syncFiltersToParams(next);
  };

  const handleResetAll = () => {
    resetFilters();
    setSearchParams(new URLSearchParams());
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <SearchBarWithFilter
          value={filters.query}
          onChange={(q) => updateFilters({ query: q })}
          onSubmit={(q) => applyAndSync({ query: q })}
          onOpenFilters={() => setDrawerOpen(true)}
          activeFilterCount={activeFilterCount}
        />

        {/* Header & Sorting */}
        <div className="mt-6 flex flex-col justify-between gap-4 border-b border-[#EAEAEA] pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#191919]">
              {filters.query.trim()
                ? `Results for “${filters.query.trim()}”`
                : 'All Discounted Products'}
            </h1>
            <p className="mt-1 text-sm text-[#777777]">
              {filteredProducts.length}{' '}
              {filteredProducts.length === 1 ? 'deal' : 'deals'} found
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {filters.query.trim() && (
              <button
                type="button"
                onClick={() => applyAndSync({ query: '' })}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-xs font-medium text-[#191919] hover:border-[#6846E8]/40"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear search
              </button>
            )}

            <select
              aria-label="Sort search results"
              value={filters.sort}
              onChange={(e) => applyAndSync({ sort: e.target.value as SortOption })}
              className="rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-xs font-medium text-[#191919] focus:border-[#6846E8] focus:outline-none"
            >
              <option value="recommended">Recommended</option>
              <option value="lowest-price">Lowest price first</option>
              <option value="highest-price">Highest price first</option>
              <option value="highest-discount">Highest discount first</option>
              <option value="highest-original-price">Highest original price</option>
              <option value="newest-deals">Newest deals</option>
            </select>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeFilterCount > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {filters.category !== 'all' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6846E8]/10 px-3 py-1 text-xs font-semibold text-[#6846E8]">
                Category: {getCategoryBySlug(filters.category)?.name ?? filters.category}
                <button
                  type="button"
                  onClick={() => applyAndSync({ category: 'all' })}
                  aria-label="Remove category filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {filters.platforms.map((platform) => (
              <span
                key={platform}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#6846E8]/10 px-3 py-1 text-xs font-semibold text-[#6846E8]"
              >
                {platform}
                <button
                  type="button"
                  onClick={() =>
                    applyAndSync({
                      platforms: filters.platforms.filter((p) => p !== platform),
                    })
                  }
                  aria-label={`Remove ${platform} filter`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {filters.minDiscount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF793D]/12 px-3 py-1 text-xs font-semibold text-[#FF793D]">
                {filters.minDiscount}%+ off
                <button
                  type="button"
                  onClick={() => applyAndSync({ minDiscount: 0 })}
                  aria-label="Remove discount filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {(filters.minPrice || filters.maxPrice) && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAEAEA] px-3 py-1 text-xs font-semibold text-[#191919]">
                ₹{filters.minPrice || '0'} – ₹{filters.maxPrice || 'Any'}
                <button
                  type="button"
                  onClick={() =>
                    applyAndSync({ minPrice: '', maxPrice: '', priceRangePreset: '' })
                  }
                  aria-label="Remove price filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {filters.availability !== 'all' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#188B55]/12 px-3 py-1 text-xs font-semibold text-[#188B55]">
                {filters.availability}
                <button
                  type="button"
                  onClick={() => applyAndSync({ availability: 'all' })}
                  aria-label="Remove availability filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#777777] hover:text-[#191919]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset all
            </button>
          </div>
        )}

        {/* Results Grid */}
        {isBackendUnavailable && (
          <div className="mt-4">
            <ErrorBanner
              error="Backend unavailable"
              isBackendUnavailable
              compact
              onRetry={() => setRetryKey((k) => k + 1)}
            />
          </div>
        )}
        {error && !isBackendUnavailable && (
          <div className="mt-4">
            <ErrorBanner error={error} onRetry={() => setRetryKey((k) => k + 1)} />
          </div>
        )}

        {loading ? (
          <div className="mt-8">
            <ProductGridSkeleton count={4} />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-[#EAEAEA] bg-white px-6 py-16 text-center">
            <h2 className="font-display text-lg font-bold text-[#191919]">
              No matching deals found
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#777777]">
              Try searching a broader product keyword or clearing active filters.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={handleResetAll}
                className="rounded-xl border border-[#EAEAEA] bg-[#F7F7F5] px-4 py-2.5 text-xs font-semibold text-[#191919]"
              >
                Reset Filters
              </button>
              <Link
                to="/home"
                className="rounded-xl bg-[#6846E8] px-5 py-2.5 text-xs font-semibold text-white"
              >
                Back to Homepage
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} showAiScore />
            ))}
          </div>
        )}
      </div>

      <FilterDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        filters={filters}
        onApply={(next) => {
          setFilters(next);
          syncFiltersToParams(next);
        }}
        onReset={handleResetAll}
      />
    </AppLayout>
  );
}
