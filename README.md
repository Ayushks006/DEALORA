# DEALORA — Curated Discount Discovery Platform

DEALORA aggregates discounted products across Flipkart, Myntra, and Alibaba, pairing a Warm Apricot Editorial React frontend with a FastAPI + SQLAlchemy 2.0 backend.

---

## Architecture

```text
DEALORA/
├── src/                        # React 19 + TypeScript + Tailwind CSS v4 + Vite 6
│   ├── components/             # Warm Apricot Editorial UI, 3D Hero, Search, Filters, Navbar
│   ├── pages/                  # Landing, Home, Categories, Price Deals, Product Details, Search, Wishlist
│   ├── hooks/                  # useAuth, useWishlist, useProductFilters, useCountdown
│   ├── services/               # apiClient, backendApi, authService, wishlistService, productMapper
│   ├── data/                   # Curated Top 4 Featured Deals & controlled demo fallback catalog
│   └── utils/                  # ₹999 browsing limit, eligibility & direct-URL verification
├── discount_platform/          # FastAPI Backend
│   ├── app/api/routes/         # /products, /search, /auth, /users, /admin
│   ├── app/bots/               # Flipkart, Myntra, Alibaba collectors + orchestrator
│   ├── app/core/               # Settings, Supabase Auth client, logging
│   ├── app/db/                 # SQLAlchemy 2.0 session (SQLite dev / Supabase PostgreSQL), repositories
│   ├── app/engine/             # Deterministic weighted DealScorer, Categorizer, Jaccard Deduplicator
│   ├── app/models/             # 10 relational ORM models (users, products, deals, wishlists, etc.)
│   ├── alembic/                # Database migrations
│   ├── scripts/seed_demo.py    # Demo product seeder
│   └── tests/                  # Pytest unit & integration suite
├── .env.example                # Frontend environment template (VITE_API_BASE_URL)
├── start-dealora.ps1           # Windows 11 dual-service startup script
└── package.json
```

---

## Windows 11 Setup & Startup

### 1. Frontend Setup
```powershell
npm install
copy .env.example .env
```
`.env` sets `VITE_API_BASE_URL=http://localhost:8000`.

### 2. Backend Setup
```powershell
cd discount_platform
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env
```

### 3. Database Initialization & Demo Seeding
By default in development (`DATABASE_URL` empty), the backend uses local SQLite at `discount_platform/data/discount_platform.db`.
```powershell
cd discount_platform
.\.venv\Scripts\python.exe -m scripts.seed_demo
```
For **Supabase PostgreSQL**, set `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `discount_platform/.env`, then run `.\.venv\Scripts\alembic.exe upgrade head`.

### 4. Run Both Services
Use the provided Windows 11 launcher from the project root:
```powershell
.\start-dealora.ps1
```
Or run them manually in two terminals:
- **Backend**: `cd discount_platform; .\.venv\Scripts\python.exe -m app.main` (`http://localhost:8000`, Swagger UI at `/docs`)
- **Frontend**: `npm run dev` (`http://localhost:5173`)

---

## Health Check & Verification

- **Backend Health**: `GET http://localhost:8000/admin/health` → returns `{"status":"ok","db":"ok","active_products":...}`.
- **Frontend Production Build**: `npm run build`
- **Backend Tests**:
  ```powershell
  cd discount_platform
  .\.venv\Scripts\python.exe -m pytest tests/test_bots.py tests/test_deduplicator.py tests/test_scorer.py -v
  ```

---

## Troubleshooting

- **Backend shows "Backend unavailable" in UI**: Confirm FastAPI is running on port `8000` and `VITE_API_BASE_URL` matches. The frontend will safely display a connection banner and controlled demo fallback.
- **Sign In / Sign Up returns `503 Supabase Auth is not configured`**: Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `discount_platform/.env` and restart FastAPI.
- **Flipkart / Alibaba collectors return 0 products**: Those collectors require `FLIPKART_API_KEY` + `FLIPKART_AFFILIATE_ID` and `ALIBABA_APP_KEY` + `ALIBABA_APP_SECRET` in `discount_platform/.env`.
- **Production startup error on `APP_SECRET_KEY`**: When `APP_ENV=production`, `APP_SECRET_KEY` must be at least 16 characters and not a default placeholder.
