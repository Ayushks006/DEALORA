import { Link } from 'react-router-dom';
import { CATEGORIES } from '../../data/categories';
import { PRICE_SECTIONS } from '../../data/priceSections';

export function Footer() {
  return (
    <footer className="border-t border-[#EAEAEA] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand & About */}
          <div className="lg:col-span-4">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6846E8] text-white">
                <svg viewBox="0 0 24 24" fill="none" className="h-4.5 w-4.5" aria-hidden="true">
                  <path
                    d="M5 7.5L12 3.5L19 7.5V16.5L12 20.5L5 16.5V7.5Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="12" r="2.5" fill="#FF793D" />
                </svg>
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-[#191919]">
                DEALORA
              </span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#777777]">
              DEALORA is an AI-powered discount product discovery platform that aggregates
              standout markdowns across Flipkart, Myntra, and Alibaba into one calm,
              structured shopping destination.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {(['Flipkart', 'Myntra', 'Alibaba'] as const).map((platform) => (
                <span
                  key={platform}
                  className="rounded-md border border-[#EAEAEA] bg-[#F7F7F5] px-2.5 py-1 text-xs font-medium text-[#191919]"
                >
                  {platform}
                </span>
              ))}
            </div>
          </div>

          {/* Categories */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[#191919]">
              Categories
            </h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm text-[#777777]">
              {CATEGORIES.slice(0, 8).map((cat) => (
                <li key={cat.slug}>
                  <Link
                    to={`/category/${cat.slug}`}
                    className="transition-colors hover:text-[#6846E8]"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Budget Deals & How It Works */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[#191919]">
              Deals & Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#777777]">
              {PRICE_SECTIONS.map((band) => (
                <li key={band.id}>
                  <Link
                    to={`/deals/${band.id}`}
                    className="transition-colors hover:text-[#6846E8]"
                  >
                    Deals around {band.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/#how-it-works" className="transition-colors hover:text-[#6846E8]">
                  How It Works
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Legal */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[#191919]">
              Information
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#777777]">
              <li>
                <a
                  href="mailto:hello@dealora.example"
                  className="transition-colors hover:text-[#6846E8]"
                >
                  hello@dealora.example
                </a>
              </li>
              <li>
                <Link to="/#how-it-works" className="transition-colors hover:text-[#6846E8]">
                  Privacy Policy (Demo)
                </Link>
              </li>
              <li>
                <Link to="/#how-it-works" className="transition-colors hover:text-[#6846E8]">
                  Terms of Use (Demo)
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#EAEAEA] pt-6 text-xs text-[#777777] sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} DEALORA Discovery Platform. Prototype build with
            demonstration mock data.
          </p>
          <p>
            Purchases are completed directly on Flipkart, Myntra, or Alibaba.
          </p>
        </div>
      </div>
    </footer>
  );
}
