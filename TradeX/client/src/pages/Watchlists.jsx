import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { api, errMsg } from '../services/api.js';
import { toast } from '../redux/store.js';
import { useApi } from '../hooks/useApi.js';
import { useLive } from '../hooks/useLivePrices.jsx';
import { Async, Button, Card, DemoBadge, EmptyState, Modal, PriceChange } from '../components/ui.jsx';
import StockPicker from '../components/StockPicker.jsx';
import { inr, pct } from '../utils/format.js';

export default function Watchlists() {
  const state = useApi(() => api.get('/watchlists'));
  const { byId } = useLive();
  const [activeId, setActiveId] = useState(null);
  const [modal, setModal] = useState(null); // { mode: 'create' | 'rename', value }

  const run = async (fn, ok) => { try { await fn(); if (ok) toast.success(ok); state.refresh(); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <Async state={state}>
      {(lists) => {
        const active = lists.find((l) => l.id === activeId) ?? lists[0];
        const items = active.items;
        const avg = items.length ? items.reduce((a, i) => a + (byId[i.stock.id]?.changePct ?? i.stock.changePct), 0) / items.length : 0;
        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-extrabold">Watchlists</h1>
              <Button onClick={() => setModal({ mode: 'create', value: '' })}><Plus className="h-4 w-4" /> New watchlist</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {lists.map((l) => (
                <button key={l.id} onClick={() => setActiveId(l.id)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${l.id === active.id ? 'bg-brand text-white' : 'bg-white text-slate-600 dark:bg-night-card dark:text-slate-300'}`}>{l.name} <span className="opacity-70">({l.items.length})</span></button>
              ))}
            </div>

            <Card title={active.name} action={
              <div className="flex items-center gap-1">
                <span className="mr-2 text-xs text-slate-500">Avg. today: <b className={avg >= 0 ? 'text-profit' : 'text-loss'}>{pct(avg)}</b></span>
                <button aria-label="Rename watchlist" className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-night-line" onClick={() => setModal({ mode: 'rename', value: active.name })}><Pencil className="h-4 w-4" /></button>
                <button aria-label="Delete watchlist" className="rounded p-1.5 text-loss hover:bg-loss-soft" onClick={() => { if (confirm(`Delete “${active.name}”?`)) run(() => api.delete(`/watchlists/${active.id}`), 'Watchlist deleted').then(() => setActiveId(null)); }}><Trash2 className="h-4 w-4" /></button>
              </div>} pad={false}>
              <div className="border-b border-slate-100 p-4 dark:border-night-line"><StockPicker onPick={(s) => run(() => api.post(`/watchlists/${active.id}/items`, { stockId: s.id }), `${s.symbol} added`)} placeholder="Add a stock to this watchlist…" /></div>
              {items.length === 0 ? <EmptyState icon={Star} title="This watchlist is empty" text="Search above to add stocks and track their prices live." /> : (
                <div className="overflow-x-auto"><table className="w-full">
                  <thead><tr><th className="th" /><th className="th">Stock</th><th className="th text-right">Price</th><th className="th text-right">Change</th><th className="th">Move to</th><th className="th" /></tr></thead>
                  <tbody>{items.map((i) => {
                    const q = byId[i.stock.id];
                    return (
                      <tr key={i.id} className="tr">
                        <td className="td"><button aria-label="Toggle favourite" onClick={() => run(() => api.patch(`/watchlists/items/${i.id}/favorite`))}><Star className={`h-4 w-4 ${i.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} /></button></td>
                        <td className="td"><Link className="font-bold hover:text-brand" to={`/stocks/${i.stock.id}`}>{i.stock.symbol}</Link> <DemoBadge source={i.stock.dataSource} /><div className="text-xs text-slate-500">{i.stock.name}</div></td>
                        <td className="td text-right font-semibold">{inr(q?.lastPrice ?? i.stock.lastPrice)}</td>
                        <td className="td text-right"><PriceChange change={q?.change ?? i.stock.change} changePct={q?.changePct ?? i.stock.changePct} /></td>
                        <td className="td">{lists.length > 1 && (
                          <select className="input w-36 py-1" aria-label="Move to watchlist" value="" onChange={(e) => e.target.value && run(() => api.post(`/watchlists/items/${i.id}/move`, { targetWatchlistId: e.target.value }), 'Moved')}>
                            <option value="">Move…</option>{lists.filter((l) => l.id !== active.id).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                          </select>)}</td>
                        <td className="td text-right"><button aria-label={`Remove ${i.stock.symbol}`} className="rounded p-1.5 text-loss hover:bg-loss-soft" onClick={() => run(() => api.delete(`/watchlists/${active.id}/items/${i.stock.id}`), 'Removed')}><Trash2 className="h-4 w-4" /></button></td>
                      </tr>);
                  })}</tbody></table></div>
              )}
            </Card>

            <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === 'create' ? 'New watchlist' : 'Rename watchlist'}>
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const name = modal.value.trim(); if (!name) return;
                run(() => (modal.mode === 'create' ? api.post('/watchlists', { name }) : api.patch(`/watchlists/${active.id}`, { name })), 'Saved'); setModal(null); }}>
                <input className="input" autoFocus maxLength={40} placeholder="Watchlist name" aria-label="Watchlist name" value={modal?.value ?? ''} onChange={(e) => setModal({ ...modal, value: e.target.value })} />
                <Button type="submit" className="w-full">Save</Button>
              </form>
            </Modal>
          </div>
        );
      }}
    </Async>
  );
}
