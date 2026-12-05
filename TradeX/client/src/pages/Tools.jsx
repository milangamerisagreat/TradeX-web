import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '../components/ui.jsx';
import { inr, num } from '../utils/format.js';

/* Every calculator is described by data: fields + a compute() function that returns
 *   { results: [{ label, value }], chart?: { data, xKey, yKey, type } }   or   { error: 'message' }
 * The <Calculator> component below renders any of them, so adding a new one is just adding an object. */

const p = (v) => Number(v);
const pos = (...vs) => vs.every((v) => Number.isFinite(v) && v > 0);
const R = (label, value) => ({ label, value });

// Illustrative charges, same rates as server/src/config/charges.js (verify real rates before relying on them).
function charges(side, product, turnover) {
  const brokerage = Math.min(turnover * 0.0003, 20);
  const stt = product === 'CNC' ? turnover * 0.001 : side === 'SELL' ? turnover * 0.00025 : 0;
  const exch = turnover * 0.0000297, sebi = turnover * 0.000001;
  const gst = (brokerage + exch + sebi) * 0.18;
  const stamp = side === 'BUY' ? turnover * (product === 'CNC' ? 0.00015 : 0.00003) : 0;
  return { brokerage, taxes: stt + exch + sebi + gst + stamp };
}

function xirr(flows) {
  const t0 = flows[0].d;
  const f = (r) => flows.reduce((s, x) => s + x.a / (1 + r) ** ((x.d - t0) / (365 * 86400000)), 0);
  let lo = -0.99, hi = 10;
  if (f(lo) * f(hi) > 0) return null;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; }
  return (lo + hi) / 2;
}

