import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Clock, Heart, LogOut, Menu, Search, Sparkles, User, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useWishlist } from '../../hooks/useWishlist';
import { BackendCategory, SearchHistorySchema } from '../../services/apiTypes';
import {
  fetchSearchHistory,
  fetchUserInterests,
  updateUserInterests,
} from '../../services/authService';

const INTEREST_CATEGORIES: BackendCategory[] = [
  'Electronics',
  'Clothing',
  'Skincare',
  'Health & Nutrition',
  'Home & Living',
  'Footwear',
  'Gaming',
  'Books',
];

const NAV_LINKS = [
  { label: 'Home', to: '/home' },
  { label: 'Trending', to: '/home#trending' },
  { label: 'Categories', to: '/categories' },
  { label: "Today's Deals", to: '/home#price-train' },
];

export function Navbar() {
  const { wishlistIds } = useWishlist();
  const {
    user,
    loading: authLoading,
    isAuthenticated,
    authError,
    login,
    signup,
    logout,
    clearAuthError,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [recentSearches, setRecentSearches] = useState<SearchHistorySchema[]>([]);
  const [selectedInterests, setSelectedInterests] = useState<BackendCategory[]>([]);
  const [savingPrefs, setSavingPrefs] = useState(false);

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

  useEffect(() => {
    if (!profileOpen || !isAuthenticated) return;
    let cancelled = false;
    Promise.allSettled([fetchSearchHistory(5), fetchUserInterests()]).then(
      ([historyRes, interestsRes]) => {
        if (cancelled) return;
        if (historyRes.status === 'fulfilled') {
          setRecentSearches(historyRes.value);
        }
        if (interestsRes.status === 'fulfilled') {
          const cats = interestsRes.value
            .map((i) => i.category_name as BackendCategory | null)
            .filter((c): c is BackendCategory => Boolean(c));
          setSelectedInterests(cats);
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [profileOpen, isAuthenticated]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput) return;
    const ok =
      authMode === 'login'
        ? await login({ email: emailInput.trim(), password: passwordInput })
        : await signup({
            name: nameInput.trim() || emailInput.trim().split('@')[0],
            email: emailInput.trim(),
            password: passwordInput,
          });
    if (ok) {
      setPasswordInput('');
    }
  };

  const toggleInterest = async (category: BackendCategory) => {
    const next = selectedInterests.includes(category)
      ? selectedInterests.filter((c) => c !== category)
      : [...selectedInterests, category];
    setSelectedInterests(next);
    setSavingPrefs(true);
    try {
      await updateUserInterests({
        interests: next.map((c) => ({ category: c, interest_weight: 1.0 })),
        preferred_categories: next,
      });
    } catch {
      // Keep UI responsive even if preference save fails
    } finally {
      setSavingPrefs(false);
    }
  };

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

        {/* Right: Search + Wishlist + Profile + Mobile Trigger */}
        <div className="flex items-center gap-2">
          {/* Search Icon */}
          <Link
            to="/search"
            aria-label="Search deals"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#EAEAEA] bg-white text-[#191919] transition-colors hover:border-[#6846E8]/40 hover:text-[#6846E8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6846E8]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </Link>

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
                className="absolute right-0 mt-2 w-80 max-w-[calc(100dvw-2rem)] rounded-xl border border-[#EAEAEA] bg-white p-4 shadow-lg"
              >
                {isAuthenticated && user ? (
                  <>
                    <div className="flex items-center justify-between gap-2.5 border-b border-[#F1F1EE] pb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6846E8] text-xs font-bold text-white">
                          {user.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-semibold text-[#191919]">
                            {user.name}
                          </p>
                          <p className="truncate text-xs text-[#777777]">{user.email}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={logout}
                        aria-label="Sign out"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAEAEA] text-[#555555] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-3 space-y-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#191919]">
                          Interests {savingPrefs && <span className="text-[#777777]">(saving…)</span>}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {INTEREST_CATEGORIES.map((cat) => {
                            const active = selectedInterests.includes(cat);
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => void toggleInterest(cat)}
                                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                  active
                                    ? 'bg-[#6846E8] text-white'
                                    : 'border border-[#EAEAEA] bg-[#F7F7F5] text-[#555555] hover:border-[#6846E8]/40'
                                }`}
                              >
                                {cat}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {recentSearches.length > 0 && (
                        <div>
                          <p className="flex items-center gap-1 font-semibold text-[#191919]">
                            <Clock className="h-3.5 w-3.5 text-[#777777]" aria-hidden="true" />
                            Recent Searches
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {recentSearches.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  setProfileOpen(false);
                                  navigate(`/search?q=${encodeURIComponent(item.keyword)}`);
                                }}
                                className="rounded-md border border-[#EAEAEA] bg-white px-2 py-1 text-[11px] text-[#555555] hover:border-[#6846E8]/40 hover:text-[#6846E8]"
                              >
                                {item.keyword}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <Link
                        to="/wishlist"
                        className="inline-flex w-full items-center justify-center rounded-lg bg-[#6846E8] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5735D9]"
                      >
                        Synced Wishlist ({wishlistIds.length})
                      </Link>
                    </div>
                  </>
                ) : (
                  <>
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

                    <form onSubmit={(e) => void handleAuthSubmit(e)} className="mt-3 space-y-2 text-xs">
                      <div className="flex rounded-lg bg-[#F7F7F5] p-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('login');
                            clearAuthError();
                          }}
                          className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                            authMode === 'login'
                              ? 'bg-white text-[#191919] shadow-2xs'
                              : 'text-[#777777]'
                          }`}
                        >
                          Sign In
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('signup');
                            clearAuthError();
                          }}
                          className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                            authMode === 'signup'
                              ? 'bg-white text-[#191919] shadow-2xs'
                              : 'text-[#777777]'
                          }`}
                        >
                          Sign Up
                        </button>
                      </div>

                      {authMode === 'signup' && (
                        <input
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          placeholder="Full name"
                          aria-label="Full name"
                          className="w-full rounded-lg border border-[#EAEAEA] px-2.5 py-2 text-xs text-[#191919] focus:border-[#6846E8] focus:outline-none"
                        />
                      )}
                      <input
                        type="email"
                        required
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="Email address"
                        aria-label="Email address"
                        className="w-full rounded-lg border border-[#EAEAEA] px-2.5 py-2 text-xs text-[#191919] focus:border-[#6846E8] focus:outline-none"
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Password (min 6 chars)"
                        aria-label="Password"
                        className="w-full rounded-lg border border-[#EAEAEA] px-2.5 py-2 text-xs text-[#191919] focus:border-[#6846E8] focus:outline-none"
                      />

                      {authError && (
                        <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                          {authError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={authLoading}
                        className="inline-flex w-full items-center justify-center rounded-lg bg-[#6846E8] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5735D9] disabled:opacity-60"
                      >
                        {authLoading
                          ? 'Please wait…'
                          : authMode === 'login'
                          ? 'Sign In'
                          : 'Create Account'}
                      </button>
                    </form>

                    <Link
                      to="/wishlist"
                      className="mt-2.5 inline-flex w-full items-center justify-center rounded-lg border border-[#EAEAEA] bg-[#F7F7F5] px-3 py-2 text-xs font-semibold text-[#191919] transition-colors hover:border-[#6846E8]/40"
                    >
                      Open Saved Wishlist
                    </Link>
                  </>
                )}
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
