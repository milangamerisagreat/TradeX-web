import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bell, Star } from 'lucide-react';
import { api, errMsg } from '../services/api.js';
import { toast } from '../redux/store.js';
import { useApi } from '../hooks/useApi.js';
import { useLiveStock } from '../hooks/useLivePrices.jsx';
import { Async, Button, Card, DemoBadge, EmptyState, PriceChange, SimBanner } from '../components/ui.jsx';
import PriceChart from '../components/PriceChart.jsx';
import OrderPanel from '../components/OrderPanel.jsx';
import StockTable from '../components/StockTable.jsx';
import { crore, inr, num } from '../utils/format.js';

const Stat = ({ label, value }) => (<div><dt className="text-xs text-slate-500">{label}</dt><dd className="font-bold">{value}</dd></div>);

function Detail({ stock: base }) {
  const stock = useLiveStock(base);
  const lists = useApi(() => api.get('/watchlists'));
  const related = useApi(() => api.get(`/stocks/${base.id}/related`), [base.id]);
  const [wl, setWl] = useState('');
  const [alert, setAlert] = useState({ condition: 'ABOVE', targetPrice: '' });

  const addToWatchlist = async () => {
    const id = wl || lists.data?.[0]?.id;
    if (!id) return;
    try { await api.post(`/watchlists/${id}/items`, { stockId: base.id }); toast.success(`${base.symbol} added to watchlist`); }
    catch (e) { toast.error(e.response?.status === 409 ? 'Already in that watchlist' : errMsg(e)); }
  };
  const createAlert = async () => {
    if (!(Number(alert.targetPrice) > 0)) return toast.error('Enter a target price');
    try { await api.post('/alerts', { stockId: base.id, condition: alert.condition, targetPrice: Number(alert.targetPrice) }); toast.success('Price alert created'); setAlert({ ...alert, targetPrice: '' }); }
    catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><h1 className="text-2xl font-extrabold">{stock.symbol}</h1><DemoBadge source={stock.dataSource} /><span className="rounded bg-slate-200 px-1.5 py-0.5 text-xs font-bold dark:bg-night-line">{stock.exchange}</span></div>
          <p className="text-sm text-slate-500">{stock.name}{stock.sector ? ` · ${stock.sector}` : ''}</p>
        </div>
        <div className="text-right"><p className="text-3xl font-extrabold">{inr(stock.lastPrice)}</p><PriceChange change={stock.change} changePct={stock.changePct} /></div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card><PriceChart stockId={base.id} /></Card>
          <Card title="Key statistics">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Open" value={inr(stock.openPrice)} /><Stat label="Previous close" value={inr(stock.prevClose)} />
              <Stat label="Day high" value={inr(stock.dayHigh)} /><Stat label="Day low" value={inr(stock.dayLow)} />
              <Stat label="52-week high" value={inr(stock.week52High)} /><Stat label="52-week low" value={inr(stock.week52Low)} />
              <Stat label="Volume" value={num(stock.volume, 0)} /><Stat label="Market cap" value={crore(stock.marketCap)} />
              <Stat label="P/E ratio" value={num(stock.peRatio)} /><Stat label="EPS" value={inr(stock.eps)} />
              <Stat label="Dividend yield" value={stock.dividendYield ? `${num(stock.dividendYield)}%` : '—'} /><Stat label="ISIN" value={stock.isin || '—'} />
            </dl>
            {stock.dataSource === 'DEMO' && <p className="mt-4 text-xs text-slate-500">These fundamentals are demo values for practice, not real company data.</p>}
          </Card>
          <Card title="Related stocks" pad={false}>
            <Async state={related}>{(d) => d.length ? <StockTable items={d} /> : <EmptyState title="No related stocks" />}</Async>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Trade"><div className="mb-3"><SimBanner /></div><OrderPanel stock={stock} /></Card>
          <Card title="Watchlist">
            <div className="flex gap-2">
              <select className="input" aria-label="Watchlist" value={wl} onChange={(e) => setWl(e.target.value)}>{lists.data?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
              <Button variant="ghost" onClick={addToWatchlist}><Star className="h-4 w-4" /> Add</Button>
            </div>
          </Card>
          <Card title="Price alert">
            <div className="flex gap-2">
              <select className="input w-32" aria-label="Condition" value={alert.condition} onChange={(e) => setAlert({ ...alert, condition: e.target.value })}><option value="ABOVE">At or above</option><option value="BELOW">At or below</option></select>
              <input type="number" step="0.05" className="input" placeholder="Target price" aria-label="Target price" value={alert.targetPrice} onChange={(e) => setAlert({ ...alert, targetPrice: e.target.value })} />
              <Button variant="ghost" onClick={createAlert} aria-label="Create alert"><Bell className="h-4 w-4" /></Button>
            </div>
            <p className="mt-2 text-xs text-slate-500">You will get an in-app notification. Manage alerts in <Link className="link" to="/notifications">Notifications</Link>.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function StockDetail() {
  const { id } = useParams();
  const state = useApi(() => api.get(`/stocks/${id}`), [id]);
  return <Async state={state}>{(stock) => <Detail key={stock.id} stock={stock} />}</Async>;
}
