# TradeX: Two-Part Plan

**Part 1:** the complete website, running as an educational **paper-trading** platform, with clearly marked **placeholders for broker licence details**.
**Part 2:** the update you make **after** you obtain broker registration or an approved broker partnership, switching real capabilities on.

One codebase, one switch: `BROKER_MODE=paper` (Part 1) or `BROKER_MODE=live` (Part 2). The server refuses to start in `live` mode unless the licence fields and broker API keys are real values, so live trading can never be turned on by accident.

> This document is a technical and planning guide, **not legal advice**. Securities regulation changes. Before relying on any regulatory statement below, confirm it with a SEBI-experienced lawyer or compliance consultant and with the exchange or broker you plan to work with.

---

## PART 1: Full website with licence placeholders

### 1.1 What is already built
See README section 4 ("Implemented"). In short: auth, dashboard, market, stock explorer/detail, watchlists, paper-trading engine (4 order types, CNC/MIS), virtual wallet ledger, portfolio, alerts/notifications, news, 12 calculators, admin panel, light/dark theme.

### 1.2 How the licence placeholders work in Part 1

| Place | What it does now | Where to change |
|---|---|---|
| `server/.env`: `BROKER_COMPANY_NAME`, `BROKER_SEBI_REG_NO`, `BROKER_EXCHANGE_MEMBER_CODES`, `BROKER_GRIEVANCE_EMAIL`, `BROKER_COMPLIANCE_EMAIL` | Placeholders (`<<PLACEHOLDER...>>`). Never shown to users while they are placeholders | `.env` (Part 2) |
| `GET /api/v1/config/public` | Returns trading mode, feature flags, and `licence: null` until real values exist | `server/src/controllers/config.js` |
| Footer on public pages and `/legal` page | Shows "Broker registration details: [PLACEHOLDER]" and an honest "not a registered broker" statement. Switches automatically to the real registration block once configured | `client/src/components/LicenceNotice.jsx` |
| "PRACTICE MODE" ribbon inside the app | Reminds users that money is virtual | `LicenceNotice.jsx` (`ModeRibbon`) |
| `/legal` page | Placeholder sections for risk disclosure, terms, privacy, grievance redressal (marked "to be written by your lawyer") | `client/src/pages/Legal.jsx` |
| `server/src/services/broker/` | `paperBroker` (active) and `liveBroker` (template, every method throws "not available yet") | Part 2 |
| `server/src/config/features.js` | Flags: `paperTrading: true`, everything real = `false` | Part 2 |
| `services/order.js` | `placeOrder`, `cancelOrder`, `modifyOrder` hand over to the live broker when `BROKER_MODE=live` | already wired |
| `jobs/marketFeed.js` | Simulator-only work (order matching, square-off) is skipped in live mode | already wired |

### 1.3 Remaining Part 1 work (all simulation-only, no licence needed)

| # | Item | Notes |
|---|---|---|
| 1 | Mutual funds module | Models exist. Build API + pages: discovery, filters, NAV history, SIP/lumpsum **simulation**, MF portfolio. Label demo data |
| 2 | IPO module | Models exist. Upcoming/open/closed/listed, details, **simulated** applications and history |
| 3 | Derivatives module | `OptionContract` exists. Option chain, Greeks (Black-Scholes), payoff + strategy builder using **sample data**, clearly labelled |
| 4 | Candlestick charts | Custom Recharts shape or a charting library |
| 5 | Admin completion | Announcements, IPO/MF content management, platform settings, maintenance mode, exchange holidays |
| 6 | Account extras | Profile photo upload (Multer), optional OTP login |
| 7 | Real *non-exchange* data (optional) | If a provider's terms allow it, delayed quotes can replace the simulator. Do not present them as exchange-grade real-time data |
| 8 | Legal copy | Replace the `/legal` placeholders with documents written or approved by your lawyer |
| 9 | Tests | Supertest for auth + orders + wallet; Testing Library for the order form and forms validation |
| 10 | Paper-mode deployment | Hosting, HTTPS, backups, monitoring (README section 8) |

### 1.4 Part 1 guardrails (keeps you on the right side of the line)
- Present the product as **practice / education**. Do not describe it as a broker, and do not show registration numbers you do not have.
- No real money in or out. Keep the "simulated funds" banners.
- Do not give personalised buy/sell recommendations. Advice and research services can have their own registration requirements; check before adding "recommendation" features.
- Do not copy another company's logo, assets or exact layout.
- Keep the `DEMO` badge on every simulated price, chart, fundamental and sample dataset.
- Check licence terms of any data, news or fonts you embed.

### 1.5 Part 1 definition of done
- [ ] Every page in the README feature table works against a real PostgreSQL database
- [ ] MF, IPO and derivatives modules exist and are labelled as simulations
- [ ] Admin panel complete (content, settings, maintenance mode)
- [ ] Tests pass for auth, order engine, wallet
- [ ] `/legal` text approved by a lawyer
- [ ] Deployed over HTTPS with strong secrets and changed demo passwords
- [ ] Licence placeholders visible in dev, no false registration claims anywhere

---

## Business track (runs in parallel; not a coding task)

Ways products like this are commonly set up in India (verify what is currently permitted and which fits you):