const CALCS = [
  { id: 'sip', title: 'SIP calculator', fields: [['monthly', 'Monthly investment (₹)', 5000], ['rate', 'Expected return (% p.a.)', 12], ['years', 'Years', 10]],
    compute: (v) => {
      const P = p(v.monthly), r = p(v.rate), y = p(v.years);
      if (!pos(P, y) || !(r >= 0)) return { error: 'Enter positive values' };
      const i = r / 1200, N = y * 12;
      const fv = i === 0 ? P * N : P * (((1 + i) ** N - 1) / i) * (1 + i);
      const data = Array.from({ length: Math.ceil(y) }, (_, k) => { const n = (k + 1) * 12; return { year: `Y${k + 1}`, invested: P * n, value: i === 0 ? P * n : P * (((1 + i) ** n - 1) / i) * (1 + i) }; });
      return { results: [R('Invested', inr(P * N)), R('Estimated returns', inr(fv - P * N)), R('Future value', inr(fv))], chart: { data, xKey: 'year', lines: ['invested', 'value'] } };
    } },
  { id: 'lumpsum', title: 'Lumpsum calculator', fields: [['amount', 'Investment (₹)', 100000], ['rate', 'Expected return (% p.a.)', 12], ['years', 'Years', 10]],
    compute: (v) => {
      const P = p(v.amount), r = p(v.rate), y = p(v.years);
      if (!pos(P, y) || !(r >= 0)) return { error: 'Enter positive values' };
      const fv = P * (1 + r / 100) ** y;
      return { results: [R('Invested', inr(P)), R('Estimated returns', inr(fv - P)), R('Future value', inr(fv))] };
    } },
  { id: 'brokerage', title: 'Brokerage calculator', fields: [['buy', 'Buy price (₹)', 100], ['sell', 'Sell price (₹)', 105], ['qty', 'Quantity', 100], ['product', 'Product', 'CNC', ['CNC', 'MIS']]],
    compute: (v) => {
      const b = p(v.buy), s = p(v.sell), q = p(v.qty);
      if (!pos(b, s, q)) return { error: 'Enter positive values' };
      const buy = charges('BUY', v.product, b * q), sell = charges('SELL', v.product, s * q);
      const total = buy.brokerage + buy.taxes + sell.brokerage + sell.taxes;
      const gross = (s - b) * q;
      return { results: [R('Buy turnover', inr(b * q)), R('Sell turnover', inr(s * q)), R('Brokerage (both sides)', inr(buy.brokerage + sell.brokerage)), R('Taxes & statutory', inr(buy.taxes + sell.taxes)), R('Total charges', inr(total)), R('Gross P&L', inr(gross)), R('Net P&L after charges', inr(gross - total))], note: 'Illustrative paper-trading rates. Real brokers differ.' };
    } },
  { id: 'compound', title: 'Compound interest', fields: [['principal', 'Principal (₹)', 100000], ['rate', 'Interest rate (% p.a.)', 7], ['years', 'Years', 5], ['freq', 'Compounded', 4, [['1', 'Yearly'], ['2', 'Half-yearly'], ['4', 'Quarterly'], ['12', 'Monthly']]]],
    compute: (v) => {
      const P = p(v.principal), r = p(v.rate), y = p(v.years), k = p(v.freq);
      if (!pos(P, y, k) || !(r >= 0)) return { error: 'Enter positive values' };
      const A = P * (1 + r / (100 * k)) ** (k * y);
      return { results: [R('Principal', inr(P)), R('Interest earned', inr(A - P)), R('Maturity amount', inr(A))] };
    } },
  { id: 'cagr', title: 'CAGR calculator', fields: [['start', 'Beginning value (₹)', 100000], ['end', 'Ending value (₹)', 250000], ['years', 'Years', 5]],
    compute: (v) => {
      const a = p(v.start), b = p(v.end), y = p(v.years);
      if (!pos(a, b, y)) return { error: 'Enter positive values' };
      return { results: [R('CAGR', `${num(((b / a) ** (1 / y) - 1) * 100)}%`), R('Absolute return', `${num(((b - a) / a) * 100)}%`)] };
    } },
  { id: 'xirr', title: 'XIRR calculator', textarea: ['flows', 'Cash flows, one per line: date, amount (investments negative, final value positive)', '2023-01-01, -10000\n2023-07-01, -10000\n2025-01-01, 24500'],
    compute: (v) => {
      const flows = v.flows.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [d, a] = l.split(','); return { d: new Date(d?.trim()), a: Number(a) }; });
      if (flows.length < 2 || flows.some((f) => Number.isNaN(f.d.getTime()) || !Number.isFinite(f.a))) return { error: 'Use lines like 2024-01-31, -5000' };
      if (!flows.some((f) => f.a < 0) || !flows.some((f) => f.a > 0)) return { error: 'Need at least one negative and one positive amount' };
      flows.sort((a, b) => a.d - b.d);
      const r = xirr(flows);
      return r === null ? { error: 'Could not find a rate for these cash flows' } : { results: [R('XIRR', `${num(r * 100)}% p.a.`)] };
    } },
  { id: 'average', title: 'Stock average calculator', textarea: ['lots', 'Purchases, one per line: quantity, price', '10, 100\n20, 90\n5, 120'],
    compute: (v) => {
      const rows = v.lots.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split(',').map(Number));
      if (!rows.length || rows.some((r) => r.length < 2 || !pos(r[0], r[1]))) return { error: 'Use lines like 10, 100 (quantity, price)' };
      const qty = rows.reduce((s, r) => s + r[0], 0), cost = rows.reduce((s, r) => s + r[0] * r[1], 0);
      return { results: [R('Total quantity', num(qty, 0)), R('Total invested', inr(cost)), R('Average price', inr(cost / qty))] };
    } },
  { id: 'pnl', title: 'Profit / loss calculator', fields: [['buy', 'Buy price (₹)', 100], ['sell', 'Sell price (₹)', 112], ['qty', 'Quantity', 50], ['fees', 'Total charges (₹)', 0]],
    compute: (v) => {
      const b = p(v.buy), s = p(v.sell), q = p(v.qty), f = p(v.fees) || 0;
      if (!pos(b, s, q) || f < 0) return { error: 'Enter positive values' };
      const pnl = (s - b) * q - f;
      return { results: [R('Invested', inr(b * q)), R('Sale value', inr(s * q)), R('Net profit / loss', inr(pnl)), R('Return', `${num((pnl / (b * q)) * 100)}%`)] };
    } },
  { id: 'dividend', title: 'Dividend calculator', fields: [['shares', 'Shares held', 100], ['dps', 'Dividend per share (₹)', 5], ['price', 'Current share price (₹)', 250]],
    compute: (v) => {
      const s = p(v.shares), d = p(v.dps), pr = p(v.price);
      if (!pos(s, d, pr)) return { error: 'Enter positive values' };
      return { results: [R('Dividend income', inr(s * d)), R('Dividend yield', `${num((d / pr) * 100)}%`), R('Investment value', inr(s * pr))] };
    } },
  { id: 'margin', title: 'Margin calculator', fields: [['price', 'Price (₹)', 500], ['qty', 'Quantity', 100], ['lev', 'Leverage (x)', 5]],
    compute: (v) => {
      const pr = p(v.price), q = p(v.qty), l = p(v.lev);
      if (!pos(pr, q, l)) return { error: 'Enter positive values' };
      return { results: [R('Trade value', inr(pr * q)), R('Margin required', inr((pr * q) / l)), R('Funds borrowed', inr(pr * q - (pr * q) / l))], note: 'General calculator. TradeX paper trading currently runs MIS at 1x (no leverage).' };
    } },
  { id: 'payoff', title: 'Options payoff calculator', fields: [['type', 'Option', 'CALL', ['CALL', 'PUT']], ['pos', 'Position', 'LONG', ['LONG', 'SHORT']], ['strike', 'Strike price (₹)', 22000], ['premium', 'Premium (₹)', 150], ['lot', 'Quantity (lot size)', 50]],
    compute: (v) => {
      const K = p(v.strike), prem = p(v.premium), lot = p(v.lot);
      if (!pos(K, lot) || !(prem >= 0)) return { error: 'Enter positive values' };
      const sign = v.pos === 'LONG' ? 1 : -1;
      const payoff = (S) => sign * ((v.type === 'CALL' ? Math.max(S - K, 0) : Math.max(K - S, 0)) - prem) * lot;
      const data = Array.from({ length: 41 }, (_, i) => { const S = Math.round(K * (0.85 + i * 0.0075)); return { spot: S, pnl: Math.round(payoff(S)) }; });
      const be = v.type === 'CALL' ? K + prem : K - prem;
      const long = v.pos === 'LONG';
      return { results: [R('Break-even at expiry', inr(be)), R('Max loss', long ? inr(prem * lot) : v.type === 'CALL' ? 'Unlimited' : inr((K - prem) * lot)), R('Max profit', !long ? inr(prem * lot) : v.type === 'CALL' ? 'Unlimited' : inr((K - prem) * lot))], chart: { data, xKey: 'spot', lines: ['pnl'], zero: true } };
    } },
  { id: 'retirement', title: 'Retirement calculator', fields: [['age', 'Current age', 30], ['retire', 'Retirement age', 60], ['life', 'Life expectancy', 85], ['expense', 'Monthly expenses today (₹)', 50000], ['inflation', 'Inflation (% p.a.)', 6], ['pre', 'Return before retirement (% p.a.)', 12], ['post', 'Return after retirement (% p.a.)', 8]],
    compute: (v) => {
      const a = p(v.age), r = p(v.retire), L = p(v.life), e = p(v.expense), g = p(v.inflation) / 100, pre = p(v.pre) / 100, post = p(v.post) / 100;
      if (!(r > a && L > r) || !pos(e) || g < 0 || pre <= 0 || post <= 0) return { error: 'Check the ages and rates (retirement age must be after current age)' };
      const toRet = r - a, T = L - r;
      const annualAtRet = e * 12 * (1 + g) ** toRet;
      const corpus = post === g ? annualAtRet * T : (annualAtRet * (1 - ((1 + g) / (1 + post)) ** T)) / (post - g);
      const i = pre / 12, N = toRet * 12;
      const sip = (corpus * i) / (((1 + i) ** N - 1) * (1 + i));
      return { results: [R('Monthly expenses at retirement', inr(annualAtRet / 12)), R('Corpus needed at retirement', inr(corpus)), R('Monthly SIP required', inr(sip))], note: 'Simplified model for planning practice, not financial advice.' };
    } },
];

