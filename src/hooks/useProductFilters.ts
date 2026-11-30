import { useCallback, useMemo, useState } from 'react';
import { DEFAULT_FILTERS, filterAndSortProducts } from '../services/productService';
import { Product, ProductFilterState } from '../types/product';

export function useProductFilters(
  source: Product[],
  initialOverrides?: Partial<ProductFilterState>
) {
  const [filters, setFilters] = useState<ProductFilterState>({
    ...DEFAULT_FILTERS,
    ...initialOverrides,
  });

  const filteredProducts = useMemo(
    () => filterAndSortProducts(source, filters),
    [source, filters]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.category !== 'all' && !initialOverrides?.category) count++;
    if (filters.subcategory) count++;
    if (filters.minPrice || filters.maxPrice) count++;
    if (filters.platforms.length > 0) count++;
    if (filters.minDiscount > 0) count++;
    if (filters.availability !== 'all') count++;
    return count;
  }, [filters, initialOverrides?.category]);

  const updateFilters = useCallback((patch: Partial<ProductFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({
      ...DEFAULT_FILTERS,
      ...initialOverrides,
      query: initialOverrides?.query ?? '',
    });
  }, [initialOverrides]);

  return {
    filters,
    setFilters,
    updateFilters,
    resetFilters,
    filteredProducts,
    activeFilterCount,
  };
}
