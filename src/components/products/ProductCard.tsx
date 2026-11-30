import { Link } from 'react-router-dom';
import { Heart, ArrowUpRight, Sparkles } from 'lucide-react';
import { Product } from '../../types/product';
import { formatINR } from '../../utils/formatters';
import { useWishlist } from '../../hooks/useWishlist';
import { SmartImage } from '../common/SmartImage';
import { PlatformBadge } from '../common/PlatformBadge';
import { OfferStatusBadge } from '../common/OfferStatusBadge';
import {
  DIRECT_LINK_UNAVAILABLE_MESSAGE,
  canOpenDirectDeal,
} from '../../utils/productDestination';

interface ProductCardProps {
  product: Product;
  priority?: 'high' | 'normal';
  showAiScore?: boolean;
  className?: string;
}

export function ProductCard({
  product,
  priority = 'normal',
  showAiScore = false,
  className = '',
}: ProductCardProps) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const saved = isWishlisted(product.id);
  const hasDirectDeal = canOpenDirectDeal(product);

  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-xl border border-[#EAEAEA] bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[#D5D5D0] hover:shadow-[0_12px_32px_-12px_rgba(25,25,25,0.1)] ${className}`}
    >
      {/* Image Stage */}
      <div className="relative overflow-hidden bg-[#F2F2EF]">
        <Link to={`/product/${product.id}`} className="block focus:outline-none">
          <SmartImage
            src={product.image}
            alt={product.name}
            priority={priority}
            aspectClassName="aspect-[4/3]"
            className="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </Link>

        {/* Discount Badge */}
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-1.5">
          <span className="rounded-md bg-[#FF793D] px-2 py-0.5 font-mono text-xs font-semibold tracking-tight tabular-nums text-white shadow-xs">
            -{product.discountPercentage}%
          </span>
          {showAiScore && (
            <span className="inline-flex items-center gap-1 rounded-md bg-white/92 px-2 py-0.5 text-[11px] font-semibold text-[#6846E8] shadow-xs backdrop-blur-xs">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {product.aiDealScore}
            </span>
          )}
        </div>

        {/* Wishlist Toggle */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
            saved
              ? 'border-[#6846E8]/20 bg-[#6846E8] text-white'
              : 'border-[#EAEAEA] bg-white/90 text-[#191919] hover:border-[#6846E8] hover:text-[#6846E8]'
          }`}
        >
          <Heart
            className={`h-4 w-4 ${saved ? 'fill-current' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <PlatformBadge platform={product.platform} />
            <span className="text-[11px] font-medium text-[#777777]">
              {product.brand}
            </span>
          </div>

          <Link
            to={`/product/${product.id}`}
            className="block focus:outline-none focus-visible:underline"
          >
            <h3 className="line-clamp-2 font-display text-[15px] font-semibold leading-snug text-[#191919] transition-colors group-hover:text-[#6846E8]">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="mt-4 space-y-2.5 border-t border-[#F1F1EE] pt-3">
          {/* Pricing Row */}
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-mono text-base font-bold tracking-tight tabular-nums text-[#191919]">
                {formatINR(product.discountedPrice)}
              </span>
              <span className="font-mono text-xs tabular-nums text-[#777777] line-through">
                {formatINR(product.originalPrice)}
              </span>
              <span className="text-[11px] font-semibold text-[#188B55]">
                Save {formatINR(product.originalPrice - product.discountedPrice)}
              </span>
            </div>
            <span
              className={`shrink-0 text-[11px] font-medium ${
                product.availability === 'In Stock'
                  ? 'text-[#188B55]'
                  : product.availability === 'Limited Stock'
                  ? 'text-[#FF793D]'
                  : 'text-[#777777]'
              }`}
            >
              {product.availability}
            </span>
          </div>

          {/* Offer Status + CTA */}
          <div className="flex items-center justify-between gap-2">
            <OfferStatusBadge
              expirationTimestamp={product.expirationTimestamp}
              compact
            />
            <Link
              to={`/product/${product.id}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#F7F7F5] px-2.5 py-1.5 text-xs font-semibold text-[#191919] transition-colors hover:bg-[#6846E8] hover:text-white"
            >
              {hasDirectDeal ? 'View Deal' : 'Details'}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {!hasDirectDeal && (
            <p className="text-[11px] text-[#777777]">
              {DIRECT_LINK_UNAVAILABLE_MESSAGE}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
