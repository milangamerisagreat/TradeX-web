import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api.js';
import { useApi } from '../hooks/useApi.js';
import { Tabs, Async, EmptyState } from './ui.jsx';
import { inr } from '../utils/format.js';
import { BarChart3 } from 'lucide-react';

const RANGES = ['1D', '1W', '1M', '3M', '6M', '1Y', '5Y', 'MAX'];

export default function PriceChart({ stockId }) {
  const [range, setRange] = useState('1M');
  const state = useApi(() => api.get(`/stocks/${stockId}/chart`, { params: { range } }), [stockId, range]);

  return (
    <div>
      <Tabs tabs={RANGES} value={range} onChange={setRange} />
      <div className="mt-4 h-72">
        <Async state={state}>
          {(d) => {
            if (!d.points.length) return <EmptyState icon={BarChart3} title="No chart data" text="There is no price history for this range yet." />;
            const up = d.points[d.points.length - 1].c >= d.points[0].c;
            const color = up ? '#16A34A' : '#DC2626';
            const intraday = range === '1D';
            const fmt = (t) => new Date(t).toLocaleString('en-IN', intraday ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', ...(range === '5Y' || range === 'MAX' ? { year: '2-digit' } : {}) });
            return (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={d.points} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={color} stopOpacity={0.25} /><stop offset="100%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" vertical={false} />
                  <XAxis dataKey="t" tickFormatter={fmt} minTickGap={40} tick={{ fontSize: 11 }} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} width={56} tickFormatter={(v) => v.toLocaleString('en-IN')} />
                  <Tooltip labelFormatter={fmt} formatter={(v) => [inr(v), 'Close']} />
                  <Area type="monotone" dataKey="c" stroke={color} strokeWidth={2} fill="url(#fill)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            );
          }}
        </Async>
      </div>
      {state.data?.dataSource === 'DEMO' && <p className="mt-2 text-xs text-slate-500">Chart shows simulated demo history.</p>}
    </div>
  );
}
