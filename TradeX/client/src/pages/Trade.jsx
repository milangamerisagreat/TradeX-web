import { useNavigate, useParams } from 'react-router-dom';
import { api, errMsg } from '../services/api.js';
import { toast } from '../redux/store.js';
import { useApi } from '../hooks/useApi.js';
import { useLiveStock } from '../hooks/useLivePrices.jsx';
import { Async, Button, Card, EmptyState, PriceChange, SimBanner } from '../components/ui.jsx';
import StockPicker from '../components/StockPicker.jsx';
import OrderPanel from '../components/OrderPanel.jsx';
import PriceChart from '../components/PriceChart.jsx';
import { inr } from '../utils/format.js';
import { ListOrdered } from 'lucide-react';

function Ticket({ base }) {
  const stock = useLiveStock(base);
  const open = useApi(() => api.get('/orders', { params: { status: 'open', limit: 50 } }), [base.id]);
  const cancel = async (id) => { try { await api.delete(`/orders/${id}`); toast.success('Order cancelled'); open.reload(); } catch (e) { toast.error(errMsg(e)); } };
  const mine = open.data?.items.filter((o) => o.stockId === base.id) ?? [];
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <Card>
          <div className="mb-3 flex items-end justify-between"><div><h2 className="text-xl font-extrabold">{stock.symbol}</h2><p className="text-sm text-slate-500">{stock.name}</p></div>
            <div className="text-right"><p className="text-2xl font-extrabold">{inr(stock.lastPrice)}</p><PriceChange change={stock.change} changePct={stock.changePct} /></div></div>
          <PriceChart stockId={base.id} />
        </Card>
        <Card title={`Open orders for ${base.symbol}`} pad={false}>
          {mine.length === 0 ? <EmptyState icon={ListOrdered} title="No open orders for this stock" text="Limit and stop orders wait here until your price is reached." /> : (
            <table className="w-full"><thead><tr><th className="th">Side</th><th className="th">Type</th><th className="th text-right">Qty</th><th className="th text-right">Price</th><th className="th text-right">Trigger</th><th className="th" /></tr></thead>
              <tbody>{mine.map((o) => (<tr key={o.id} className="tr"><td className={`td font-bold ${o.side === 'BUY' ? 'text-profit' : 'text-loss'}`}>{o.side}</td><td className="td">{o.orderType}</td><td className="td text-right">{o.quantity}</td><td className="td text-right">{o.price ? inr(o.price) : '—'}</td><td className="td text-right">{o.triggerPrice ? inr(o.triggerPrice) : '—'}</td><td className="td text-right"><Button variant="danger" onClick={() => cancel(o.id)}>Cancel</Button></td></tr>))}</tbody></table>
          )}
        </Card>
      </div>
      <Card title="Place order"><div className="mb-3"><SimBanner /></div><OrderPanel stock={stock} onPlaced={() => open.reload()} /></Card>
    </div>
  );
}

export default function Trade() {
  const { stockId } = useParams();
  const navigate = useNavigate();
  const state = useApi(() => (stockId ? api.get(`/stocks/${stockId}`) : Promise.resolve({ data: { data: null } })), [stockId]);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Trading</h1>
      <div className="max-w-xl"><StockPicker onPick={(s) => navigate(`/trade/${s.id}`)} placeholder="Pick a stock to trade…" autoFocus={!stockId} /></div>
      {!stockId && <Card><EmptyState title="Choose a stock to start" text="Search above, then place market, limit or stop-loss orders." /></Card>}
      {stockId && <Async state={state}>{(s) => (s ? <Ticket key={s.id} base={s} /> : null)}</Async>}
    </div>
  );
}
