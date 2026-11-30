import { Link } from 'react-router-dom';
import { ArrowUpRight, Flame } from 'lucide-react';
import { Product } from '../../types/product';
import { formatINR } from '../../utils/formatters';
import { SmartImage } from '../common/SmartImage';
import { PlatformBadge } from '../common/PlatformBadge';
import { OfferStatusBadge } from '../common/OfferStatusBadge';
import { getCategoryBySlug } from '../../data/categories';
import {
  DIRECT_LINK_UNAVAILABLE_MESSAGE,
  canOpenDirectDeal,
} from '../../utils/productDestination';

interface FeaturedDealsSectionProps {
  deals: Product[];
}

export function FeaturedDealsSection({ deals }: FeaturedDealsSectionProps) {
  const topFour = deals.slice(0, 4);

  return (
    <section aria-labelledby="featured-deals-heading" className="py-10 lg:py-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#FF793D]">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Daily Curated</span>
          </div>
          <h2
            id="featured-deals-heading"
            className="mt-1 font-display text-2xl font-bold tracking-tight text-[#191919] sm:text-3xl"
          >
            Top 4 Featured Deals
          </h2>
        </div>
        <p className="text-sm text-[#777777]">
          Four standout markdowns across distinct categories today.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        {topFour.map((deal, index) => {
          const category = getCategoryBySlug(deal.category);
          const hasDirectDeal = canOpenDirectDeal(deal);
          return (
            <article
              key={deal.id}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white transition-all duration-300 hover:-translate-y-1 hover:border-[#6846E8]/40 hover:shadow-[0_18px_40px_-15px_rgba(104,70,232,0.16)]"
            >
              {/* Elevated Visual Header */}
              <div className="relative overflow-hidden bg-[#F2F2EF]">
                <Link to={`/product/${deal.id}`} className="block">
                  <SmartImage
                    src={deal.image}
                    alt={deal.name}
                    priority={index === 0 ? 'high' : 'normal'}
                    aspectClassName="aspect-[4/3]"
                    className="transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                  />
                </Link>

                <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between">
                  <span className="rounded-md bg-[#191919]/85 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                    {category?.name ?? deal.category}
                  </span>
                  <span className="rounded-md bg-[#FF793D] px-2.5 py-1 text-xs font-bold text-white shadow-xs">
                    {deal.discountPercentage}% OFF
                  </span>
                </div>
              </div>

              {/* Editorial Card Body */}
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <PlatformBadge platform={deal.platform} size="md" />
                    <OfferStatusBadge
                      expirationTimestamp={deal.expirationTimestamp}
                      compact
                    />
                  </div>

                  <Link to={`/product/${deal.id}`} className="mt-3 block">
                    <h3 className="line-clamp-2 font-display text-base font-bold leading-snug text-[#191919] transition-colors group-hover:text-[#6846E8]">
                      {deal.name}
                    </h3>
                  </Link>
                </div>

                <div className="mt-5 border-t border-[#F1F1EE] pt-4">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="font-display text-2xl font-extrabold tracking-tight text-[#191919]">
                        {formatINR(deal.discountedPrice)}
                      </span>
                      <span className="ml-2 text-xs text-[#777777] line-through">
                        {formatINR(deal.originalPrice)}
                      </span>
                    </div>
                  </div>

                  <Link
                    to={`/product/${deal.id}`}
                    className="mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#191919] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#6846E8]"
                  >
                    {hasDirectDeal ? 'View Deal' : 'View Details'}
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  {!hasDirectDeal && (
                    <p className="mt-2 text-center text-[11px] text-[#777777]">
                      {DIRECT_LINK_UNAVAILABLE_MESSAGE}
                    </p>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
