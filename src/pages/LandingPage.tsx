import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BadgeCheck, Radar } from 'lucide-react';
import { Navbar } from '../components/navigation/Navbar';
import { Footer } from '../components/layout/Footer';
import { BROWSABLE_PRODUCTS } from '../services/productService';
import { getCategoryBySlug } from '../data/categories';
import { formatINR } from '../utils/formatters';

const STITCH_IMAGES = {
  heroSpeaker:
    'https://lh3.googleusercontent.com/aida/ALJJyrAbls4HU286eothzAUp7TEM8XCozrof34h6Y4n0raN2jzWBj63Mp4VtcaSI0ivTFFm_xV5RotGMFkktfcMD0LaQ13PvSqLMqb6jMCeAMgV7SErTQCUo1i6ipR_E4FMMFqeHcLw1FyG78IaeLTFY1nqXR8W3pwuJp_WjM0EpPfFPnI3crpPZr_0zv8ESMso7IthTGj3Z5nA4lRW0y_qKAN1FtRD6huIHJ2w_2XsGWgK1yPK0P20-MygCiRcHr79S3t17Q2U',
  heroEyewear:
    'https://lh3.googleusercontent.com/aida/ALJJyrDCRldRlQtf3pHNaaTlZvAS_wZnw5KUH0TQ0zkL4XdPfobx11--qeVMIP0v8E5sCMU_5E1jkRQuRqxu1PoroPfndgxA3GaWh2kr5J7h7X4npOOuo4F-absZWHdH8F-wj95qpxVLYXbflw-MZsFuzA284QFFhWLQ1Z840kc7t1kDrQyID7f1mhJQNwAc4ePc0U26Th3zcXruyAziSAQl4qx1tjeTyURuZUQVsRc6Rhkdfjbu8M-ww-9Cg_Wq_ozQM7tOgwQ',
  heroSneaker:
    'https://lh3.googleusercontent.com/aida/ALJJyrDugmKBaroNaHNX8FByoR1lw85Rk0Uow5mySJGgm7R1SsGGNkj3msthjBinG19KY98_EjqrYFeQVTxQENBc8g9kp9S7hCLjtlqhK1jA42YIPOp_yUDyMKrWYIzGgaU5yIJ8gZB7oe_hsBxk08wYSjJbznKQnIiwOPymGP3bfvBtO5arbBBzdYsgJimqWp7bMhltgEZdTP39fYUZkREbijQrxTKB5uMnw-m5dw7x3D9QT8lM7lvFkH6dPx_8KA5Oq9h7onU',
};

type BudgetFilter = 'all' | '2500' | '7500';

const LANDING_DROP_IDS = [
  'muji-gel-pen-pack', // ₹99 (Flipkart · Books & Stationery)
  'ugreen-usb-c-hub-4port', // ₹299 (Alibaba · Electronics)
  'cetaphil-gentle-cleanser-125', // ₹279, closest eligible to ₹249 (Myntra · Beauty & Skincare)
];

const CURATED_DROPS = LANDING_DROP_IDS.map((id, index) => {
  const product = BROWSABLE_PRODUCTS.find((item) => item.id === id);
  if (!product) return null;
  return {
    id: product.id,
    platform: product.platform,
    category: getCategoryBySlug(product.category)?.name ?? product.category,
    title: product.name,
    discount: `-${product.discountPercentage}%`,
    price: product.discountedPrice,
    priceFormatted: formatINR(product.discountedPrice),
    originalPriceFormatted: formatINR(product.originalPrice),
    description: product.description,
    image: product.image,
    targetRoute: `/product/${product.id}`,
    colSpanClass: index === 2 ? 'sm:col-span-2 lg:col-span-1' : undefined,
  };
}).filter((item): item is NonNullable<typeof item> => item !== null);

const BUDGET_PILLS: { id: BudgetFilter; label: string }[] = [
  { id: 'all', label: 'All Curated' },
  { id: '2500', label: 'Under ₹2,500' },
  { id: '7500', label: 'Under ₹7,500' },
];

