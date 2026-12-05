import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Briefcase } from 'lucide-react';
import { api } from '../services/api.js';
import { useApi } from '../hooks/useApi.js';
import { Async, Card, DemoBadge, EmptyState, StatCard, Tabs } from '../components/ui.jsx';
import { inr, pct, shortDate, tone } from '../utils/format.js';

const COLORS = ['#2563EB', '#16A34A', '#F59E0B', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#64748B'];

function Holdings({ rows }) {
  if (!rows.length) return <EmptyState icon={Briefcase} title="No holdings yet" text="Delivery (CNC) purchases appear here after they execute." action={<Link to="/stocks" className="btn-primary">Browse stocks</Link>} />;
  return (
    <div className="overflow-x-auto"><table className="w-full">
      <thead><tr><th className="th">Stock</th><th className="th text-right">Qty</th><th className="th text-right">Avg. price</th><th className="th text-right">LTP</th><th className="th text-right">Invested</th><th className="th text-right">Current</th><th className="th text-right">P&L</th><th className="th text-right">Today</th></tr></thead>
      <tbody>{rows.map((h) => (
        <tr key={h.id} className="tr">
          <td className="td"><Link className="font-bold hover:text-brand" to={`/stocks/${h.stockId}`}>{h.symbol}</Link> <DemoBadge source={h.dataSource} /></td>
          <td className="td text-right">{h.quantity}</td><td className="td text-right">{inr(h.avgPrice)}</td><td className="td text-right">{inr(h.lastPrice)}</td>
          <td className="td text-right">{inr(h.invested)}</td><td className="td text-right">{inr(h.current)}</td>
          <td className={`td text-right font-bold ${tone(h.pnl)}`}>{inr(h.pnl)} <span className="text-xs">({pct(h.pnlPct)})</span></td>
          <td className={`td text-right ${tone(h.dayPnl)}`}>{inr(h.dayPnl)}</td>
        </tr>))}</tbody></table></div>
  );
}

function Positions({ rows }) {
  if (!rows.length) return <EmptyState title="No intraday positions today" text="Intraday (MIS) trades show here and are closed automatically at 15:15 IST when market hours are enforced." />;
  return (
    <div className="overflow-x-auto"><table className="w-full">
      <thead><tr><th className="th">Stock</th><th className="th">Product</th><th className="th text-right">Bought</th><th className="th text-right">Sold</th><th className="th text-right">Net qty</th><th className="th text-right">Buy avg</th><th className="th text-right">LTP</th><th className="th text-right">Realised</th><th className="th text-right">Unrealised</th></tr></thead>
      <tbody>{rows.map((p) => (
        <tr key={p.id} className="tr"><td className="td font-bold">{p.symbol}</td><td className="td">{p.productType}</td><td className="td text-right">{p.buyQty}</td><td className="td text-right">{p.sellQty}</td><td className="td text-right">{p.netQty}</td>
          <td className="td text-right">{inr(p.buyAvg)}</td><td className="td text-right">{inr(p.lastPrice)}</td><td className={`td text-right ${tone(p.realizedPnl)}`}>{inr(p.realizedPnl)}</td><td className={`td text-right ${tone(p.unrealizedPnl)}`}>{inr(p.unrealizedPnl)}</td></tr>))}</tbody></table></div>
  );
}

function Analytics({ data }) {
  const [range, setRange] = useState('1M');
  const perf = useApi(() => api.get('/portfolio/performance', { params: { range } }), [range]);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Performance history" className="lg:col-span-2" action={<Tabs tabs={['1W', '1M', '3M', '6M', '1Y', 'MAX']} value={range} onChange={setRange} />}>
        {perf.data?.length > 1 ? (
          <div className="h-64"><ResponsiveContainer width="100%" height="100%"><AreaChart data={perf.data}><XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11 }} /><YAxis width={64} tick={{ fontSize: 11 }} domain={['auto', 'auto']} /><Tooltip labelFormatter={shortDate} formatter={(v) => inr(v)} />
            <Area dataKey="value" name="Current value" stroke="#2563EB" fill="#2563EB22" /><Area dataKey="invested" name="Invested" stroke="#94A3B8" fill="transparent" strokeDasharray="4 4" /></AreaChart></ResponsiveContainer></div>
        ) : <EmptyState title="Not enough history yet" text="A snapshot is saved each day you open your portfolio or trade. Check back tomorrow." />}
      </Card>
      <Card title="Sector allocation">
        {data.allocation.bySector.length ? <div className="h-64"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.allocation.bySector} dataKey="value" nameKey="name" outerRadius={90} label={(e) => e.name}>{data.allocation.bySector.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip formatter={(v) => inr(v)} /></PieChart></ResponsiveContainer></div> : <EmptyState title="No holdings to allocate" />}
      </Card>
      <Card title="Profit / loss by stock">
        {data.holdings.length ? <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.holdings}><XAxis dataKey="symbol" tick={{ fontSize: 11 }} /><YAxis width={64} tick={{ fontSize: 11 }} /><Tooltip formatter={(v) => inr(v)} /><Bar dataKey="pnl" name="P&L">{data.holdings.map((h) => <Cell key={h.id} fill={h.pnl >= 0 ? '#16A34A' : '#DC2626'} />)}</Bar></BarChart></ResponsiveContainer></div> : <EmptyState title="No holdings yet" />}
      </Card>
    </div>
  );
}

export default function Portfolio() {
  const state = useApi(() => api.get('/portfolio/summary'));
  const [tab, setTab] = useState('holdings');
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Portfolio</h1>
      <Async state={state}>{(d) => (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatCard label="Invested" value={inr(d.summary.invested)} /><StatCard label="Current value" value={inr(d.summary.current)} />
            <StatCard label="Unrealised P&L" value={inr(d.summary.unrealizedPnl)} valueClass={tone(d.summary.unrealizedPnl)} sub={pct(d.summary.returnsPct)} />
            <StatCard label="Realised P&L (all time)" value={inr(d.summary.realizedPnl)} valueClass={tone(d.summary.realizedPnl)} />
            <StatCard label="Today's P&L" value={inr(d.summary.dayPnl)} valueClass={tone(d.summary.dayPnl)} sub={pct(d.summary.dayPnlPct)} />
          </div>
          <Tabs tabs={[{ value: 'holdings', label: 'Holdings' }, { value: 'positions', label: 'Positions' }, { value: 'analytics', label: 'Analytics' }]} value={tab} onChange={setTab} />
          {tab === 'holdings' && <Card pad={false}><Holdings rows={d.holdings} /></Card>}
          {tab === 'positions' && <Card pad={false}><Positions rows={d.positions} /></Card>}
          {tab === 'analytics' && <Analytics data={d} />}
        </>
      )}</Async>
    </div>
  );
}
