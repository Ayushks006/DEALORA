import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Heart,
  Info,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  ZoomIn,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { SmartImage } from '../components/common/SmartImage';
import { PlatformBadge } from '../components/common/PlatformBadge';
import { OfferStatusBadge } from '../components/common/OfferStatusBadge';
import { ProductCard } from '../components/products/ProductCard';
import { ErrorBanner, Spinner } from '../components/common/ApiStateUi';
import { fetchSimilarProducts, useProductById } from '../services/backendApi';
import {
  getProductById,
  getSimilarProducts,
  isProductEligible,
} from '../services/productService';
import { Product } from '../types/product';
import { calculateDiscountPercentage } from '../utils/productEligibility';
import {
  DIRECT_LINK_UNAVAILABLE_MESSAGE,
  getSafeDirectDealUrl,
} from '../utils/productDestination';
import { getCategoryBySlug } from '../data/categories';
import { formatINR, formatRelativeVerified } from '../utils/formatters';
import { useWishlist } from '../hooks/useWishlist';

export function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNumericId = Boolean(id && /^\d+$/.test(id));
  const backendState = useProductById(isNumericId && id ? id : '');
  const localDemoProduct = id ? getProductById(id) : undefined;
  const product = isNumericId
    ? backendState.data ?? (backendState.isBackendUnavailable ? localDemoProduct : undefined)
    : localDemoProduct;
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [similar, setSimilar] = useState<Product[]>([]);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  useEffect(() => {
    if (!product) {
      setSimilar([]);
      return;
    }
    if (product.isDemoData) {
      setSimilar(getSimilarProducts(product, 4));
      return;
    }
    const controller = new AbortController();
    fetchSimilarProducts(product, 4, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setSimilar(items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setSimilar(getSimilarProducts(product, 4));
      });
    return () => controller.abort();
  }, [product]);

  useEffect(() => {
    if (product) {
      setSelectedImage(product.image);
      setIsZoomed(false);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [product]);

  if (isNumericId && backendState.loading && !product) {
    return (
      <AppLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Spinner className="h-9 w-9" />
        </div>
      </AppLayout>
    );
  }

  if (isNumericId && backendState.error && !product) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-2xl px-4 py-20">
          <ErrorBanner
            error={backendState.error}
            isBackendUnavailable={backendState.isBackendUnavailable}
            onRetry={() => navigate(0)}
          />
          <div className="mt-6 text-center">
            <Link
              to="/home"
              className="inline-flex items-center gap-2 rounded-xl border border-[#EAEAEA] bg-white px-5 py-3 text-sm font-semibold text-[#191919]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Active Deals
            </Link>
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!product || !isProductEligible(product)) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-3xl px-4 py-24 text-center">
          <h1 className="font-display text-2xl font-bold text-[#191919]">
            {product ? 'Offer Expired or No Longer Eligible' : 'Product not found'}
          </h1>
          <p className="mt-2 text-sm text-[#777777]">
            {product
              ? 'This offer has expired or no longer meets DEALORA discount eligibility criteria.'
              : 'This deal may have been removed or the URL is incorrect.'}
          </p>
          <Link
            to="/home"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#6846E8] px-5 py-3 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Active Deals
          </Link>
        </div>
      </AppLayout>
    );
  }

  const gallery = Array.from(
    new Set([product.image, ...product.additionalImages].filter(Boolean))
  );
  const category = getCategoryBySlug(product.category);
  const saved = isWishlisted(product.id);

  // Centralized discount & savings calculation via productEligibility.ts
  const discountPercentage = calculateDiscountPercentage(
    product.originalPrice,
    product.discountedPrice
  );
  const totalSavings = product.originalPrice - product.discountedPrice;
  const safeDirectDealUrl = getSafeDirectDealUrl(product);
  const specEntries = product.specs ? Object.entries(product.specs) : [];

  const keyFeatures: string[] = [
    product.aiReason,
    product.subcategory
      ? `Listed under ${category?.name ?? product.category} · ${product.subcategory}`
      : undefined,
    `Available on ${product.platform} (${product.availability})`,
  ].filter((item): item is string => Boolean(item));

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isZoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y });
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {/* Breadcrumb / Back */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#777777]"
        >
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1 font-medium text-[#191919] hover:text-[#6846E8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back
          </button>
          <span>/</span>
          <Link to="/home" className="hover:text-[#6846E8]">
            Home
          </Link>
          {category && (
            <>
              <span>/</span>
              <Link to={`/category/${category.slug}`} className="hover:text-[#6846E8]">
                {category.name}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="truncate text-[#191919]">{product.brand}</span>
        </nav>

        {/* Primary Two-Column Desktop Layout */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* LEFT: Primary Image, Gallery & Zoom */}
          <div className="lg:col-span-6">
            <div className="sticky top-24">
              <div
                onClick={() => setIsZoomed((z) => !z)}
                onMouseMove={handleMouseMove}
                onMouseLeave={() => setIsZoomed(false)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setIsZoomed((z) => !z);
                  }
                }}
                aria-label={isZoomed ? 'Reset image zoom' : 'Zoom in on product image'}
                className="group relative cursor-zoom-in overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white"
              >
                <div
                  className="transition-transform duration-200 ease-out"
                  style={{
                    transform: isZoomed ? 'scale(1.65)' : 'scale(1)',
                    transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                  }}
                >
                  <SmartImage
                    src={selectedImage || product.image}
                    alt={product.name}
                    priority="high"
                    aspectClassName="aspect-[4/3]"
                  />
                </div>

                <span className="pointer-events-none absolute top-3.5 left-3.5 rounded-md bg-[#FF793D] px-2.5 py-1 text-xs font-bold text-white shadow-xs">
                  -{discountPercentage}%
                </span>

                <span className="pointer-events-none absolute right-3.5 bottom-3.5 inline-flex items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-[#191919] shadow-xs">
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                  {isZoomed ? 'Click to reset' : 'Click to zoom'}
                </span>
              </div>

              {gallery.length > 1 && (
                <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
                  {gallery.map((imgUrl, idx) => {
                    const active = (selectedImage || product.image) === imgUrl;
                    return (
                      <button
                        key={imgUrl + idx}
                        type="button"
                        onClick={() => {
                          setSelectedImage(imgUrl);
                          setIsZoomed(false);
                        }}
                        aria-label={`View image ${idx + 1} of ${gallery.length}`}
                        className={`w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition-colors ${
                          active
                            ? 'border-[#6846E8]'
                            : 'border-[#EAEAEA] hover:border-[#191919]/30'
                        }`}
                      >
                        <SmartImage
                          src={imgUrl}
                          alt={`${product.name} view ${idx + 1}`}
                          aspectClassName="aspect-square"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Brand, Title, Price Presentation, Wishlist & View Deal CTA */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#EAEAEA] bg-white p-6 sm:p-8">
              {/* Brand, Category & Marketplace Badges */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <PlatformBadge platform={product.platform} size="md" />
                  {category && (
                    <Link
                      to={`/category/${category.slug}`}
                      className="rounded-md border border-[#EAEAEA] bg-[#F7F7F5] px-2.5 py-1 text-xs font-medium text-[#555555] transition-colors hover:border-[#6846E8]/40 hover:text-[#6846E8]"
                    >
                      {category.name}
                    </Link>
                  )}
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
                    {product.brand}
                  </span>
                </div>

                <span
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                    product.availability === 'In Stock'
                      ? 'bg-[#188B55]/10 text-[#188B55]'
                      : 'bg-[#FF793D]/12 text-[#FF793D]'
                  }`}
                >
                  {product.availability}
                </span>
              </div>

              <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-[#191919] sm:text-3xl">
                {product.name}
              </h1>

              {/* Prominent Discounted Price Presentation */}
              <div className="mt-6 rounded-xl border border-[#EAEAEA] bg-[#FFEDE7]/45 p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#591C00]">
                  Discounted Offer Price
                </p>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                  <span className="font-display text-3xl font-extrabold tracking-tight text-[#191919] sm:text-4xl">
                    {formatINR(product.discountedPrice)}
                  </span>
                  <span className="text-base text-[#777777] line-through">
                    {formatINR(product.originalPrice)}
                  </span>
                  <span className="rounded-md bg-[#FF793D] px-2.5 py-1 text-xs font-bold text-white">
                    {discountPercentage}% OFF
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#188B55]/12 px-2.5 py-1 text-xs font-semibold text-[#188B55]">
                    Save {formatINR(totalSavings)}
                  </span>
                  <span className="text-xs text-[#5F5E5E]">
                    compared to {formatINR(product.originalPrice)} MRP
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EAEAEA] pt-3">
                  <OfferStatusBadge expirationTimestamp={product.expirationTimestamp} />
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#777777]">
                    <Info className="h-3.5 w-3.5 text-[#6846E8]" aria-hidden="true" />
                    {product.priceVerificationStatus === 'verified'
                      ? `Verified with ${product.platform} · ${formatRelativeVerified(product.lastVerifiedAt)}`
                      : `Catalog snapshot · ${formatRelativeVerified(product.lastVerifiedAt)}`}
                  </span>
                </div>
              </div>

              {/* Primary CTA ("View Deal" only when verified direct URL exists) + Wishlist */}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                {safeDirectDealUrl ? (
                  <a
                    href={safeDirectDealUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#6846E8] px-6 py-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#5735D9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6846E8]"
                  >
                    View Deal
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : (
                  <div
                    role="status"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#EAEAEA] bg-[#F7F7F5] px-5 py-4 text-center text-xs font-semibold text-[#5F5E5E]"
                  >
                    <Info className="h-4 w-4 shrink-0 text-[#777777]" aria-hidden="true" />
                    <span>{DIRECT_LINK_UNAVAILABLE_MESSAGE}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-pressed={saved}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-4 text-sm font-semibold transition-colors ${
                    saved
                      ? 'border-[#6846E8] bg-[#F4EEFF] text-[#6846E8]'
                      : 'border-[#EAEAEA] bg-white text-[#191919] hover:border-[#6846E8]/40'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${saved ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  {saved ? 'Saved in Wishlist' : 'Add to Wishlist'}
                </button>
              </div>
              <p className="mt-2.5 text-[11px] text-[#777777]">
                {safeDirectDealUrl
                  ? `Opens ${product.platform} in a new tab. Purchases are completed directly on the merchant platform.`
                  : `Exact ${product.platform} product listing URL has not been verified for this demo item; generic search links are disabled.`}
              </p>

              {/* AI Score Demonstration Callout */}
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#6846E8]/20 bg-[#F4EEFF]/50 p-4">
                <Sparkles
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#6846E8]"
                  aria-hidden="true"
                />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold text-[#6846E8]">
                    AI Deal Score: {product.aiDealScore}/100 (Demo Prototype Metric)
                  </p>
                  <p className="mt-0.5 text-[#555555]">
                    {product.aiReason ??
                      'Evaluated for discount depth and price competitiveness across indexed demo listings.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Structured Product, Marketplace & Offer Information */}
        <section
          aria-label="Product and offer details"
          className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          {/* Left: Description, Key Features & Specifications */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-2xl border border-[#EAEAEA] bg-white p-6">
              <h2 className="font-display text-base font-bold text-[#191919]">
                Product Description
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#555555]">
                {product.description}
              </p>

              {keyFeatures.length > 0 && (
                <div className="mt-6 border-t border-[#F1F1EE] pt-5">
                  <h3 className="font-display text-sm font-bold text-[#191919]">
                    Key Highlights
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {keyFeatures.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2 text-sm text-[#555555]"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#188B55]"
                          aria-hidden="true"
                        />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {specEntries.length > 0 && (
              <div className="rounded-2xl border border-[#EAEAEA] bg-white p-6">
                <h2 className="font-display text-base font-bold text-[#191919]">
                  Specifications
                </h2>
                <dl className="mt-4 divide-y divide-[#F1F1EE] rounded-xl border border-[#EAEAEA] bg-[#F7F7F5]">
                  {specEntries.map(([key, val]) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-4 px-4 py-3 text-xs sm:text-sm"
                    >
                      <dt className="font-medium text-[#777777]">{key}</dt>
                      <dd className="text-right font-semibold text-[#191919]">{val}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          {/* Right: Marketplace & Offer Information */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-[#EAEAEA] bg-white p-6">
              <div className="flex items-center gap-2">
                <Store className="h-4.5 w-4.5 text-[#6846E8]" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-[#191919]">
                  Marketplace Information
                </h2>
              </div>
              <dl className="mt-4 space-y-3 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-4 border-b border-[#F1F1EE] pb-2.5">
                  <dt className="text-[#777777]">Platform</dt>
                  <dd className="font-semibold text-[#191919]">{product.platform}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-[#F1F1EE] pb-2.5">
                  <dt className="text-[#777777]">Availability</dt>
                  <dd className="font-semibold text-[#191919]">{product.availability}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#777777]">Checkout</dt>
                  <dd className="text-right font-medium text-[#555555]">
                    Handled directly by {product.platform}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-[#EAEAEA] bg-white p-6">
              <div className="flex items-center gap-2">
                <Tag className="h-4.5 w-4.5 text-[#FF793D]" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-[#191919]">
                  Offer Information
                </h2>
              </div>
              <dl className="mt-4 space-y-3 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-4 border-b border-[#F1F1EE] pb-2.5">
                  <dt className="text-[#777777]">Data Source</dt>
                  <dd className="font-semibold text-[#191919]">
                    {product.discountSource}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-[#F1F1EE] pb-2.5">
                  <dt className="text-[#777777]">Price Verification</dt>
                  <dd className="inline-flex items-center gap-1 font-medium text-[#555555]">
                    {product.priceVerificationStatus === 'verified' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#188B55]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Verified Live
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#FF793D]">
                        <Info className="h-3.5 w-3.5" aria-hidden="true" />
                        Unverified / Cached
                      </span>
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-[#F1F1EE] pb-2.5">
                  <dt className="text-[#777777]">Dataset Type</dt>
                  <dd className="inline-flex items-center gap-1 font-medium text-[#555555]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#6846E8]" aria-hidden="true" />
                    {product.isDemoData ? 'Prototype Demo Data' : 'Live Feed'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-[#F1F1EE] pb-2.5">
                  <dt className="text-[#777777]">Expiry Status</dt>
                  <dd>
                    <OfferStatusBadge expirationTimestamp={product.expirationTimestamp} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#777777]">Last Checked</dt>
                  <dd className="font-medium text-[#555555]">
                    {formatRelativeVerified(product.lastVerifiedAt)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Similar Affordable Deals (<= ₹999) */}
        {similar.length > 0 && (
          <section aria-labelledby="similar-heading" className="mt-14">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6846E8]">
                  Affordable Recommendations
                </p>
                <h2
                  id="similar-heading"
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-[#191919]"
                >
                  Similar Deals You Might Like
                </h2>
              </div>
              {category && (
                <Link
                  to={`/category/${category.slug}`}
                  className="text-sm font-semibold text-[#6846E8] hover:text-[#5735D9]"
                >
                  More in {category.name}
                </Link>
              )}
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {similar.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </AppLayout>
  );
}
