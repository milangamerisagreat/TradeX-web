import { Link } from 'react-router-dom';
import { LineChart, ShieldCheck, Wallet, Calculator, Bell, ListOrdered } from 'lucide-react';

const FEATURES = [
  [ListOrdered, 'Four order types', 'Market, limit, stop-loss and stop-loss market, in delivery or intraday mode.'],
  [Wallet, 'Virtual wallet with a real ledger', 'Every credit and debit is recorded. Balances can never go negative.'],
  [LineChart, 'Portfolio analytics', 'Holdings, intraday positions, realised and unrealised profit, sector allocation.'],
  [Bell, 'Price alerts', 'Set a target and get notified in the app the moment it is reached.'],
  [Calculator, 'Twelve calculators', 'SIP, lumpsum, CAGR, XIRR, brokerage, margin, options payoff and more.'],
  [ShieldCheck, 'Safe by design', 'Practise with simulated money. No real orders are ever placed.'],
];

export default function Landing() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-2 md:py-20">
        <div className="flex flex-col justify-center">
          <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">Learn to trade the Indian market without risking a rupee.</h1>
          <p className="mt-4 max-w-md text-slate-600 dark:text-slate-400">TradeX gives you virtual funds, a full trading screen and a portfolio that behaves like the real thing, so you can practise before you invest.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/register" className="btn-primary px-6 py-3">Start with ₹1,00,000 virtual cash</Link>
            <Link to="/login" className="btn-ghost px-6 py-3">I already have an account</Link>
          </div>
          <p className="mt-3 text-xs text-slate-500">Demo prices are simulated and are clearly labelled in the app.</p>
        </div>

        {/* A static preview of the order ticket (illustrative values, not a live quote) */}
        <div className="card self-center p-5" aria-label="Order ticket preview">
          <div className="mb-3 flex items-center justify-between">
            <div><p className="font-extrabold">SAMPLE STOCK</p><p className="text-xs text-slate-500">Illustration only</p></div>
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">DEMO</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm font-bold">
            <span className="rounded-lg bg-profit py-2 text-center text-white">Buy</span>
            <span className="rounded-lg bg-slate-100 py-2 text-center text-slate-500 dark:bg-night-line">Sell</span>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            {[['Order type', 'Limit'], ['Product', 'Delivery (CNC)'], ['Quantity', '10'], ['Brokerage + taxes', 'Shown before you confirm']].map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-slate-100 pb-2 dark:border-night-line"><dt className="text-slate-500">{k}</dt><dd className="font-semibold">{v}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <h2 className="mb-6 text-2xl font-extrabold">What you can do</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([Icon, title, text]) => (
            <div key={title} className="card p-5">
              <Icon className="mb-3 h-5 w-5 text-brand" />
              <h3 className="font-bold">{title}</h3>
              <p className="mt-1 text-sm text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
