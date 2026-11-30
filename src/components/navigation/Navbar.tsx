import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Heart, Menu, User, X, Sparkles } from 'lucide-react';
import { useWishlist } from '../../hooks/useWishlist';

const NAV_LINKS = [
  { label: 'Home', to: '/home' },
  { label: 'Trending', to: '/home#trending' },
  { label: 'Categories', to: '/categories' },
  { label: "Today's Deals", to: '/home#price-train' },
];

export function Navbar() {
  const { wishlistIds } = useWishlist();
  const location = useLocation();
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const openDrawer = () => {
    mobileDialogRef.current?.showModal();
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    mobileDialogRef.current?.close();
    setDrawerOpen(false);
  };

  useEffect(() => {
    closeDrawer();
    setProfileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!profileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[#EAEAEA] bg-[#FFFFFF]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo + Name */}
        <Link
          to="/"
          className="group flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6846E8] rounded-lg"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6846E8] text-white transition-transform duration-200 group-hover:scale-105">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-4.5 w-4.5"
              aria-hidden="true"
            >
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

        {/* Middle: Desktop Navigation */}
        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const isHashLink = item.to.includes('#');
            const isActive = isHashLink
              ? location.pathname + location.hash === item.to
              : location.pathname === item.to && !location.hash;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={`relative rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-[#6846E8]'
                    : 'text-[#555555] hover:bg-[#F7F7F5] hover:text-[#191919]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute inset-x-3.5 -bottom-[1px] h-0.5 rounded-full bg-[#6846E8]"
                    aria-hidden="true"
                  />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Right: Wishlist + Profile + Mobile Trigger */}
        <div className="flex items-center gap-2">
          <Link
            to="/wishlist"
            aria-label={`Wishlist (${wishlistIds.length} saved items)`}
            className="relative flex h-9 items-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3 text-sm font-medium text-[#191919] transition-colors hover:border-[#6846E8]/40 hover:text-[#6846E8]"
          >
            <Heart
              className={`h-4 w-4 ${
                wishlistIds.length > 0 ? 'fill-[#6846E8] text-[#6846E8]' : ''
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Wishlist</span>
            {wishlistIds.length > 0 && (
              <span className="flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#6846E8] px-1 text-[11px] font-semibold text-white">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          {/* Profile Info Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-label="Account & Discovery Preferences"
              aria-expanded={profileOpen}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#EAEAEA] bg-white text-[#191919] transition-colors hover:border-[#6846E8]/40 hover:text-[#6846E8]"
            >
              <User className="h-4 w-4" aria-hidden="true" />
            </button>

            {profileOpen && (
              <div
                role="region"
                aria-label="Account preferences"
                className="absolute right-0 mt-2 w-64 max-w-[calc(100dvw-2rem)] rounded-xl border border-[#EAEAEA] bg-white p-4 shadow-lg"
              >
                <div className="flex items-center gap-2.5 border-b border-[#F1F1EE] pb-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#6846E8]/10 text-[#6846E8]">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-semibold text-[#191919]">
                      Guest Explorer
                    </p>
                    <p className="text-xs text-[#777777]">
                      Local session · {wishlistIds.length} saved
                    </p>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5 text-xs text-[#555555]">
                  <p>
                    Saved deals are stored locally in your browser. No sign-in required.
                  </p>
                  <Link
                    to="/wishlist"
                    className="mt-2 inline-flex w-full items-center justify-center rounded-lg bg-[#6846E8] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5735D9]"
                  >
                    Open Saved Wishlist
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={openDrawer}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#EAEAEA] bg-white text-[#191919] md:hidden"
          >
            <Menu className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Native Top-Layer Mobile Navigation Drawer */}
      <dialog
        ref={mobileDialogRef}
        aria-label="Mobile navigation"
        onClose={() => setDrawerOpen(false)}
        onClick={(e) => {
          if (e.target === mobileDialogRef.current) closeDrawer();
        }}
        className="filter-dialog md:hidden"
      >
        <div className="ml-auto flex h-[100svh] w-[min(20rem,84dvw)] flex-col bg-white p-5 shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-4">
            <span className="font-display text-base font-bold text-[#191919]">
              DEALORA Navigation
            </span>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Close navigation menu"
              autoFocus
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAEAEA] text-[#191919]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <nav className="mt-4 flex flex-col gap-1" aria-label="Mobile primary">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={closeDrawer}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#191919] transition-colors hover:bg-[#F7F7F5] hover:text-[#6846E8]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/wishlist"
              onClick={closeDrawer}
              className="mt-2 flex items-center justify-between rounded-lg bg-[#F7F7F5] px-3 py-2.5 text-sm font-medium text-[#191919]"
            >
              <span>Saved Wishlist</span>
              <span className="rounded-full bg-[#6846E8] px-2 py-0.5 text-xs font-semibold text-white">
                {wishlistIds.length}
              </span>
            </Link>
          </nav>
        </div>
      </dialog>
    </header>
  );
}
