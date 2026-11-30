import { useEffect, useRef, useState } from 'react';
import { X, RotateCcw } from 'lucide-react';
import { CATEGORIES } from '../../data/categories';
import {
  AvailabilityStatus,
  CategorySlug,
  ProductFilterState,
  ShoppingPlatform,
  SortOption,
} from '../../types/product';

interface FilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  filters: ProductFilterState;
  onApply: (next: ProductFilterState) => void;
  onReset: () => void;
}

const PRICE_PRESETS = [
  { id: 'under-250', label: 'Under ₹250', min: '', max: '250' },
  { id: '250-999', label: '₹250 – ₹999', min: '250', max: '999' },
  { id: '1000-4999', label: '₹1,000 – ₹4,999', min: '1000', max: '4999' },
  { id: '5000-plus', label: '₹5,000+', min: '5000', max: '' },
];

const PLATFORMS: ShoppingPlatform[] = ['Flipkart', 'Myntra', 'Alibaba'];

const DISCOUNT_THRESHOLDS = [
  { value: 0, label: 'Any discount' },
  { value: 25, label: '25% or more' },
  { value: 40, label: '40% or more' },
  { value: 50, label: '50% or more' },
  { value: 60, label: '60% or more' },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'recommended', label: 'Recommended (AI Score)' },
  { value: 'lowest-price', label: 'Lowest price first' },
  { value: 'highest-price', label: 'Highest price first' },
  { value: 'highest-discount', label: 'Highest discount first' },
  { value: 'highest-original-price', label: 'Highest original price' },
  { value: 'newest-deals', label: 'Newest deals' },
];

export function FilterDrawer({
  isOpen,
  onClose,
  filters,
  onApply,
  onReset,
}: FilterDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<ProductFilterState>(filters);

  useEffect(() => {
    setDraft(filters);
  }, [filters, isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const togglePlatform = (platform: ShoppingPlatform) => {
    setDraft((prev) => {
      const exists = prev.platforms.includes(platform);
      return {
        ...prev,
        platforms: exists
          ? prev.platforms.filter((p) => p !== platform)
          : [...prev.platforms, platform],
      };
    });
  };

  const applyPreset = (presetId: string, min: string, max: string) => {
    setDraft((prev) => ({
      ...prev,
      priceRangePreset: prev.priceRangePreset === presetId ? '' : presetId,
      minPrice: prev.priceRangePreset === presetId ? '' : min,
      maxPrice: prev.priceRangePreset === presetId ? '' : max,
    }));
  };

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  const handleReset = () => {
    onReset();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Filter and sort deals"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="filter-dialog"
    >
      <div className="ml-auto flex h-[100dvh] w-full flex-col bg-white shadow-2xl sm:w-[440px]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EAEAEA] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#191919]">
              Filters & Sorting
            </h2>
            <p className="text-xs text-[#777777]">
              Refine deals across Flipkart, Myntra & Alibaba
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filter drawer"
            autoFocus
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#EAEAEA] text-[#191919] hover:bg-[#F7F7F5]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* 1. Sort */}
          <div>
            <label
              htmlFor="filter-sort"
              className="block font-display text-xs font-semibold uppercase tracking-wider text-[#191919]"
            >
              Sort By
            </label>
            <select
              id="filter-sort"
              value={draft.sort}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, sort: e.target.value as SortOption }))
              }
              className="mt-2 w-full rounded-lg border border-[#EAEAEA] bg-[#F7F7F5] px-3 py-2.5 text-sm text-[#191919] focus:border-[#6846E8] focus:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Category */}
          <div>
            <label
              htmlFor="filter-category"
              className="block font-display text-xs font-semibold uppercase tracking-wider text-[#191919]"
            >
              Category
            </label>
            <select
              id="filter-category"
              value={draft.category}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  category: e.target.value as CategorySlug | 'all',
                  subcategory: '',
                }))
              }
              className="mt-2 w-full rounded-lg border border-[#EAEAEA] bg-[#F7F7F5] px-3 py-2.5 text-sm text-[#191919] focus:border-[#6846E8] focus:outline-none"
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Shopping Platforms */}
          <div>
            <span className="block font-display text-xs font-semibold uppercase tracking-wider text-[#191919]">
              Shopping Platform
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {PLATFORMS.map((platform) => {
                const active = draft.platforms.includes(platform);
                return (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => togglePlatform(platform)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#6846E8] bg-[#6846E8] text-white'
                        : 'border-[#EAEAEA] bg-white text-[#191919] hover:border-[#6846E8]/40'
                    }`}
                  >
                    {platform}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Price Range & Presets */}
          <div>
            <span className="block font-display text-xs font-semibold uppercase tracking-wider text-[#191919]">
              Price Range (₹)
            </span>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {PRICE_PRESETS.map((preset) => {
                const active = draft.priceRangePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id, preset.min, preset.max)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#6846E8] bg-[#6846E8]/10 text-[#6846E8]'
                        : 'border-[#EAEAEA] bg-[#F7F7F5] text-[#191919] hover:border-[#191919]/25'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="min-price" className="text-[11px] text-[#777777]">
                  Min Price (₹)
                </label>
                <input
                  id="min-price"
                  type="number"
                  min={0}
                  placeholder="0"
                  value={draft.minPrice}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      minPrice: e.target.value,
                      priceRangePreset: '',
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-sm text-[#191919] focus:border-[#6846E8] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="max-price" className="text-[11px] text-[#777777]">
                  Max Price (₹)
                </label>
                <input
                  id="max-price"
                  type="number"
                  min={0}
                  placeholder="Any"
                  value={draft.maxPrice}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      maxPrice: e.target.value,
                      priceRangePreset: '',
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-sm text-[#191919] focus:border-[#6846E8] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 5. Discount Percentage */}
          <div>
            <span className="block font-display text-xs font-semibold uppercase tracking-wider text-[#191919]">
              Minimum Discount
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {DISCOUNT_THRESHOLDS.map((item) => {
                const active = draft.minDiscount === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, minDiscount: item.value }))
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#FF793D] bg-[#FF793D] text-white'
                        : 'border-[#EAEAEA] bg-white text-[#191919] hover:border-[#FF793D]/50'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Availability */}
          <div>
            <label
              htmlFor="filter-availability"
              className="block font-display text-xs font-semibold uppercase tracking-wider text-[#191919]"
            >
              Availability
            </label>
            <select
              id="filter-availability"
              value={draft.availability}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  availability: e.target.value as AvailabilityStatus | 'all',
                }))
              }
              className="mt-2 w-full rounded-lg border border-[#EAEAEA] bg-[#F7F7F5] px-3 py-2.5 text-sm text-[#191919] focus:border-[#6846E8] focus:outline-none"
            >
              <option value="all">All Availability</option>
              <option value="In Stock">In Stock</option>
              <option value="Limited Stock">Limited Stock</option>
            </select>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-3 border-t border-[#EAEAEA] bg-[#F7F7F5] px-5 py-4">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#EAEAEA] bg-white px-4 py-3 text-xs font-semibold text-[#191919] transition-colors hover:bg-[#EAEAEA]/50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Filters
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 rounded-xl bg-[#6846E8] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#5735D9]"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </dialog>
  );
}
