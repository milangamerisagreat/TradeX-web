import { Link } from 'react-router-dom';
import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Briefcase, Plus, Star, TrendingUp, Wallet } from 'lucide-react';
import { api } from '../services/api.js';
import { useApi } from '../hooks/useApi.js';
import { useLive } from '../hooks/useLivePrices.jsx';
import { Async, Card, EmptyState, PriceChange, SimBanner, StatCard } from '../components/ui.jsx';
import StockTable from '../components/StockTable.jsx';
import { dateTime, inr, shortDate, tone, pct } from '../utils/format.js';

const COLORS = ['#2563EB', '#16A34A', '#F59E0B', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#64748B'];

export default function Dashboard() {
  const pf = useApi(() => api.get('/portfolio/summary'));
  const perf = useApi(() => api.get('/portfolio/performance', { params: { range: '1M' } }));
  const gainers = useApi(() => api.get('/market/gainers', { params: { limit: 5 } }));
  const losers = useApi(() => api.get('/market/losers', { params: { limit: 5 } }));
  const sectors = useApi(() => api.get('/market/sectors'));
  const wallet = useApi(() => api.get('/wallet'));
  const txns = useApi(() => api.get('/wallet/transactions', { params: { limit: 5 } }));
  const status = useApi(() => api.get('/market/status'));
  const { indices } = useLive();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Dashboard</h1>
        {status.data && <span className={`rounded-full px-3 py-1 text-xs font-bold ${status.data.open ? 'bg-profit-soft text-profit' : 'bg-slate-200 text-slate-600'}`}>Market {status.data.open ? 'open' : 'closed'}{status.data.demoOverride ? ' (demo mode)' : ''}</span>}
      </div>
      <SimBanner />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {indices.length === 0 && <p className="col-span-full text-sm text-slate-500">Waiting for the live index feed…</p>}
        {indices.map((i) => (
          <div key={i.code} className="card p-4"><p className="text-xs font-semibold text-slate-500">{i.name}</p><p className="text-lg font-extrabold">{i.value.toLocaleString('en-IN')}</p><PriceChange change={i.change} changePct={i.changePct} /></div>
        ))}
      </div>

      <Async state={pf}>
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Current value" value={inr(d.summary.current)} sub={`Invested ${inr(d.summary.invested)}`} />
              <StatCard label="Total profit / loss" value={inr(d.summary.unrealizedPnl)} valueClass={tone(d.summary.unrealizedPnl)} sub={`Returns ${pct(d.summary.returnsPct)}`} />
              <StatCard label="Today's profit / loss" value={inr(d.summary.dayPnl)} valueClass={tone(d.summary.dayPnl)} sub={pct(d.summary.dayPnlPct)} />
              <StatCard label="Available funds" value={wallet.data ? inr(wallet.data.availableMargin) : '…'} sub="Simulated" />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card title="Portfolio performance (1 month)" className="lg:col-span-2">
                {perf.data?.length > 1 ? (
                  <div className="h-56"><ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={perf.data}><XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11 }} /><YAxis width={60} tick={{ fontSize: 11 }} domain={['auto', 'auto']} /><Tooltip formatter={(v) => inr(v)} labelFormatter={shortDate} />
                      <Area dataKey="value" stroke="#2563EB" fill="#2563EB22" name="Value" /></AreaChart></ResponsiveContainer></div>
                ) : <EmptyState icon={TrendingUp} title="History builds up day by day" text="Your performance chart appears after your portfolio has snapshots from at least two days." />}
              </Card>
              <Card title="Asset allocation">
                {d.allocation.bySector.length ? (
                  <div className="h-56"><ResponsiveContainer width="100%" height="100%"><PieChart>
                    <Pie data={d.allocation.bySector} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80}>{d.allocation.bySector.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie>
                    <Tooltip formatter={(v) => inr(v)} /></PieChart></ResponsiveContainer></div>
                ) : <EmptyState icon={Briefcase} title="No holdings yet" text="Buy a stock in Delivery (CNC) mode and it shows up here." action={<Link to="/stocks" className="btn-primary">Browse stocks</Link>} />}
              </Card>
            </div>
          </>
        )}
      </Async>

      <Card title="Quick actions" pad>
        <div className="flex flex-wrap gap-2">
          <Link to="/stocks" className="btn-buy"><TrendingUp className="h-4 w-4" /> Buy / sell stocks</Link>
          <Link to="/funds" className="btn-ghost"><Wallet className="h-4 w-4" /> Add or withdraw money</Link>
          <Link to="/portfolio" className="btn-ghost"><Briefcase className="h-4 w-4" /> View portfolio</Link>
          <Link to="/watchlists" className="btn-ghost"><Star className="h-4 w-4" /> Watchlists</Link>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Top gainers" pad={false}><Async state={gainers}>{(d) => d.items.length ? <StockTable items={d.items.slice(0, 5)} /> : <EmptyState title="No gainers right now" />}</Async></Card>
        <Card title="Top losers" pad={false}><Async state={losers}>{(d) => d.items.length ? <StockTable items={d.items.slice(0, 5)} /> : <EmptyState title="No losers right now" />}</Async></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Sector performance">
          <Async state={sectors}>{(d) => (
            <ul className="space-y-2">{d.map((s) => <li key={s.sector} className="flex items-center justify-between text-sm"><span>{s.sector}</span><PriceChange showAbs={false} changePct={s.avgChangePct} /></li>)}</ul>
          )}</Async>
        </Card>
        <Card title="Recent transactions" action={<Link to="/funds" className="link text-xs">View all</Link>}>
          <Async state={txns}>{(d) => d.items.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-night-line">{d.items.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2 text-sm"><span><span className="font-semibold">{t.type.replace('_', ' ')}</span><span className="block text-xs text-slate-500">{dateTime(t.createdAt)}</span></span>
                <span className={t.direction === 'CREDIT' ? 'font-bold text-profit' : 'font-bold text-loss'}>{t.direction === 'CREDIT' ? '+' : '-'}{inr(t.amount)}</span></li>))}</ul>
          ) : <EmptyState title="No transactions yet" />}</Async>
        </Card>
      </div>
    </div>
  );
}