function Calculator({ calc }) {
  const initial = useMemo(() => Object.fromEntries([...(calc.fields ?? []).map(([k, , d]) => [k, String(d)]), ...(calc.textarea ? [[calc.textarea[0], calc.textarea[2]]] : [])]), [calc]);
  const [vals, setVals] = useState(initial);
  const out = useMemo(() => { try { return calc.compute(vals); } catch { return { error: 'Please check your inputs' }; } }, [vals, calc]);
  const set = (k, v) => setVals((s) => ({ ...s, [k]: v }));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title={calc.title}>
        <div className="space-y-3">
          {(calc.fields ?? []).map(([k, label, , options]) => (
            <div key={k}>
              <label className="label" htmlFor={`${calc.id}-${k}`}>{label}</label>
              {options ? (
                <select id={`${calc.id}-${k}`} className="input" value={vals[k]} onChange={(e) => set(k, e.target.value)}>
                  {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}
                </select>
              ) : <input id={`${calc.id}-${k}`} type="number" step="any" className="input" value={vals[k]} onChange={(e) => set(k, e.target.value)} />}
            </div>
          ))}
          {calc.textarea && (
            <div><label className="label" htmlFor={`${calc.id}-ta`}>{calc.textarea[1]}</label>
              <textarea id={`${calc.id}-ta`} rows={6} className="input font-mono" value={vals[calc.textarea[0]]} onChange={(e) => set(calc.textarea[0], e.target.value)} /></div>
          )}
        </div>
      </Card>
      <Card title="Result">
        {out.error ? <p role="alert" className="text-sm font-semibold text-loss">{out.error}</p> : (
          <>
            <dl className="space-y-2">{out.results.map((r) => <div key={r.label} className="flex justify-between border-b border-slate-100 pb-2 text-sm dark:border-night-line"><dt className="text-slate-500">{r.label}</dt><dd className="font-extrabold">{r.value}</dd></div>)}</dl>
            {out.note && <p className="mt-3 text-xs text-slate-500">{out.note}</p>}
            {out.chart && (
              <div className="mt-4 h-56"><ResponsiveContainer width="100%" height="100%">
                <LineChart data={out.chart.data}><CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" /><XAxis dataKey={out.chart.xKey} tick={{ fontSize: 10 }} /><YAxis width={70} tick={{ fontSize: 10 }} tickFormatter={(x) => num(x, 0)} /><Tooltip formatter={(x) => inr(x, 0)} />
                  {out.chart.zero && <ReferenceLine y={0} stroke="#64748B" />}
                  {out.chart.lines.map((l, i) => <Line key={l} dataKey={l} dot={false} strokeWidth={2} stroke={['#94A3B8', '#2563EB'][out.chart.lines.length === 1 ? 1 : i]} />)}</LineChart></ResponsiveContainer></div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

export default function Tools() {
  const [id, setId] = useState('sip');
  const calc = CALCS.find((c) => c.id === id);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Investment calculators</h1>
      <div className="flex flex-wrap gap-2">
        {CALCS.map((c) => <button key={c.id} onClick={() => setId(c.id)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${c.id === id ? 'bg-brand text-white' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-night-card dark:text-slate-300'}`}>{c.title.replace(' calculator', '')}</button>)}
      </div>
      <Calculator key={calc.id} calc={calc} />
      <p className="text-xs text-slate-500">Calculators give estimates for learning purposes. Market returns are not guaranteed.</p>
    </div>
  );
}
