import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Sparkles, Percent, ArrowRight, RotateCcw } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { SearchBarWithFilter } from '../components/search/SearchBarWithFilter';
import { FilterDrawer } from '../components/filters/FilterDrawer';
import { FeaturedDealsSection } from '../components/deals/FeaturedDealsSection';
import { TrendingCarousel } from '../components/products/TrendingCarousel';
import { CategoryGridSection } from '../components/categories/CategoryGridSection';
import { PriceTrainSection } from '../components/deals/PriceTrainSection';
import { ProductCard } from '../components/products/ProductCard';
import { ErrorBanner, ProductGridSkeleton, Spinner } from '../components/common/ApiStateUi';
import { usePickedForYou, useProducts } from '../services/backendApi';
import {
  AI_RECOMMENDATIONS,
  BIGGEST_DISCOUNTS,
  BROWSABLE_PRODUCTS,
  getBrowsableProducts,
  getTopFeaturedDeals,
  MAX_BROWSING_PRICE_INR,
  PRODUCTS,
  TRENDING_PRODUCTS,
} from '../services/productService';
import { formatINR } from '../utils/formatters';
import { useProductFilters } from '../hooks/useProductFilters';

export function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const pickedState = usePickedForYou({ limit: 40 }, [retryKey]);
  const biggestDiscountsState = useProducts(
    { sort: 'highest-discount', limit: 24 },
    [retryKey]
  );

  const isBackendUnavailable =
    pickedState.isBackendUnavailable || biggestDiscountsState.isBackendUnavailable;

  const liveBrowsable = getBrowsableProducts(pickedState.data?.items ?? []);
  const liveBiggest = getBrowsableProducts(biggestDiscountsState.data?.items ?? []);

  const filterSource =
    liveBrowsable.length > 0
      ? liveBrowsable
      : isBackendUnavailable
      ? PRODUCTS
      : [];

  const {
    filters,
    setFilters,
    updateFilters,
    resetFilters,
    filteredProducts,
    activeFilterCount,
  } = useProductFilters(filterSource);

  useEffect(() => {
    if (!location.hash) return;
    const targetId = location.hash.slice(1);
    const raf = window.requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [location.hash]);

  const showFilteredPreview = activeFilterCount > 0 || filters.sort !== 'recommended';
  // Preserve exact curated Top 4 Featured Deals order
  const featuredDeals = getTopFeaturedDeals(PRODUCTS, 4);
  const pickedProducts =
    liveBrowsable.length > 0
      ? liveBrowsable.slice(0, 8)
      : isBackendUnavailable
      ? AI_RECOMMENDATIONS
      : [];
  const trendingProducts =
    liveBrowsable.length > 0
      ? liveBrowsable
      : isBackendUnavailable
      ? TRENDING_PRODUCTS
      : [];
  const biggestDiscounts =
    liveBiggest.length > 0
      ? liveBiggest.slice(0, 8)
      : isBackendUnavailable
      ? BIGGEST_DISCOUNTS
      : [];

  const handleSearchSubmit = (query: string) => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (filters.category !== 'all') params.set('category', filters.category);
    if (filters.platforms.length > 0) params.set('platforms', filters.platforms.join(','));
    if (filters.minPrice) params.set('minPrice', filters.minPrice);
    if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
    if (filters.minDiscount > 0) params.set('minDiscount', String(filters.minDiscount));
    if (filters.sort !== 'recommended') params.set('sort', filters.sort);
    navigate(`/search?${params.toString()}`);
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        {isBackendUnavailable && (
          <div className="mb-4">
            <ErrorBanner
              error="Backend unavailable"
              isBackendUnavailable
              compact
              onRetry={() => setRetryKey((k) => k + 1)}
            />
          </div>
        )}

        {/* Section B: Search & Filters */}
        <section
          aria-label="Search and filter deals"
          className="rounded-2xl border border-[#EAEAEA] bg-[#FFEDE7]/55 p-5 sm:p-7"
        >
          <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6846E8]">
                DEALORA · Curated Discount Discovery
              </p>
              <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#191919] sm:text-3xl">
                Discover Curated Discounts
              </h1>
              <p className="mt-1 text-sm text-[#5F5E5E]">
                Aggregated from Flipkart, Myntra, and Alibaba — browsing deals up to{' '}
                {formatINR(MAX_BROWSING_PRICE_INR)}. Search any brand for the full catalog.
              </p>
            </div>
            <span className="inline-flex w-fit items-center rounded-full border border-[#EAEAEA] bg-white px-3 py-1 text-xs font-semibold text-[#191919]">
              {pickedState.loading ? (
                <Spinner className="h-3.5 w-3.5" />
              ) : liveBrowsable.length > 0 ? (
                `${liveBrowsable.length} live deals under ${formatINR(MAX_BROWSING_PRICE_INR)}`
              ) : (
                `${BROWSABLE_PRODUCTS.length} demo deals under ${formatINR(MAX_BROWSING_PRICE_INR)}`
              )}
            </span>
          </div>

          <SearchBarWithFilter
            value={filters.query}
            onChange={(q) => updateFilters({ query: q })}
            onSubmit={handleSearchSubmit}
            onOpenFilters={() => setFilterDrawerOpen(true)}
            activeFilterCount={activeFilterCount}
          />
        </section>

        {/* Live Filtered Preview when filters or custom sort are active on Homepage */}
        {showFilteredPreview && (
          <section
            aria-label="Filtered deals"
            className="my-6 rounded-2xl border border-[#6846E8]/25 bg-white p-6"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#191919]">
                  Filtered Deals ({filteredProducts.length})
                </h2>
                <p className="text-xs text-[#777777]">
                  Showing matching deals across your selected filters.
                </p>
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-[#F7F7F5] px-3 py-1.5 text-xs font-semibold text-[#191919] hover:border-[#6846E8]/40"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Filters
              </button>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#EAEAEA] bg-[#F7F7F5] py-12 text-center">
                <p className="font-display text-base font-semibold text-[#191919]">
                  No deals match those exact filters
                </p>
                <p className="mt-1 text-sm text-[#777777]">
                  Try widening your price range or clearing a platform filter.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} showAiScore />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Section C: Top 4 Featured Deals */}
        <FeaturedDealsSection deals={featuredDeals} />

        {/* Section D: Deals of the Day — Price Train */}
        <PriceTrainSection />

        {/* Section E: Trending Products */}
        <TrendingCarousel products={trendingProducts} />

        {/* Section F: Explore Categories */}
        <CategoryGridSection />

        {/* Section G: Picked for You */}
        <section aria-labelledby="picked-for-you-heading" className="py-10 lg:py-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6846E8]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{liveBrowsable.length > 0 ? 'Composite Deal Ranking' : 'Composite Deal Ranking (Demo)'}</span>
              </div>
              <h2
                id="picked-for-you-heading"
                className="mt-1 font-display text-2xl font-bold tracking-tight text-[#191919] sm:text-3xl"
              >
                Picked for You
              </h2>
              <p className="mt-1 text-sm text-[#777777]">
                Discover deals worth your attention.
              </p>
            </div>

            <Link
              to="/search?sort=recommended"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6846E8] hover:text-[#5735D9]"
            >
              Explore All Ranked Deals
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {pickedState.loading ? (
            <ProductGridSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {pickedProducts.map((product) => (
                <ProductCard key={product.id} product={product} showAiScore />
              ))}
            </div>
          )}
        </section>

        {/* Section H: Biggest Discounts */}
        <section aria-labelledby="biggest-discounts-heading" className="py-10 lg:py-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#FF793D]">
                <Percent className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Deepest Markdowns</span>
              </div>
              <h2
                id="biggest-discounts-heading"
                className="mt-1 font-display text-2xl font-bold tracking-tight text-[#191919] sm:text-3xl"
              >
                Biggest Discounts
              </h2>
            </div>

            <Link
              to="/search?sort=highest-discount"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#FF793D] hover:text-[#EA652A]"
            >
              View All High Discounts
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {biggestDiscountsState.loading ? (
            <ProductGridSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {biggestDiscounts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      </div>

      <FilterDrawer
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        filters={filters}
        onApply={(next) => setFilters(next)}
        onReset={resetFilters}
      />
    </AppLayout>
  );
}
