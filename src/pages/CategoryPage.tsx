import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { ProductCard } from '../components/products/ProductCard';
import { FilterDrawer } from '../components/filters/FilterDrawer';
import { SmartImage } from '../components/common/SmartImage';
import { ErrorBanner, ProductGridSkeleton } from '../components/common/ApiStateUi';
import { CATEGORIES, getCategoryBySlug } from '../data/categories';
import { PRODUCTS } from '../services/productService';
import { useProducts } from '../services/backendApi';
import { useProductFilters } from '../hooks/useProductFilters';
import { SortOption } from '../types/product';

export function CategoryPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const category = slug ? getCategoryBySlug(slug) : undefined;
  const initialSub = searchParams.get('sub') ?? '';

  const backendState = useProducts(
    {
      category: category?.slug ?? 'all',
      sort: 'recommended',
      limit: 100,
    },
    [slug, retryKey]
  );

  const baseProducts =
    backendState.data?.items ?? (backendState.isBackendUnavailable ? PRODUCTS : []);

  const {
    filters,
    setFilters,
    updateFilters,
    resetFilters,
    filteredProducts,
    activeFilterCount,
  } = useProductFilters(baseProducts, {
    category: category ? category.slug : 'all',
    subcategory: initialSub,
  });

  useEffect(() => {
    updateFilters({
      category: category ? category.slug : 'all',
      subcategory: searchParams.get('sub') ?? '',
    });
  }, [slug, category, searchParams, updateFilters]);

  // All Categories Overview (/categories)
  if (!slug) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6846E8]">
              Directory
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#191919]">
              All Categories
            </h1>
            <p className="mt-2 text-sm text-[#777777]">
              Select a category or subcategory to explore curated discounts from Flipkart,
              Myntra, and Alibaba.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((cat) => (
              <div
                key={cat.slug}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white transition-shadow hover:shadow-md"
              >
                <Link to={`/category/${cat.slug}`} className="block overflow-hidden">
                  <SmartImage
                    src={cat.image}
                    alt={cat.name}
                    aspectClassName="aspect-[16/9]"
                    className="transition-transform duration-500 hover:scale-105"
                  />
                </Link>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <Link to={`/category/${cat.slug}`}>
                      <h2 className="font-display text-lg font-bold text-[#191919] hover:text-[#6846E8]">
                        {cat.name}
                      </h2>
                    </Link>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#777777]">
                      {cat.description}
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F1F1EE] pt-3">
                    {cat.subcategories.map((sub) => (
                      <Link
                        key={sub}
                        to={`/category/${cat.slug}?sub=${encodeURIComponent(sub)}`}
                        className="rounded-md bg-[#F7F7F5] px-2.5 py-1 text-[11px] font-medium text-[#191919] transition-colors hover:bg-[#6846E8] hover:text-white"
                      >
                        {sub}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!category) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-3xl px-4 py-24 text-center">
          <h1 className="font-display text-2xl font-bold text-[#191919]">
            Category not found
          </h1>
          <Link
            to="/categories"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#6846E8] px-5 py-3 text-sm font-semibold text-white"
          >
            Browse All Categories
          </Link>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/categories"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777777] hover:text-[#6846E8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All Categories
        </Link>

        {/* Category Banner */}
        <div className="mt-4 flex flex-col justify-between gap-6 rounded-2xl border border-[#EAEAEA] bg-white p-6 sm:flex-row sm:items-end sm:p-8">
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#191919]">
              {category.name}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#777777]">
              {category.description}
            </p>
          </div>
          <p className="shrink-0 text-sm font-semibold text-[#191919]">
            {filteredProducts.length} {filteredProducts.length === 1 ? 'deal' : 'deals'}
          </p>
        </div>

        {/* Subcategory Pills + Sort + Filter */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => updateFilters({ subcategory: '' })}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                !filters.subcategory
                  ? 'border-[#6846E8] bg-[#6846E8] text-white'
                  : 'border-[#EAEAEA] bg-white text-[#191919] hover:border-[#6846E8]/40'
              }`}
            >
              All {category.name}
            </button>
            {category.subcategories.map((sub) => {
              const active = filters.subcategory.toLowerCase() === sub.toLowerCase();
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => updateFilters({ subcategory: active ? '' : sub })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#6846E8] bg-[#6846E8] text-white'
                      : 'border-[#EAEAEA] bg-white text-[#191919] hover:border-[#6846E8]/40'
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <select
              aria-label="Sort category deals"
              value={filters.sort}
              onChange={(e) => updateFilters({ sort: e.target.value as SortOption })}
              className="rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-xs font-medium text-[#191919] focus:border-[#6846E8] focus:outline-none"
            >
              <option value="recommended">Recommended</option>
              <option value="lowest-price">Lowest price</option>
              <option value="highest-discount">Highest discount</option>
              <option value="highest-original-price">Highest original price</option>
              <option value="newest-deals">Newest deals</option>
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

        {/* Grid */}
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
        {backendState.error && !backendState.isBackendUnavailable && (
          <div className="mt-4">
            <ErrorBanner
              error={backendState.error}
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
              No matching deals in this selection
            </h2>
            <p className="mt-2 text-sm text-[#777777]">
              Clear your subcategory or filter constraints to see all {category.name} deals.
            </p>
            <button
              type="button"
              onClick={() => {
                resetFilters();
                updateFilters({ category: category.slug, subcategory: '' });
              }}
              className="mt-5 rounded-xl bg-[#6846E8] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Show All {category.name}
            </button>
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
