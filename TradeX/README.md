# TradeX: Paper-Trading Platform for Indian Markets

A full-stack stock market **paper-trading** web app inspired by the experience of platforms like Angel One, with its own branding and code.
You get virtual money, a live-updating (simulated) market, order placement, a portfolio, watchlists, alerts, calculators and an admin panel.

> **Important:** TradeX does **not** place real orders and does **not** hold real money. All funds are virtual.
> Prices are **simulated demo data** (labelled `DEMO` in the UI) unless you connect a real market-data provider.
> Nothing here is investment advice.

**Stack:** React + Vite + Tailwind CSS + Redux Toolkit + Recharts (client) · Node.js + Express + Prisma + PostgreSQL + Socket.IO (server) · JavaScript ES Modules only.

---

## 0. The two-part plan

| | **Part 1 (this bundle)** | **Part 2 (after you get a broker licence or partnership)** |
|---|---|---|
| Goal | Complete website as a **paper-trading / education** product | Turn on real, licensed trading |
| Money & orders | Virtual only, simulated matching | Real funds and orders through the licensed broker |
| Licence info | **Placeholders** (`BROKER_*` in `server/.env`, footer, `/legal` page) | Real registration details appear automatically |
| Switch | `BROKER_MODE=paper` | `BROKER_MODE=live` (server refuses to start unless licence + broker keys are real) |

Full breakdown, remaining Part 1 work, the licence/business track, Part 2 workstreams, database additions and the cutover checklist: **[docs/PART-1-AND-PART-2.md](docs/PART-1-AND-PART-2.md)**.

Where the licence placeholders live: `server/.env.example` (BROKER_* block) · `GET /api/v1/config/public` · `client/src/components/LicenceNotice.jsx` (footer and in-app ribbon) · `client/src/pages/Legal.jsx` (`/legal`) · `server/src/services/broker/` (paper broker active, live broker template).

---

## 1. Quick start (about 10 minutes)

### Prerequisites
- Node.js 18.18+ (20 or 22 LTS recommended) and npm
- PostgreSQL 14+ running locally (or a hosted database URL)

### Steps

```bash
# 0) create an empty database (once)
psql -U postgres -c "CREATE DATABASE tradex;"

# 1) install everything
npm run install:all            # or: cd server && npm install ; cd ../client && npm install

# 2) configure the server
cd server
cp .env.example .env           # Windows: copy .env.example .env
#    open .env and replace every <<PLACEHOLDER>> (see section 3)

# 3) create tables, safety constraints and demo data
npx prisma migrate dev --name init
npx prisma db execute --file prisma/extras/wallet_constraints.sql --schema prisma/schema.prisma   # run ONCE
npm run seed

# 4) start the API  (http://localhost:5000)
npm run dev

# 5) in a second terminal: start the website (http://localhost:5173)
cd client
cp .env.example .env
npm run dev
```

Open **http://localhost:5173**.

### Demo accounts (created by the seed; change these before any public deployment)
| Role | Email | Password |
|---|---|---|
| Investor | `demo@tradex.local` | `Demo@12345` |
| Super admin | `admin@tradex.local` | `Admin@12345` |

New accounts you register receive ₹1,00,000 of virtual funds (`SIGNUP_VIRTUAL_FUNDS`).

---

## 2. How to use the website

1. **Sign in** (or register). The top bar shows your *available simulated funds*, a live index ticker, notifications and a theme toggle.
2. **Dashboard**: indices, portfolio value, today's profit/loss, allocation chart, top gainers/losers, sector performance, recent transactions and quick actions.
3. **Market**: indices, gainers, losers, most active, and sector performance chart.
4. **Stocks**: search by name or symbol, filter by sector/exchange/price, sort, or use the preset tabs (Trending, Top gainers, Top losers, Most traded, Recently added).
5. **Stock detail**: live price, interactive chart (1D to MAX), key statistics, related stocks. From here you can **trade**, **add to a watchlist**, or **set a price alert**.
6. **Place an order** (order panel):
   - **Buy / Sell**, **Product**: *Delivery (CNC)* keeps shares as holdings; *Intraday (MIS)* creates a same-day position that is closed automatically at 15:15 IST when real market hours are enforced.
   - **Order types**: *Market* (fills now), *Limit* (fills when the price reaches yours), *Stop-loss* (trigger + limit), *Stop-loss market* (trigger only).
   - You see an **estimate of value, brokerage, taxes and funds required** before confirming, then a confirmation dialog.
