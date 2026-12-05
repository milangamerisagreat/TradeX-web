import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../services/api.js';
import { useApi } from '../hooks/useApi.js';
import { Async, Card, EmptyState, Pagination, Tabs } from '../components/ui.jsx';
import StockTable from '../components/StockTable.jsx';

const PRESETS = [{ value: '', label: 'All' }, { value: 'trending', label: 'Trending' }, { value: 'gainers', label: 'Top gainers' }, { value: 'losers', label: 'Top losers' }, { value: 'active', label: 'Most traded' }, { value: 'recent', label: 'Recently added' }];

export default function Stocks() {
  const [f, setF] = useState({ q: '', sectorId: '', exchange: '', minPrice: '', maxPrice: '', sort: '', order: '', preset: '', page: 1 });
  const [q, setQ] = useState('');
  const sectors = useApi(() => api.get('/sectors'));

  useEffect(() => { const id = setTimeout(() => setF((p) => ({ ...p, q, page: 1 })), 300); return () => clearTimeout(id); }, [q]);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v, page: k === 'page' ? v : 1 }));

  const params = Object.fromEntries(Object.entries({ ...f, limit: 15 }).filter(([, v]) => v !== '' && v !== null));
  const list = useApi(() => api.get('/stocks', { params }), [JSON.stringify(params)]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Stock explorer</h1>
      <Tabs tabs={PRESETS} value={f.preset} onChange={(v) => set('preset', v)} />

      <Card pad>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Company name or symbol" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="input" aria-label="Sector" value={f.sectorId} onChange={(e) => set('sectorId', e.target.value)}><option value="">All sectors</option>{sectors.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <select className="input" aria-label="Exchange" value={f.exchange} onChange={(e) => set('exchange', e.target.value)}><option value="">NSE + BSE</option><option value="NSE">NSE</option><option value="BSE">BSE</option></select>
          <input className="input" type="number" placeholder="Min price" aria-label="Minimum price" value={f.minPrice} onChange={(e) => set('minPrice', e.target.value)} />
          <input className="input" type="number" placeholder="Max price" aria-label="Maximum price" value={f.maxPrice} onChange={(e) => set('maxPrice', e.target.value)} />
          <select className="input" aria-label="Sort by" value={f.sort} onChange={(e) => set('sort', e.target.value)}><option value="">Sort: default</option><option value="price">Price</option><option value="marketCap">Market cap</option><option value="changePct">Performance</option><option value="volume">Volume</option><option value="name">Name</option></select>
          <select className="input" aria-label="Sort order" value={f.order} onChange={(e) => set('order', e.target.value)}><option value="">Order: auto</option><option value="desc">High to low</option><option value="asc">Low to high</option></select>
        </div>
      </Card>

      <Card pad={false}>
        <Async state={list}>
          {(d) => d.items.length ? (
            <>
              <StockTable items={d.items} showCap />
              <Pagination page={d.page} limit={d.limit} total={d.total} onPage={(p) => set('page', p)} />
            </>
          ) : <EmptyState icon={Search} title="No stocks match your filters" text="Try removing a filter or searching a different name." />}
        </Async>
      </Card>
    </div>
  );
}