export function LandingPage() {
  const heroRef = useRef<HTMLElement>(null);
  const [budgetFilter, setBudgetFilter] = useState<BudgetFilter>('all');
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (reducedMotion || window.innerWidth < 1024 || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;

    const plinths = heroRef.current.querySelectorAll<HTMLElement>('[data-parallax-depth]');
    plinths.forEach((plinth) => {
      const depth = parseFloat(plinth.getAttribute('data-parallax-depth') ?? '14') || 14;
      const moveX = (-relX * depth).toFixed(2);
      const moveY = (-relY * depth).toFixed(2);
      plinth.style.transform = `translate3d(${moveX}px, ${moveY}px, 0)`;
    });
  };

  const handleHeroMouseLeave = () => {
    if (!heroRef.current) return;
    const plinths = heroRef.current.querySelectorAll<HTMLElement>('[data-parallax-depth]');
    plinths.forEach((plinth) => {
      plinth.style.transform = '';
    });
  };

  return (
    <div className="landing-stitch flex min-h-[100dvh] flex-col bg-[#FFEDE7] text-[#191919] selection:bg-[#FFEDE7] selection:text-[#591C00]">
      <Navbar />

      <main id="top" className="flex-1">
        {/* HERO SECTION: Warm Apricot Swiss Editorial Magazine Grid */}
        <section
          ref={heroRef}
          id="hero-stage"
          onMouseMove={handleHeroMouseMove}
          onMouseLeave={handleHeroMouseLeave}
          className="relative overflow-hidden border-b border-[#C8C6C5] bg-[#FFEDE7]"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 pt-8 pb-16 sm:px-6 md:px-12 md:pt-16 md:pb-24">
            {/* Row 1: Full-Width Magazine Headline + Divider */}
            <div className="border-b border-[#C8C6C5] pb-8">
              <h1
                className="font-editorial-display font-medium tracking-[-0.02em] text-[#191919] text-balance"
                style={{
                  fontSize: 'clamp(2.25rem, 1.15rem + 3.6vw, 5.25rem)',
                  lineHeight: 1.05,
                }}
              >
                Every Deal.{' '}
                <span className="font-normal italic text-[#591C00]">One</span>{' '}
                <span className="text-[#6846E8]">Destination.</span>
              </h1>
            </div>

            {/* Row 2: 5/7 Split — Left Copy & Actions | Right 3-Card Stepped Product Composition */}
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              {/* Left (5 cols) */}
              <div className="flex flex-col gap-6 lg:col-span-5">
                <p className="font-editorial-sans max-w-prose text-[17px] leading-[27px] text-[#591C00] text-pretty">
                  Discover extraordinary discounts across your favourite shopping platforms,
                  intelligently brought together in one place.
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    to="/home"
                    className="font-editorial-sans inline-flex items-center justify-center gap-2 rounded-full bg-[#6846E8] px-8 py-4 text-sm font-semibold text-white transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#4818C9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6846E8]"
                  >
                    <span>Explore Deals</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>

                  <a
                    href="#how-it-works"
                    className="font-editorial-sans inline-flex items-center justify-center gap-2 rounded-full border border-[#C8C6C5] bg-white px-8 py-4 text-sm font-semibold text-[#191919] transition-colors duration-150 hover:border-[#191919] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6846E8]"
                  >
                    Discover How It Works
                  </a>
                </div>

                {/* Budget Discovery Strip */}
                <div className="flex flex-wrap items-center gap-4 border-t border-[#C8C6C5] pt-4">
                  <span className="font-editorial-sans text-xs font-semibold uppercase tracking-wider text-[#591C00]">
                    Budget Discovery:
                  </span>
                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label="Filter deals by budget"
                  >
                    {BUDGET_PILLS.map((pill) => {
                      const active = budgetFilter === pill.id;
                      return (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => setBudgetFilter(pill.id)}
                          aria-pressed={active}
                          className={`font-editorial-mono rounded-full border px-4 py-1.5 text-xs font-medium tabular-nums transition-colors duration-150 ${
                            active
                              ? 'border-[#6846E8] bg-[#6846E8] text-white'
                              : 'border-[#C8C6C5] bg-white text-[#191919] hover:border-[#191919]'
                          }`}
                        >
                          {pill.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right (7 cols): 3-Card Stepped Spatial Plinth Composition */}
              <div className="perspective-stage grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7 lg:grid-cols-3 lg:items-center lg:py-4">
                {/* Showcase 1 (Elevated Lead Plinth): Speaker (depth 18) */}
                <a
                  href="#deals"
                  data-parallax-depth="18"
                  className="spatial-plinth studio-card studio-shadow group relative flex flex-col justify-between gap-2 rounded-md border border-[#C8C6C5] bg-white p-2 hover:-translate-y-4 hover:border-[#6846E8] sm:col-span-2 lg:col-span-1 lg:-translate-y-3"
                >
                  <span
                    role="status"
                    className="font-editorial-mono studio-shadow absolute top-4 right-4 z-10 inline-flex items-center rounded-full bg-[#FF793D] px-2.5 py-1 text-xs font-medium tabular-nums text-[#191919] transition-transform duration-150 group-hover:-translate-y-0.5"
                  >
                    -42%
                  </span>
                  <div className="aspect-square overflow-hidden rounded-sm bg-[#F7F7F5]">
                    <img
                      src={STITCH_IMAGES.heroSpeaker}
                      alt="Matte ceramic wireless smart speaker"
                      className="h-full w-full object-cover transition-transform duration-600 ease-out group-hover:scale-105"
                    />
                  </div>
                </a>

                {/* Showcase 2 (Stepped Mid Plinth): Eyewear (depth 12) */}
                <a
                  href="#deals"
                  data-parallax-depth="12"
                  className="spatial-plinth studio-card studio-shadow group flex flex-col justify-between gap-2 rounded-md border border-[#C8C6C5] bg-white p-2 hover:translate-y-1.5 hover:border-[#6846E8] lg:translate-y-3"
                >
                  <div className="aspect-square overflow-hidden rounded-sm bg-[#F7F7F5]">
                    <img
                      src={STITCH_IMAGES.heroEyewear}
                      alt="Sculpted tortoiseshell eyewear"
                      className="h-full w-full object-cover transition-transform duration-600 ease-out group-hover:scale-105"
                    />
                  </div>
                </a>

                {/* Showcase 3 (Stepped Outer Plinth): Studio Sneaker (depth 24) */}
                <a
                  href="#deals"
                  data-parallax-depth="24"
                  className="spatial-plinth studio-card studio-shadow group flex flex-col justify-between gap-2 rounded-md border border-[#C8C6C5] bg-white p-2 hover:-translate-y-2.5 hover:border-[#6846E8] lg:-translate-y-1"
                >
                  <div className="aspect-square overflow-hidden rounded-sm bg-[#F7F7F5]">
                    <img
                      src={STITCH_IMAGES.heroSneaker}
                      alt="Sculptural modern sneaker with subtle violet accent"
                      className="h-full w-full object-cover transition-transform duration-600 ease-out group-hover:scale-105"
                    />
                  </div>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Today's Curated Drops on Warm Stone Container */}
        <section
          id="deals"
          className="border-b border-[#C8C6C5] bg-[#EAE8E3] py-16 md:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-12">
            <div className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div className="flex flex-col gap-1">
                <span className="font-editorial-sans text-xs font-semibold uppercase tracking-widest text-[#591C00]">
                  Today&apos;s Curated Drops
                </span>
                <h2 className="font-editorial-display text-[30px] font-medium leading-[34px] tracking-tight text-[#191919] md:text-[56px] md:leading-[62px]">
                  Intelligent Picks Across Platforms
                </h2>
              </div>
              <p className="font-editorial-sans max-w-md text-[15px] leading-6 text-[#5F5E5E] text-pretty">
                Every listed product is verified against 90-day historical pricing and links
                directly to the original merchant to complete your purchase.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {CURATED_DROPS.map((drop) => {
                const matchesBudget =
                  budgetFilter === 'all' || drop.price <= Number(budgetFilter);

                return (
                  <Link
                    key={drop.id}
                    to={drop.targetRoute}
                    className={`studio-card studio-shadow group flex h-full flex-col justify-between gap-4 rounded-md border border-[#C8C6C5] bg-white p-6 transition-opacity duration-200 hover:-translate-y-1 hover:border-[#6846E8] ${
                      drop.colSpanClass ?? ''
                    } ${matchesBudget ? 'opacity-100' : 'opacity-40'}`}
                  >
                    <div className="flex flex-col gap-4">
                      {/* Image First with Overlaid Discount Pill */}
                      <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-[#F7F7F5]">
                        <img
                          src={drop.image}
                          alt={drop.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-600 ease-out group-hover:scale-105"
                        />
                        <span className="font-editorial-mono studio-shadow absolute top-2 right-2 rounded-full bg-[#FF793D] px-2.5 py-1 text-xs font-medium tabular-nums text-[#191919]">
                          {drop.discount}
                        </span>
                      </div>

                      {/* Platform Pill + Category Label */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-editorial-sans rounded-sm bg-[#F4EEFF] px-2.5 py-1 text-xs font-semibold text-[#31009A]">
                          {drop.platform}
                        </span>
                        <span className="font-editorial-sans text-xs font-semibold text-[#5F5E5E]">
                          {drop.category}
                        </span>
                      </div>

                      {/* Title + Dual Pricing */}
                      <div className="flex flex-col gap-1">
                        <h3 className="font-editorial-sans text-lg font-semibold text-[#191919] transition-colors duration-150 group-hover:text-[#6846E8]">
                          {drop.title}
                        </h3>
                        <div className="flex items-baseline gap-2">
                          <span className="font-editorial-mono text-sm font-medium tabular-nums text-[#191919]">
                            {drop.priceFormatted}
                          </span>
                          <span className="font-editorial-mono text-xs font-medium tabular-nums text-[#5F5E5E] line-through">
                            {drop.originalPriceFormatted}
                          </span>
                        </div>
                      </div>

                      <p className="font-editorial-sans text-[15px] leading-6 text-[#5F5E5E]">
                        {drop.description}
                      </p>
                    </div>

                    {/* Full-Width View Deal Button */}
                    <div className="border-t border-[#C8C6C5] pt-3">
                      <span className="font-editorial-sans inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#6846E8] px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 group-hover:bg-[#4818C9]">
                        View Deal
                        <ArrowUpRight
                          className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 3: Discovery Architecture (How It Works) */}
        <section
          id="how-it-works"
          className="border-b border-[#C8C6C5] bg-[#F7F7F5] py-16 md:py-24"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:px-6 md:px-12 lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-5">
              <span className="font-editorial-sans text-xs font-semibold uppercase tracking-widest text-[#6846E8]">
                Discovery Architecture
              </span>
              <h2 className="font-editorial-display text-[26px] font-medium leading-[32px] tracking-tight text-[#191919] md:text-[36px] md:leading-[44px] text-balance">
                One calm lens over three global marketplaces.
              </h2>
              <p className="font-editorial-sans text-[15px] leading-6 text-[#5F5E5E] text-pretty">
                DEALORA continuously tracks price histories across Flipkart, Myntra, and
                Alibaba—filtering out artificial markups so you only see genuine, high-value
                drops.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:col-span-7">
              <div className="flex flex-col gap-2 rounded-md border border-[#C8C6C5] bg-white p-6">
                <Radar className="h-6 w-6 text-[#6846E8]" aria-hidden="true" />
                <h3 className="font-editorial-sans text-lg font-semibold text-[#191919]">
                  Live Scan
                </h3>
                <p className="font-editorial-sans text-[15px] leading-6 text-[#5F5E5E]">
                  Real-time indexing of electronics, fashion, and homeware across three major
                  stores.
                </p>
              </div>

              <div className="flex flex-col gap-2 rounded-md border border-[#C8C6C5] bg-white p-6">
                <BadgeCheck className="h-6 w-6 text-[#6846E8]" aria-hidden="true" />
                <h3 className="font-editorial-sans text-lg font-semibold text-[#191919]">
                  Price Proof
                </h3>
                <p className="font-editorial-sans text-[15px] leading-6 text-[#5F5E5E]">
                  AI compares current offers against 90-day price baselines to surface authentic
                  savings.
                </p>
              </div>

              <div className="flex flex-col gap-2 rounded-md border border-[#C8C6C5] bg-white p-6">
                <ArrowUpRight className="h-6 w-6 text-[#6846E8]" aria-hidden="true" />
                <h3 className="font-editorial-sans text-lg font-semibold text-[#191919]">
                  Direct Buy
                </h3>
                <p className="font-editorial-sans text-[15px] leading-6 text-[#5F5E5E]">
                  Navigate straight to Flipkart, Myntra, or Alibaba to purchase with full buyer
                  protection.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