7. **Orders**: tabs for Open / Executed / Cancelled / Rejected. Modify or cancel open orders. Click a stock symbol to open **order details** with its trades.
8. **Portfolio**: *Holdings* (average price, P&L, today's change), *Positions* (intraday), *Analytics* (performance history, sector allocation, P&L by stock).
9. **Funds**: add or withdraw virtual money, see wallet balance / used margin / available margin, browse the **ledger**, generate a **statement** for a date range and download it as CSV.
10. **Watchlists**: create several, rename, delete, add/remove stocks, move stocks between lists, mark favourites. Prices update live.
11. **Notifications**: order and price-alert notifications arrive instantly; manage your alerts and preferences here.
12. **News**: stays empty until an admin adds articles or syncs from a news API (the app never invents news).
13. **Calculators**: SIP, Lumpsum, Brokerage, Compound interest, CAGR, XIRR, Stock average, Profit/Loss, Dividend, Margin, Options payoff, Retirement.
14. **Profile**: change name/password, verify email, switch theme, see login history and end other sessions.
15. **Admin** (admin accounts only): overview stats, user management (status, roles), stock management (add/edit/activate/delete), all orders, news management, audit log and an intraday square-off button.

### Good first experiment
1. Open **Stocks**, click `TCS`, choose **Buy**, *Delivery*, *Market*, quantity 2, review, place.
2. Go to **Portfolio** to see the holding, **Funds** to see the ledger rows (trade + charges), **Orders** for the executed order.
3. Back on the stock, place a **Limit buy** below the current price and watch it sit in *Open orders* until the simulated price reaches it.

---

## 3. Environment variables and API-key placeholders

All server settings live in `server/.env` (template: `server/.env.example`). Values written as `<<PLACEHOLDER...>>` are **yours to fill in**. The server refuses to start if the database URL or JWT secrets are still placeholders.

| Variable | Required? | Used in | Notes |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | Prisma | `postgresql://USER:PASSWORD@localhost:5432/tradex?schema=public` |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | **Yes** | `server/src/utils/tokens.js` | Long random strings. Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_URL` | Yes | CORS, Socket.IO | Default `http://localhost:5173` |
| `MARKET_DATA_PROVIDER` | No | `services/providers/index.js` | `demo` (default) or `real` |
| `MARKET_DATA_API_KEY`, `MARKET_DATA_BASE_URL` | Only for `real` | **`server/src/services/providers/realProvider.js`** | Placeholders. You must also adapt `buildUrl()` and `mapResponse()` in that file to your provider |
| `NEWS_API_KEY`, `NEWS_API_BASE_URL` | Optional | **`server/src/services/news.js`** | Used by *Admin → News → Sync from news API* |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Optional | **`server/src/services/email.js`** | Leave `SMTP_HOST` empty in development: verification/reset codes are printed in the **server terminal** |
| `DEMO_IGNORE_MARKET_HOURS` | No | `utils/time.js` | `true` lets you trade at any time. Set `false` to enforce Mon-Fri 09:15-15:30 IST |
| `MARKET_POLL_INTERVAL_MS` | No | providers | Price tick interval (default 3000) |
| `SIGNUP_VIRTUAL_FUNDS`, `MAX_DEPOSIT_PER_TXN` | No | wallet | Virtual money limits |
| `BROKER_MODE` | No | `config/env.js`, `services/broker/index.js` | `paper` (default) or `live` (Part 2) |
| `BROKER_COMPANY_NAME`, `BROKER_SEBI_REG_NO`, `BROKER_EXCHANGE_MEMBER_CODES`, `BROKER_GRIEVANCE_EMAIL`, `BROKER_COMPLIANCE_EMAIL` | Part 2 | `controllers/config.js` (public config), footer, `/legal` | Placeholders now. Shown to users only once real values are set |
| `BROKER_API_KEY`, `BROKER_API_SECRET`, `BROKER_BASE_URL` | Part 2 | **`server/src/services/broker/liveBroker.js`** | Your licensed broker's API credentials |
| `KYC_PROVIDER_API_KEY`, `PAYMENT_GATEWAY_KEY`, `PAYMENT_GATEWAY_SECRET` | Part 2 | not read yet | Reserved names for KYC and payments |

Client (`client/.env`): only `VITE_API_URL` and `VITE_SOCKET_URL`. **Never put secrets in client env files**; anything prefixed `VITE_` is visible in the browser.

**Before choosing a market-data or news provider**, check its *current* pricing, rate limits, licensing and whether it covers NSE/BSE. Indian exchange data is often restricted or paid. Do not scrape sites that forbid it.

---

## 4. What works today vs. what is coming

### Implemented in this bundle
| Area | Details |
|---|---|
| **Auth & users** | Register, login, logout, access + rotating refresh tokens (HTTP-only cookie, reuse detection), forgot/reset password with 6-digit code, email verification code, change password, login history & active sessions, roles (USER / ADMIN / SUPER_ADMIN), protected routes, rate limiting |
| **Market** | Index ticker, gainers/losers/most active, sector performance, live prices over Socket.IO (demo simulator), market status |
| **Stock explorer & detail** | Search, sector/exchange/price filters, sorting, presets, pagination, detail page with statistics, area chart (1D/1W/1M/3M/6M/1Y/5Y/MAX), related stocks |
| **Watchlists** | Multiple lists, rename/delete, add/remove/move, favourites, live prices, average performance |
| **Trading (paper)** | Market / Limit / SL / SL-M; CNC & MIS; charge estimate; confirmation; modify & cancel; open/executed/cancelled/rejected history; order details with trades; background matching engine; intraday auto square-off |
| **Wallet** | Ledger-based virtual wallet, used/available margin, deposit/withdraw, history with filter, statement + CSV export, optimistic locking, DB CHECK constraints |
| **Portfolio** | Holdings, intraday positions, average price (weighted), realised & unrealised P&L, today's P&L, allocation charts, performance history |
| **Alerts & notifications** | Price alerts, order notifications, real-time delivery, read/unread, history, preferences |
| **News** | Listing, search, categories, details, bookmarks, admin manual entry, admin sync from external API |
| **Calculators** | 12 calculators with working formulas |
| **Admin** | Overview stats, users (search/filter/status/role), stocks CRUD, orders monitor, news management, audit log |
| **UX** | Light/dark theme, responsive layout, loading/error/empty states, toasts, DEMO badges, "simulated funds" banners |

### Not built yet (upcoming)
| Feature | State |
|---|---|
| **Mutual funds** (discovery, NAV, SIP/lumpsum simulation, MF portfolio) | Database models exist; no API or pages yet |
| **IPO marketplace** (listings, simulated applications) | Database models exist; no API or pages yet |
| **Derivatives** (futures, option chain, Greeks, strategy builder) | `OptionContract` model exists; no API or pages yet. The *Options payoff* calculator already works |
| **Everything in Part 2**: live broker adapter, KYC, real payments, licensed market data, risk management, real holdings and settlement, compliance reporting | Only the switch and templates exist (`services/broker/`). See `docs/PART-1-AND-PART-2.md` |
| **Real market-data integration** | Provider interface and template ready (`realProvider.js`); you must pick a provider and map its response |
| **Candlestick charts** | Charts are area/line today. Candlesticks need a custom Recharts shape or another library |
| **Profile photo upload** (Multer), OTP login (2FA) | Not implemented. `LOGIN_OTP` enum is reserved |
| **Admin: announcements, IPO/MF content, platform settings, maintenance mode** | Not implemented. Models (`Announcement`, `PlatformSettings`) exist |
| **Exchange holidays** | Market hours are checked, holidays are not |
| **Short selling, leverage (MIS margin), partial fills, GTT orders** | Not implemented. MIS runs at 1x and can only close a long position |
| **Per-stock company news, analyst ratings, financial statements** | Not included (no real data source; analyst ratings are intentionally hidden) |
| **Automated test coverage** | Only unit tests for charges, order rules and formatting. API (Supertest) and UI (Testing Library) tests are still to write |
| **Deployment assets** | No Dockerfile / CI yet (see section 8 for guidance) |
| **BSE listings in the seed** | Schema supports BSE; seed creates NSE stocks only |

---

## 5. Project structure

```
TradeX/
├── README.md  requirements.txt  package.json  .gitignore
├── server/
│   ├── .env.example
│   ├── prisma/
│   │   ├── schema.prisma          # 34 models + 20 enums, Decimal money, indexes
│   │   ├── seed.js                # exchanges, sectors, 25 DEMO stocks + history, users
│   │   └── extras/wallet_constraints.sql
│   ├── tests/                     # Vitest unit tests
│   └── src/
│       ├── app.js  server.js
│       ├── config/                # env, prisma client, charge rates
│       ├── routes/  controllers/  # thin HTTP layer
│       ├── services/              # business logic (auth, order engine, wallet, portfolio, ...)
│       │   └── providers/         # demoProvider (simulator) + realProvider (template)
│       ├── jobs/marketFeed.js     # price ticks -> DB -> sockets -> order matching -> alerts
│       ├── middleware/  validators/  sockets/  utils/
└── client/
    ├── .env.example  vite.config.js  tailwind.config.js
    └── src/
        ├── pages/ (+ admin/)  components/  layouts/  routes/
        ├── redux/  services/  hooks/  utils/
```

### How a trade flows (useful for learning)
`OrderPanel` → `POST /orders` → **validate (zod)** → `order.service.placeOrder` → reserve funds (wallet, optimistic lock) → create `OPEN` order → try to fill. A fill is **one database transaction**: claim the order, move wallet money + ledger rows, update holding/position, write the trade. The market feed (`jobs/marketFeed.js`) re-tests resting orders on every price tick.

### Money safety rules used
Decimal arithmetic only · append-only ledger · never-negative balance (service check + optimistic lock + DB CHECK) · idempotency keys against double clicks · every fill in a single transaction.

---

## 6. API overview (`/api/v1`)

Standard success shape `{ success: true, data }`; errors `{ success: false, error: { code, message, details? } }`. Authenticated routes need `Authorization: Bearer <accessToken>`.

| Group | Endpoints |
|---|---|
| Auth | `POST /auth/register · /login · /refresh · /logout · /forgot-password · /reset-password · /verify-email · /resend-otp` |
| Me | `GET/PATCH /users/me` · `POST /users/me/change-password` · `GET /users/me/sessions` · `DELETE /users/me/sessions/:id` |
| Market | `GET /market/status · /indices · /sectors · /gainers · /losers · /most-active` |
| Stocks | `GET /stocks` (filters) · `/stocks/:id` · `/stocks/:id/chart?range=` · `/stocks/:id/related` · `/sectors` |
| Watchlists | `GET/POST /watchlists` · `PATCH/DELETE /watchlists/:id` · `POST /watchlists/:id/items` · `DELETE /watchlists/:id/items/:stockId` · `POST /watchlists/items/:id/move` · `PATCH /watchlists/items/:id/favorite` |
| Orders | `POST /orders` · `POST /orders/estimate` · `GET /orders?status=` · `GET/PATCH/DELETE /orders/:id` |
| Portfolio | `GET /portfolio/summary · /holdings · /positions · /performance?range=` |
| Wallet | `GET /wallet` · `POST /wallet/deposit · /withdraw` · `GET /wallet/transactions · /statement` |
| Alerts / notifications | `GET/POST /alerts` · `DELETE /alerts/:id` · `GET /notifications` · `PATCH /notifications/:id/read` · `POST /notifications/read-all` · `GET/PUT /notifications/preferences` |
| News | `GET /news` · `/news/:id` · `/news/bookmarks` · `POST /news/:id/bookmark` |
| Admin | `/admin/overview · /users · /stocks · /orders · /audit-logs · /news` · `POST /admin/square-off` · `POST /admin/news/sync` |

Socket.IO events (connect with `auth: { token }`): `price:batch`, `order:update`, `notification:new`, `alert:triggered`.

---

## 7. Scripts

| Where | Command | Purpose |
|---|---|---|
| root | `npm run install:all` | install server + client packages |
| root | `npm run db:migrate / db:constraints / db:seed` | database helpers |
| server | `npm run dev` / `start` | run API (watch mode / plain) |
| server | `npx prisma studio` | browse the database in a GUI |
| server | `npm test` | Vitest unit tests |
| client | `npm run dev` / `build` / `preview` | dev server / production build |
| client | `npm test` | Vitest tests |

---

## 8. Deployment notes (outline)

1. Create a hosted PostgreSQL database; set `DATABASE_URL`; run `npx prisma migrate deploy`, then the constraints SQL.
2. Do **not** run the demo seed with the default passwords in production. Create your own admin and change the seed passwords.
3. Deploy `server/` to a Node host (set `NODE_ENV=production`, `CLIENT_URL` to your site's exact origin, strong JWT secrets). In production the refresh cookie is `Secure` + `SameSite=None`, so serve both sites over HTTPS.
4. Build the client with `npm run build` (set `VITE_API_URL` / `VITE_SOCKET_URL` first) and host `client/dist` on any static host.
5. A WebSocket-capable host is required for live prices. If you run several server instances, the price feed and matching engine must run on **one** instance only (or be moved to a separate worker).

---

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| Server exits: "missing or still placeholders" | Edit `server/.env`: set `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` |
| `P1001 Can't reach database` | PostgreSQL is not running, or the host/port/password in `DATABASE_URL` is wrong |
| `Cannot find module '.prisma/client'` | Run `npx prisma generate` in `server/` |
| `bcrypt` fails to install on Windows | Use an LTS Node version (prebuilt binaries), or install the "Desktop development with C++" build tools |
| Login works but you are signed out on refresh | `CLIENT_URL` must exactly match the browser origin (including port); the client must call the API on `localhost` if the site runs on `localhost` |
| Prices are not moving | Run the seed first. If `DEMO_IGNORE_MARKET_HOURS=false`, prices only move during market hours |
| Order says "Market is closed" | Set `DEMO_IGNORE_MARKET_HOURS=true` in `server/.env` and restart |
| Verification / reset code never arrives | In development it is printed in the **server terminal**, not emailed |
| Cannot delete a stock | It has orders or holdings. Deactivate it instead |
| Constraint SQL says "already exists" | It only needs to run once |

---

## 10. Honest notes on verification

This bundle was assembled in an environment **without internet access**, so `npm install`, `prisma migrate` and a live PostgreSQL run were **not** performed there. What was verified: every server and client file parses and bundles with no unresolved imports; the 12 calculators were executed with their default inputs and the results cross-checked by hand; formatting helpers were executed. Expect that the *first* real run may surface small integration issues (for example a package version or a Prisma query detail). If something fails, copy the error message and fix or ask for help; the structure is intentionally small and readable to make that easy.

Charges and tax rates in `server/src/config/charges.js` are **illustrative approximations** for simulation. Verify against current regulations before using them for anything beyond practice.

## 11. Suggested next steps (roadmap order)
1. Get the app running locally and place a few orders end to end.
2. Add Supertest API tests for auth and the order engine (the highest-risk code).
3. Build Mutual Funds and IPO modules (models already exist).
4. Add derivatives (option chain, Greeks) using the existing `OptionContract` model.
5. Pick a real data provider, implement `realProvider.js`, and switch `MARKET_DATA_PROVIDER=real`.
6. Admin settings (maintenance mode, holidays), profile photo upload, OTP login.
7. Deployment (Docker, CI) and a security review.
