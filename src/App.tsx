import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import { WishlistProvider } from './hooks/useWishlist';
import { LandingPage } from './pages/LandingPage';
import { HomePage } from './pages/HomePage';
import { AppLayout } from './components/layout/AppLayout';

const ProductDetailsPage = lazy(() =>
  import('./pages/ProductDetailsPage').then((m) => ({ default: m.ProductDetailsPage }))
);
const PriceDealsPage = lazy(() =>
  import('./pages/PriceDealsPage').then((m) => ({ default: m.PriceDealsPage }))
);
const SearchResultsPage = lazy(() =>
  import('./pages/SearchResultsPage').then((m) => ({ default: m.SearchResultsPage }))
);
const CategoryPage = lazy(() =>
  import('./pages/CategoryPage').then((m) => ({ default: m.CategoryPage }))
);
const WishlistPage = lazy(() =>
  import('./pages/WishlistPage').then((m) => ({ default: m.WishlistPage }))
);

function PageLoader() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center bg-[#F7F7F5]">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#6846E8] border-t-transparent" />
    </div>
  );
}

function NotFoundPage() {
  return (
    <AppLayout>
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <p className="font-display text-sm font-bold uppercase tracking-widest text-[#6846E8]">
          404
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-[#191919]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[#777777]">
          The route you requested does not exist.
        </p>
        <Link
          to="/home"
          className="mt-6 inline-flex rounded-xl bg-[#6846E8] px-6 py-3 text-sm font-semibold text-white"
        >
          Go to Shopping Homepage
        </Link>
      </div>
    </AppLayout>
  );
}

export function App() {
  return (
    <AuthProvider>
      <WishlistProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/categories" element={<CategoryPage />} />
              <Route path="/category/:slug" element={<CategoryPage />} />
              <Route path="/product/:id" element={<ProductDetailsPage />} />
              <Route path="/deals/:priceId" element={<PriceDealsPage />} />
              <Route path="/search" element={<SearchResultsPage />} />
              <Route path="/wishlist" element={<WishlistPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </WishlistProvider>
    </AuthProvider>
  );
}

export default App;
