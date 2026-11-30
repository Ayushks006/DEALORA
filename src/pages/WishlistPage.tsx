import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Heart, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { ProductCard } from '../components/products/ProductCard';
import { useWishlist } from '../hooks/useWishlist';
import { RAW_PRODUCTS } from '../data/products';
import { fetchProductById } from '../services/backendApi';
import { Product } from '../types/product';
import { isProductEligible } from '../utils/productEligibility';
import { formatINR } from '../utils/formatters';

export function WishlistPage() {
  const { wishlistIds, removeFromWishlist, clearWishlist, isSyncedRemote } = useWishlist();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [remoteProducts, setRemoteProducts] = useState<Product[]>([]);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    const numericIds = wishlistIds.filter((id) => /^\d+$/.test(id));
    if (numericIds.length === 0) {
      setRemoteProducts([]);
      setResolving(false);
      return;
    }
    const controller = new AbortController();
    setResolving(true);
    Promise.allSettled(
      numericIds.map((id) => fetchProductById(id, controller.signal))
    ).then((results) => {
      if (controller.signal.aborted) return;
      const loaded: Product[] = [];
      for (const r of results) {
        if (r.status === 'fulfilled' && r.value) loaded.push(r.value);
      }
      setRemoteProducts(loaded);
      setResolving(false);
    });
    return () => controller.abort();
  }, [wishlistIds]);

  const { savedProducts, unavailableSavedProducts } = useMemo(() => {
    const localMatched = RAW_PRODUCTS.filter((p) => wishlistIds.includes(p.id));
    const byId = new Map<string, Product>();
    for (const p of localMatched) byId.set(p.id, p);
    for (const p of remoteProducts) byId.set(p.id, p);
    const matched = Array.from(byId.values());
    return {
      savedProducts: matched.filter((p) => isProductEligible(p)),
      unavailableSavedProducts: matched.filter((p) => !isProductEligible(p)),
    };
  }, [wishlistIds, remoteProducts]);

  const totalSavings = useMemo(
    () =>
      savedProducts.reduce(
        (sum, item) => sum + (item.originalPrice - item.discountedPrice),
        0
      ),
    [savedProducts]
  );

  const hasAnySaved = savedProducts.length > 0 || unavailableSavedProducts.length > 0;

  const handleConfirmClearAll = () => {
    clearWishlist();
    setConfirmClearOpen(false);
  };

  const handleRemoveUnavailable = () => {
    unavailableSavedProducts.forEach((item) => removeFromWishlist(item.id));
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {/* Warm Apricot Editorial Wishlist Header */}
        <section
          aria-label="Wishlist summary"
          className="rounded-2xl border border-[#EAEAEA] bg-[#FFEDE7]/55 p-6 sm:p-8"
        >
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6846E8]">
                <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>{isSyncedRemote ? 'Synced Account' : 'Saved Locally'}</span>
              </div>
              <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#191919] sm:text-4xl">
                Your Saved Deals
              </h1>
              <p className="mt-1.5 max-w-xl text-sm text-[#5F5E5E]">
                Compare your shortlisted offers across Flipkart, Myntra, and Alibaba, and
                jump to any product page when you&apos;re ready to buy.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {savedProducts.length > 0 && (
                <div className="rounded-xl border border-[#EAEAEA] bg-white px-4 py-2.5 text-left">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#777777]">
                    Potential Savings ({savedProducts.length}{' '}
                    {savedProducts.length === 1 ? 'deal' : 'deals'})
                  </p>
                  <p className="font-display text-lg font-extrabold text-[#188B55]">
                    {formatINR(totalSavings)}
                  </p>
                </div>
              )}

              {hasAnySaved && !confirmClearOpen && (
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAEAEA] bg-white px-4 py-3 text-xs font-semibold text-[#191919] transition-colors hover:border-red-300 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear All
                </button>
              )}
            </div>
          </div>

          {/* Inline Clear All Confirmation Step */}
          {confirmClearOpen && (
            <div
              role="alertdialog"
              aria-label="Confirm clearing wishlist"
              className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-white p-4"
            >
              <p className="text-xs font-medium text-[#191919] sm:text-sm">
                Remove all {wishlistIds.length} saved{' '}
                {wishlistIds.length === 1 ? 'item' : 'items'} from your wishlist?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(false)}
                  className="rounded-lg border border-[#EAEAEA] bg-[#F7F7F5] px-3.5 py-2 text-xs font-semibold text-[#191919] hover:bg-[#EAEAEA]/60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmClearAll}
                  className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Confirm Clear All
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Graceful Notice for Expired / Ineligible Saved Deals */}
        {unavailableSavedProducts.length > 0 && (
          <div className="mt-6 rounded-xl border border-[#FF793D]/35 bg-[#FFEDE7]/60 p-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#FF793D]"
                  aria-hidden="true"
                />
                <div className="flex-1">
                  <p className="text-xs font-semibold text-[#191919]">
                    {unavailableSavedProducts.length} saved{' '}
                    {unavailableSavedProducts.length === 1 ? 'offer has' : 'offers have'}{' '}
                    expired or no longer meet discount eligibility (excluded from savings)
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {unavailableSavedProducts.map((item) => (
                      <span
                        key={item.id}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs text-[#555555]"
                      >
                        <span className="max-w-[220px] truncate">{item.name}</span>
                        <button
                          type="button"
                          onClick={() => removeFromWishlist(item.id)}
                          className="font-semibold text-[#6846E8] hover:underline"
                        >
                          Remove
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRemoveUnavailable}
                className="shrink-0 self-start rounded-lg border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-semibold text-[#191919] hover:border-[#6846E8]/40"
              >
                Remove Unavailable
              </button>
            </div>
          </div>
        )}

        {/* Active Saved Products Grid or Empty State */}
        {resolving ? (
          <div className="mt-12 flex items-center justify-center gap-2 text-sm text-[#777777]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading your saved deals…</span>
          </div>
        ) : savedProducts.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-[#EAEAEA] bg-white px-6 py-20 text-center">
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFEDE7] text-[#FF793D]">
              <Heart className="h-7 w-7" aria-hidden="true" />
              <span className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#6846E8] text-white">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
            <h2 className="mt-5 font-display text-xl font-bold text-[#191919]">
              Your wishlist is waiting for great deals.
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#777777]">
              Tap the heart icon on any discounted product card to save active offers here
              and track your total potential savings.
            </p>
            <Link
              to="/home"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#6846E8] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#5735D9]"
            >
              Discover Deals
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {savedProducts.map((product) => (
              <ProductCard key={product.id} product={product} showAiScore />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
