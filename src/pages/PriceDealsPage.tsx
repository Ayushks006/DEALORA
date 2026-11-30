import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, SlidersHorizontal, Tag } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { ProductCard } from '../components/products/ProductCard';
import { FilterDrawer } from '../components/filters/FilterDrawer';
import { ErrorBanner, ProductGridSkeleton } from '../components/common/ApiStateUi';
import { getPriceSectionById, PRICE_SECTIONS } from '../data/priceSections';
import { getProductsByPriceBand } from '../services/productService';
import { usePriceSectionProducts } from '../services/backendApi';
import { useProductFilters } from '../hooks/useProductFilters';
import { formatINR } from '../utils/formatters';
import { SortOption } from '../types/product';

export function PriceDealsPage() {
  const { priceId = '199' } = useParams<{ priceId: string }>();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const section = getPriceSectionById(priceId);
  const numericSection = Number(priceId) || 199;
  const backendState = usePriceSectionProducts(
    numericSection,
    { limit: 100 },
    [numericSection, retryKey]
  );

  const demoFallback = useMemo(() => getProductsByPriceBand(priceId), [priceId]);
  const baseProducts =
    backendState.data?.items ?? (backendState.isBackendUnavailable ? demoFallback : []);

  const {
    filters,
    setFilters,
    updateFilters,
    resetFilters,
    filteredProducts,
    activeFilterCount,
  } = useProductFilters(baseProducts);

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/home#price-train"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777777] hover:text-[#6846E8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Deals of the Day
        </Link>

        {/* Price Band Header */}
        <div className="mt-4 flex flex-col justify-between gap-6 rounded-2xl border border-[#EAEAEA] bg-white p-6 sm:flex-row sm:items-end sm:p-8">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF793D]/12 px-3 py-1 text-xs font-semibold text-[#FF793D]">
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {section
                  ? `Configured Band: ${formatINR(section.minPrice)} – ${formatINR(
                      section.maxPrice
                    )}`
                  : 'Price Band'}
              </span>
            </div>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-[#191919] sm:text-4xl">
              {section ? `${section.label} Deals` : `Deals around ₹${priceId}`}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#777777]">
              {section?.description ??
                'Curated deals grouped within this configured budget tier.'}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <p className="font-display text-2xl font-bold text-[#191919]">
              {filteredProducts.length}
            </p>
            <p className="text-xs text-[#777777]">Available products</p>
          </div>
        </div>

        {/* Switch Between Price Bands */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {PRICE_SECTIONS.map((band) => (
              <Link
                key={band.id}
                to={`/deals/${band.id}`}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  band.id === priceId
                    ? 'border-[#FF793D] bg-[#FF793D] text-white'
                    : 'border-[#EAEAEA] bg-white text-[#191919] hover:border-[#FF793D]/50'
                }`}
              >
                {band.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <select
              aria-label="Sort price band deals"
              value={filters.sort}
              onChange={(e) => updateFilters({ sort: e.target.value as SortOption })}
              className="rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-xs font-medium text-[#191919] focus:border-[#6846E8] focus:outline-none"
            >
              <option value="recommended">Sort: Recommended</option>
              <option value="lowest-price">Sort: Lowest Price</option>
              <option value="highest-discount">Sort: Highest Discount</option>
              <option value="highest-original-price">Sort: Highest Original Price</option>
            </select>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3.5 py-2 text-xs font-semibold text-[#191919] hover:border-[#6846E8]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Filters
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-[#FF793D] px-1.5 text-[10px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Product Grid or Empty State */}
        {backendState.isBackendUnavailable && (
          <div className="mt-4">
            <ErrorBanner
              error="Backend unavailable"
              isBackendUnavailable
              compact
              onRetry={() => setRetryKey((k) => k + 1)}
            />
          </div>
        )}
        {backendState.loading ? (
          <div className="mt-8">
            <ProductGridSkeleton count={4} />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-[#EAEAEA] bg-white px-6 py-16 text-center">
            <h2 className="font-display text-lg font-bold text-[#191919]">
              No products currently in this price band
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#777777]">
              Try resetting your active filters or explore one of the adjacent budget tiers
              above.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-xl border border-[#EAEAEA] bg-[#F7F7F5] px-4 py-2.5 text-xs font-semibold text-[#191919]"
                >
                  Reset Filters
                </button>
              )}
              <Link
                to="/home"
                className="rounded-xl bg-[#6846E8] px-5 py-2.5 text-xs font-semibold text-white"
              >
                Explore All Deals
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
        onApply={(next) => setFilters(next)}
        onReset={resetFilters}
      />
    </AppLayout>
  );
}
