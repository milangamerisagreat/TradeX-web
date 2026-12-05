import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api.js';
import { useApi } from '../hooks/useApi.js';
import { useLive } from '../hooks/useLivePrices.jsx';
import { Async, Card, EmptyState, PriceChange, SimBanner } from '../components/ui.jsx';
import StockTable from '../components/StockTable.jsx';

export default function Market() {
  const { indices } = useLive();
  const status = useApi(() => api.get('/market/status'));
  const gainers = useApi(() => api.get('/market/gainers', { params: { limit: 8 } }));
  const losers = useApi(() => api.get('/market/losers', { params: { limit: 8 } }));
  const active = useApi(() => api.get('/market/most-active', { params: { limit: 8 } }));
  const sectors = useApi(() => api.get('/market/sectors'));

  const list = (state, empty) => <Async state={state}>{(d) => (d.items.length ? <StockTable items={d.items} /> : <EmptyState title={empty} />)}</Async>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Market overview</h1>
        {status.data && <span className="text-sm text-slate-500">{status.data.hours}: <b className={status.data.open ? 'text-profit' : 'text-slate-600'}>{status.data.open ? 'Open' : 'Closed'}</b>{status.data.demoOverride && ' (demo mode ignores market hours)'}</span>}
      </div>
      <SimBanner>Index and stock prices are simulated demo data unless a real market-data provider is configured.</SimBanner>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {indices.map((i) => (
          <div key={i.code} className="card p-4"><p className="text-xs font-semibold text-slate-500">{i.name}</p><p className="text-xl font-extrabold">{i.value.toLocaleString('en-IN')}</p><PriceChange change={i.change} changePct={i.changePct} /></div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Top gainers" pad={false}>{list(gainers, 'No gainers right now')}</Card>
        <Card title="Top losers" pad={false}>{list(losers, 'No losers right now')}</Card>
        <Card title="Most active by volume" pad={false}>{list(active, 'No data yet')}</Card>
        <Card title="Sector performance (avg. change %)">
          <Async state={sectors}>{(d) => (
            <div className="h-72"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={d} layout="vertical" margin={{ left: 20 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="sector" width={90} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => `${v}%`} />
                <Bar dataKey="avgChangePct" radius={3}>{d.map((s) => <Cell key={s.sector} fill={s.avgChangePct >= 0 ? '#16A34A' : '#DC2626'} />)}</Bar>
              </BarChart></ResponsiveContainer></div>
          )}</Async>
        </Card>
      </div>
    </div>
  );
}
