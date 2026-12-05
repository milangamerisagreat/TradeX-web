import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AlertTriangle, CheckCircle2, Info, Loader2, X, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { dismissToast } from '../redux/uiSlice.js';
import { pct, tone } from '../utils/format.js';

export function Card({ title, action, children, className = '', pad = true }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3 dark:border-night-line">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">{title}</h2>
          {action}
        </header>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

export function Button({ variant = 'primary', loading, children, className = '', ...rest }) {
  const cls = { primary: 'btn-primary', ghost: 'btn-ghost', buy: 'btn-buy', sell: 'btn-sell', danger: 'btn-danger' }[variant];
  return (
    <button className={`${cls} ${className}`} disabled={loading || rest.disabled} {...rest}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export const Spinner = ({ className = '' }) => <Loader2 className={`h-5 w-5 animate-spin text-brand ${className}`} />;
export const PageLoader = ({ label = 'Loading…' }) => (
  <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500"><Spinner /> {label}</div>
);

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      {Icon && <Icon className="h-9 w-9 text-slate-300 dark:text-slate-600" />}
      <p className="font-bold text-slate-700 dark:text-slate-200">{title}</p>
      {text && <p className="max-w-sm text-sm text-slate-500">{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <AlertTriangle className="h-8 w-8 text-loss" />
      <p className="font-bold">We could not load this</p>
      <p className="max-w-sm text-sm text-slate-500">{error}</p>
      {onRetry && <Button variant="ghost" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

// Render loading / error / empty / content with one helper.
export function Async({ state, empty, children }) {
  if (state.loading && !state.data) return <PageLoader />;
  if (state.error && !state.data) return <ErrorState error={state.error} onRetry={state.reload} />;
  if (empty && empty(state.data)) return null;
  return children(state.data);
}

export function Modal({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="card w-full max-w-md rounded-b-none sm:rounded-b-xl" onClick={(e) => e.stopPropagation()}>
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3 dark:border-night-line">
          <h3 className="font-bold">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-slate-100 dark:hover:bg-night-line"><X className="h-4 w-4" /></button>
        </header>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function PriceChange({ change, changePct, showAbs = true }) {
  const up = Number(changePct) >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 font-semibold ${tone(changePct)}`}>
      <Icon className="h-3.5 w-3.5" />
      {showAbs && change !== undefined && <span>{Math.abs(change).toFixed(2)}</span>}
      <span>({pct(changePct)})</span>
    </span>
  );
}

export const DemoBadge = ({ source }) =>
  source === 'DEMO' ? <span title="Simulated price data, not a real market quote" className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">DEMO</span> : null;

export const Badge = ({ children, color = 'slate' }) => {
  const map = {
    slate: 'bg-slate-100 text-slate-600 dark:bg-night-line dark:text-slate-300', green: 'bg-profit-soft text-profit',
    red: 'bg-loss-soft text-loss', blue: 'bg-brand-soft text-brand-dark', amber: 'bg-amber-100 text-amber-700',
  };
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${map[color]}`}>{children}</span>;
};

export const StatCard = ({ label, value, sub, valueClass = '' }) => (
  <div className="card p-4">
    <p className="text-xs font-semibold text-slate-500">{label}</p>
    <p className={`mt-1 text-xl font-extrabold ${valueClass}`}>{value}</p>
    {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
  </div>
);

export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-night-line">
      {tabs.map((t) => {
        const v = typeof t === 'string' ? t : t.value;
        const label = typeof t === 'string' ? t : t.label;
        return (
          <button key={v} role="tab" aria-selected={value === v} onClick={() => onChange(v)}
            className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${value === v ? 'bg-white text-brand shadow-sm dark:bg-night-card' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function Pagination({ page, limit, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between px-4 py-3 text-sm text-slate-500">
      <span>Page {page} of {pages} ({total} total)</span>
      <div className="flex gap-2">
        <Button variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button variant="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}

export const Field = ({ label, error, children, hint }) => (
  <div>
    {label && <label className="label">{label}</label>}
    {children}
    {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    {error && <p role="alert" className="mt-1 text-xs font-semibold text-loss">{error}</p>}
  </div>
);

export const SimBanner = ({ children = 'Simulated funds: this is paper trading, not real money.' }) => (
  <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
    <Info className="h-4 w-4 shrink-0" /> {children}
  </div>
);

export function Toaster() {
  const toasts = useSelector((s) => s.ui.toasts);
  const dispatch = useDispatch();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => <ToastItem key={t.id} t={t} onDone={() => dispatch(dismissToast(t.id))} />)}
    </div>
  );
}
function ToastItem({ t, onDone }) {
  useEffect(() => { const id = setTimeout(onDone, 4500); return () => clearTimeout(id); }, [onDone]);
  const Icon = t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertTriangle : Info;
  const color = t.type === 'success' ? 'text-profit' : t.type === 'error' ? 'text-loss' : 'text-brand';
  return (
    <div role="status" className="card pointer-events-auto flex items-start gap-2 p-3 text-sm shadow-lg">
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} /> <p className="flex-1">{t.message}</p>
      <button onClick={onDone} aria-label="Dismiss"><X className="h-4 w-4 text-slate-400" /></button>
    </div>
  );
}
