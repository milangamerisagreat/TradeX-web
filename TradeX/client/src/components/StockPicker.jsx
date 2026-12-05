import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../services/api.js';
import { inr } from '../utils/format.js';
import { PriceChange } from './ui.jsx';

// Search-as-you-type stock chooser (debounced). Calls onPick(stock) when one is clicked.
export default function StockPicker({ onPick, placeholder = 'Search by name or symbol…', autoFocus }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!q.trim()) { setResults([]); return undefined; }
    const id = setTimeout(async () => {
      try { setResults((await api.get('/stocks', { params: { q, limit: 6 } })).data.data.items); } catch { setResults([]); }
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
      <input className="input pl-9" placeholder={placeholder} value={q} autoFocus={autoFocus} aria-label="Search stocks"
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
      {open && q.trim() && (
        <ul className="card absolute z-20 mt-1 max-h-72 w-full overflow-auto py-1 shadow-lg">
          {results.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">No stocks match “{q}”.</li>}
          {results.map((s) => (
            <li key={s.id}>
              <button type="button" className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-night-line"
                onClick={() => { onPick(s); setQ(''); setOpen(false); }}>
                <span><b className="text-sm">{s.symbol}</b> <span className="text-xs text-slate-500">{s.name}</span></span>
                <span className="text-right text-sm">{inr(s.lastPrice)} <PriceChange showAbs={false} changePct={s.changePct} /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
