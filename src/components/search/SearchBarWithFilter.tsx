import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { getSearchSuggestions } from '../../services/productService';

interface SearchBarWithFilterProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: (query: string) => void;
  onOpenFilters: () => void;
  activeFilterCount?: number;
  placeholder?: string;
}

export function SearchBarWithFilter({
  value,
  onChange,
  onSubmit,
  onOpenFilters,
  activeFilterCount = 0,
  placeholder = 'Search products, brands, categories, or platforms (Flipkart, Myntra, Alibaba)…',
}: SearchBarWithFilterProps) {
  const navigate = useNavigate();
  const [focused, setFocused] = useState(false);
  const blurTimeoutRef = useRef<number | null>(null);

  const suggestions = useMemo(() => getSearchSuggestions(value, 6), [value]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFocused(false);
    if (onSubmit) {
      onSubmit(value);
    } else {
      const trimmed = value.trim();
      navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
    }
  };

  const handleSuggestionClick = (term: string) => {
    onChange(term);
    setFocused(false);
    if (onSubmit) {
      onSubmit(term);
    } else {
      navigate(`/search?q=${encodeURIComponent(term)}`);
    }
  };

  return (
    <div className="relative w-full">
      <form
        onSubmit={handleSubmit}
        role="search"
        aria-label="Search discounted products"
        className="flex h-13 w-full items-center rounded-xl border border-[#EAEAEA] bg-white px-3.5 shadow-2xs transition-colors focus-within:border-[#6846E8] focus-within:ring-2 focus-within:ring-[#6846E8]/15 sm:h-14 sm:px-4"
      >
        <Search className="h-5 w-5 shrink-0 text-[#777777]" aria-hidden="true" />

        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => {
            if (blurTimeoutRef.current) window.clearTimeout(blurTimeoutRef.current);
            setFocused(true);
          }}
          onBlur={() => {
            blurTimeoutRef.current = window.setTimeout(() => setFocused(false), 150);
          }}
          placeholder={placeholder}
          aria-label="Search products"
          className="h-full w-full bg-transparent px-3 text-sm text-[#191919] placeholder:text-[#777777] focus:outline-none sm:text-[15px]"
        />

        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear search"
            className="mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#777777] transition-colors hover:bg-[#F7F7F5] hover:text-[#191919]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="submit"
          className="hidden shrink-0 rounded-lg bg-[#6846E8] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5735D9] sm:inline-flex"
        >
          Search
        </button>

        <div className="mx-2.5 h-6 w-px bg-[#EAEAEA]" aria-hidden="true" />

        {/* Filter Icon: Three Horizontal Lines */}
        <button
          type="button"
          onClick={onOpenFilters}
          aria-label={`Open filters${activeFilterCount > 0 ? ` (${activeFilterCount} active)` : ''}`}
          className="relative flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-xs font-semibold text-[#191919] transition-colors hover:bg-[#F7F7F5] hover:text-[#6846E8]"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            className="h-4.5 w-4.5"
            aria-hidden="true"
          >
            <path
              d="M3 5H17M5.5 10H14.5M8 15H12"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
          <span className="hidden sm:inline">Filters</span>
          {activeFilterCount > 0 && (
            <span className="flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#FF793D] px-1 text-[10px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
        </button>
      </form>

      {/* Search Suggestions Dropdown */}
      {focused && suggestions.length > 0 && (
        <div
          role="listbox"
          aria-label="Search suggestions"
          className="absolute right-0 left-0 z-30 mt-2 overflow-hidden rounded-xl border border-[#EAEAEA] bg-white py-1.5 shadow-lg"
        >
          <p className="px-4 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
            {value.trim() ? 'Matching Suggestions' : 'Popular Searches'}
          </p>
          {suggestions.map((term) => (
            <button
              key={term}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSuggestionClick(term);
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-[#191919] transition-colors hover:bg-[#F7F7F5] hover:text-[#6846E8]"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[#777777]" aria-hidden="true" />
              <span className="truncate">{term}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