1. **Become a registered stock broker** with exchange membership (heaviest: capital, infrastructure, compliance, audits).
2. **Operate as an authorised person / partner of an existing registered broker** under that broker's agreement.
3. **Technology or API partnership**, where the licensed broker remains the regulated entity that holds client accounts and sends orders.

Other registrations may also matter depending on features: depository participant (for demat), mutual fund distribution, investment adviser or research analyst (if you give advice or research), payment-related approvals. **Ask a compliance professional which apply to your exact plan.** Timelines and costs vary widely, so do not plan a launch date until you have written confirmation from your chosen route.

Output of this track that the code needs: company legal name, registration number, exchange member codes (if any), grievance and compliance officer contacts, and the broker's API credentials. These map directly onto the `BROKER_*` variables.

---

## PART 2: Update after the licence

### 2.1 Workstreams

| # | Workstream | What to build | Main code touch-points |
|---|---|---|---|
| 1 | **Go-live switch & licence display** | Fill `BROKER_*`, set `BROKER_MODE=live`. Footer, `/legal` and `/config/public` show real registration automatically. Replace placeholder legal text with final documents | `.env`, `config/env.js`, `LicenceNotice.jsx`, `Legal.jsx` |
| 2 | **Live broker adapter** | Implement `placeOrder`, `cancelOrder`, `modifyOrder`, `syncOrderStatus`, `getFunds`, `getHoldings` against the broker's API. Map broker statuses to OPEN / EXECUTED / CANCELLED / REJECTED. Webhooks or polling for updates, idempotent retries, reconciliation of fills and charges | `services/broker/liveBroker.js`, `services/order.js` |
| 3 | **KYC & onboarding** | Identity and address verification through a KYC provider, bank-account verification, e-sign, nominee, risk profiling. **Block live trading until KYC is approved** | New models + `services/kyc.js`, onboarding pages |
| 4 | **Real funds** | Payment gateway / UPI for funding, verified bank payouts, reconciliation, rules for keeping client money separate. Keep the virtual wallet as a separate "practice account" | `services/wallet.js`, new `payment` service |
| 5 | **Licensed market data** | Real-time exchange data under the proper data agreement and display rules. Replace `demoProvider` with the real provider, remove DEMO labels only for genuinely live data | `providers/realProvider.js`, `marketFeed.js` |
| 6 | **Risk management (RMS)** | Margin and exposure limits, order-value and quantity limits, price-band and circuit checks, MIS leverage rules, auto square-off, a global kill switch | New `services/risk.js` called before every live order |
| 7 | **Holdings & settlement** | Real holdings from the depository participant, corporate actions, dividends, settlement cycle handling, contract notes, ledger and tax P&L reports | `services/portfolio.js`, new report generators |
| 8 | **Compliance & reporting** | Complete audit trails, record retention, surveillance alerts, grievance workflow, regulatory reporting, complaint tracking, data-protection obligations | `AuditLog`, new admin pages |
| 9 | **Security hardening** | Mandatory 2FA, device/session controls, PII encryption at rest, secrets manager, WAF, penetration test, backup/DR plan, monitoring and alerting | auth services, infra |
| 10 | **Mutual funds & IPO (real)** | Replace simulations with real order flows via the appropriate partner/exchange platforms (needs the matching registrations) | MF/IPO services |
| 11 | **Testing & rollout** | Broker sandbox tests, paper-vs-live parity tests, load tests, UAT, staged rollout (internal → small beta → public), rollback plan | tests, CI/CD |

### 2.2 Proposed database additions for Part 2 (do not add until Part 2 starts)

- `Order`: `mode` (PAPER/LIVE), `brokerOrderId`, `exchangeOrderId`, `exchangeStatus`, `rejectCode`, `sentAt`
- `BrokerAccount` (user ↔ broker client code, status)
- `KycRecord` (status, documents reference, verified-at, reviewer), `BankAccount` (verified flag), `Nominee`
- `PaymentOrder`, `Payout`, `Reconciliation`
- `ContractNote`, `ConsentLog` (terms and risk-disclosure acceptance with timestamp, IP, version)
- `RiskLimit` (per user/segment), `KillSwitchEvent`
- Wallet: split **practice** and **live** balances, never mix them in one ledger

### 2.3 Safe cutover sequence

1. Finish Part 1 and deploy it publicly in paper mode.
2. Get the licence or partnership in writing and receive sandbox credentials.
3. Build workstreams 2 to 6 against the **broker sandbox** with `BROKER_MODE=live` only on a staging server.
4. Run parity tests: the same orders in paper and sandbox must produce compatible results.
5. Compliance review, security review, final legal text.
6. Internal pilot with a few staff accounts and tiny real orders.
7. Small beta cohort with strict limits and the kill switch ready.
8. Public launch. Keep **practice mode** available as a separate account type.
9. Monitor reconciliation daily; keep a rollback path (`BROKER_MODE=paper` stops all live order routing).

### 2.4 Part 2 definition of done
- [ ] Licence/partnership documents in hand; `BROKER_*` values real; registration block visible on site
- [ ] Live broker adapter passes sandbox suite
- [ ] KYC enforced before live trading
- [ ] Real-money funding and payouts reconciled daily
- [ ] Licensed data feed in place
- [ ] Risk checks block bad orders before they reach the broker
- [ ] Security and compliance reviews signed off
- [ ] Staged rollout completed without unresolved reconciliation breaks
