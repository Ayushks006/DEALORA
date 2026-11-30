import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Pause, Play, Sparkles } from 'lucide-react';
import { PRICE_SECTIONS } from '../../data/priceSections';

export function PriceTrainSection() {
  const [isRunning, setIsRunning] = useState(true);

  // Duplicate sequence once for seamless -50% infinite marquee loop
  const trainItems = [...PRICE_SECTIONS, ...PRICE_SECTIONS];

  return (
    <section
      id="price-train"
      aria-labelledby="price-train-heading"
      className="scroll-mt-20 my-6 overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white py-10 lg:py-12"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#6846E8]/10 px-3 py-1 text-xs font-semibold text-[#6846E8]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI-Powered Budget Picks</span>
            </div>
            <h2
              id="price-train-heading"
              className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-[#191919] sm:text-3xl"
            >
              Deals of the Day
            </h2>
            <p className="mt-1 text-sm text-[#777777] sm:text-base">
              Extraordinary finds. Smarter budgets.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-[#F7F7F5] px-3 py-2 text-xs font-semibold text-[#191919] transition-colors hover:border-[#6846E8]/40 hover:text-[#6846E8]"
          >
            {isRunning ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause train</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Resume train</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Continuous Price Train Track */}
      <div className="mt-8 overflow-hidden py-2">
        <div
          className="price-train-track gap-4 px-4"
          data-running={isRunning ? 'true' : 'false'}
        >
          {trainItems.map((band, index) => {
            const isDuplicate = index >= PRICE_SECTIONS.length;
            return (
              <Link
                key={`${band.id}-${index}`}
                to={`/deals/${band.id}`}
                tabIndex={isDuplicate ? -1 : undefined}
                aria-hidden={isDuplicate ? true : undefined}
                className="group flex w-[230px] shrink-0 flex-col justify-between rounded-xl border border-[#EAEAEA] bg-[#F7F7F5] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#FF793D] hover:bg-white hover:shadow-[0_14px_28px_-12px_rgba(255,121,61,0.28)] sm:w-[250px]"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-[#777777] shadow-2xs">
                    {band.badgeText}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FF793D]/12 text-[#FF793D] transition-colors group-hover:bg-[#FF793D] group-hover:text-white">
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>

                <div className="mt-5">
                  <p className="font-display text-3xl font-extrabold tracking-tight text-[#191919] transition-colors group-hover:text-[#FF793D]">
                    {band.label}
                  </p>
                  <p className="mt-1 text-xs font-medium text-[#777777]">
                    {band.tagline}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
