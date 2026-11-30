import { AlertTriangle, RefreshCw, ServerCrash, WifiOff } from 'lucide-react';

// ── Spinner ───────────────────────────────────────────────────────────────────

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <div
      className={`h-7 w-7 animate-spin rounded-full border-2 border-[#6846E8] border-t-transparent ${className}`}
      role="status"
      aria-label="Loading"
    />
  );
}

// ── Full-section loading skeleton ─────────────────────────────────────────────

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse rounded-2xl border border-[#EAEAEA] bg-white">
          <div className="aspect-[4/3] rounded-t-2xl bg-[#F2F2EF]" />
          <div className="p-5 space-y-3">
            <div className="h-3 w-16 rounded bg-[#EAEAEA]" />
            <div className="h-4 w-full rounded bg-[#EAEAEA]" />
            <div className="h-4 w-3/4 rounded bg-[#EAEAEA]" />
            <div className="h-5 w-24 rounded bg-[#EAEAEA] mt-4" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FeaturedSkeleton() {
  return <ProductGridSkeleton count={4} />;
}

// ── Error messages ────────────────────────────────────────────────────────────

interface ErrorBannerProps {
  error: string;
  isBackendUnavailable?: boolean;
  onRetry?: () => void;
  compact?: boolean;
}

export function ErrorBanner({
  error,
  isBackendUnavailable,
  onRetry,
  compact = false,
}: ErrorBannerProps) {
  if (compact) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
        <span>{isBackendUnavailable ? 'Backend unavailable — start FastAPI to load live deals.' : error}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="ml-auto shrink-0 rounded-md bg-amber-100 px-2 py-1 font-semibold hover:bg-amber-200"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#EAEAEA] bg-white px-6 py-16 text-center">
      {isBackendUnavailable ? (
        <WifiOff className="h-8 w-8 text-[#777777]" aria-hidden="true" />
      ) : (
        <ServerCrash className="h-8 w-8 text-[#777777]" aria-hidden="true" />
      )}
      <h3 className="mt-4 font-display text-lg font-bold text-[#191919]">
        {isBackendUnavailable ? 'Backend unavailable' : 'Something went wrong'}
      </h3>
      <p className="mt-2 max-w-sm text-sm text-[#777777]">
        {isBackendUnavailable
          ? 'Start the FastAPI server to load real deals: cd discount_platform && python -m app.main'
          : error}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#6846E8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5735D9]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try Again
        </button>
      )}
    </div>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────

export function EmptyState({
  title = 'No deals found',
  description = 'Try adjusting your search or filters.',
  onReset,
  resetLabel = 'Reset Filters',
}: {
  title?: string;
  description?: string;
  onReset?: () => void;
  resetLabel?: string;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#EAEAEA] bg-white px-6 py-16 text-center">
      <h3 className="font-display text-lg font-bold text-[#191919]">{title}</h3>
      <p className="mt-2 text-sm text-[#777777]">{description}</p>
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="mt-5 rounded-xl bg-[#6846E8] px-5 py-2.5 text-xs font-semibold text-white"
        >
          {resetLabel}
        </button>
      )}
    </div>
  );
}

// ── Pagination ────────────────────────────────────────────────────────────────

interface PaginationProps {
  total: number;
  limit: number;
  offset: number;
  onOffsetChange: (newOffset: number) => void;
}

export function Pagination({ total, limit, offset, onOffsetChange }: PaginationProps) {
  if (total <= limit) return null;
  const page = Math.floor(offset / limit);
  const totalPages = Math.ceil(total / limit);

  return (
    <div className="flex items-center justify-center gap-2 pt-4">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onOffsetChange(Math.max(0, offset - limit))}
        className="rounded-lg border border-[#EAEAEA] bg-white px-4 py-2 text-xs font-semibold text-[#191919] disabled:cursor-not-allowed disabled:opacity-40 hover:border-[#6846E8]/40"
      >
        Previous
      </button>
      <span className="text-xs text-[#777777]">
        Page {page + 1} of {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages - 1}
        onClick={() => onOffsetChange(offset + limit)}
        className="rounded-lg border border-[#EAEAEA] bg-white px-4 py-2 text-xs font-semibold text-[#191919] disabled:cursor-not-allowed disabled:opacity-40 hover:border-[#6846E8]/40"
      >
        Next
      </button>
    </div>
  );
}
