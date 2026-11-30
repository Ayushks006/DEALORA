import { useRef } from 'react';
import { ChevronLeft, ChevronRight, TrendingUp } from 'lucide-react';
import { Product } from '../../types/product';
import { ProductCard } from './ProductCard';

interface TrendingCarouselProps {
  products: Product[];
}

export function TrendingCarousel({ products }: TrendingCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(300, el.clientWidth * 0.75);
    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  return (
    <section
      id="trending"
      aria-labelledby="trending-heading"
      className="scroll-mt-20 py-10 lg:py-12"
    >
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6846E8]">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>High Velocity</span>
          </div>
          <h2
            id="trending-heading"
            className="mt-1 font-display text-2xl font-bold tracking-tight text-[#191919] sm:text-3xl"
          >
            Trending Products
          </h2>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => scrollByAmount('left')}
            aria-label="Scroll trending products left"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#EAEAEA] bg-white text-[#191919] transition-colors hover:border-[#6846E8] hover:text-[#6846E8]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount('right')}
            aria-label="Scroll trending products right"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#EAEAEA] bg-white text-[#191919] transition-colors hover:border-[#6846E8] hover:text-[#6846E8]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        tabIndex={0}
        aria-label="Trending discounted products"
        className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6846E8] rounded-xl"
      >
        {products.map((product) => (
          <div
            key={product.id}
            className="w-[272px] shrink-0 snap-start sm:w-[290px]"
          >
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  );
}
