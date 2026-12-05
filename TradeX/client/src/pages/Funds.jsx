import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import { Download } from 'lucide-react';
import { api, errMsg } from '../services/api.js';
import { toast } from '../redux/store.js';
import { setWalletAvailable } from '../redux/uiSlice.js';
import { useApi } from '../hooks/useApi.js';
import { Async, Badge, Button, Card, EmptyState, Field, Pagination, SimBanner, StatCard, Tabs } from '../components/ui.jsx';
import { dateTime, inr } from '../utils/format.js';

function Transfer({ kind, onDone }) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm();
  const dispatch = useDispatch();
  const [busy, setBusy] = useState(false);
  const submit = async (v) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/wallet/${kind}`, { amount: Number(v.amount), idempotencyKey: crypto.randomUUID() });
      dispatch(setWalletAvailable(Number(data.data.availableMargin)));
      toast.success(kind === 'deposit' ? 'Virtual funds added' : 'Virtual funds withdrawn'); reset(); onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={handleSubmit(submit)} className="flex items-start gap-2" noValidate>
      <div className="flex-1"><Field error={errors.amount?.message}>
        <input type="number" step="0.01" className="input" placeholder="Amount (₹)" aria-label={`${kind} amount`} {...register('amount', { required: 'Enter an amount', min: { value: 1, message: 'Minimum ₹1' } })} />
      </Field></div>
      <Button type="submit" loading={busy} variant={kind === 'deposit' ? 'primary' : 'ghost'}>{kind === 'deposit' ? 'Add funds' : 'Withdraw'}</Button>
    </form>
  );
}

function Statement() {
  const [range, setRange] = useState({ from: '', to: '' });
  const [rows, setRows] = useState(null);
  const load = async () => {
    try {
      const params = {}; if (range.from) params.from = new Date(range.from).toISOString(); if (range.to) params.to = new Date(`${range.to}T23:59:59`).toISOString();
      setRows((await api.get('/wallet/statement', { params })).data.data);
    } catch (e) { toast.error(errMsg(e)); }
  };
  const csv = () => {
    const lines = ['Date,Type,Direction,Amount,Balance after,Description', ...rows.rows.map((r) => [r.createdAt, r.type, r.direction, r.amount, r.balanceAfter, `"${(r.description || '').replace(/"/g, '""')}"`].join(','))];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'tradex-statement.csv'; a.click();
  };
  return (
    <Card title="Fund statement">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input type="date" className="input" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></Field>
        <Field label="To"><input type="date" className="input" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></Field>
        <Button onClick={load}>Generate</Button>
        {rows && rows.rows.length > 0 && <Button variant="ghost" onClick={csv}><Download className="h-4 w-4" /> Download CSV</Button>}
      </div>
      {rows && (rows.rows.length === 0 ? <p className="mt-4 text-sm text-slate-500">No transactions in this period.</p> :
        <p className="mt-4 text-sm">{rows.rows.length} transactions · Credits <b className="text-profit">{inr(rows.totalCredit)}</b> · Debits <b className="text-loss">{inr(rows.totalDebit)}</b></p>)}
    </Card>
  );
}

export default function Funds() {
  const wallet = useApi(() => api.get('/wallet'));
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const txns = useApi(() => api.get('/wallet/transactions', { params: { page, limit: 12, type: type || undefined } }), [page, type]);
  const refresh = () => { wallet.refresh(); txns.refresh(); };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Funds & wallet</h1>
      <SimBanner>All money here is virtual. Nothing is deposited to or withdrawn from a real bank account.</SimBanner>
      <Async state={wallet}>{(w) => (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard label="Wallet balance" value={inr(w.balance)} /><StatCard label="Used margin (blocked for open orders)" value={inr(w.usedMargin)} /><StatCard label="Available margin" value={inr(w.availableMargin)} valueClass="text-profit" />
        </div>
      )}</Async>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Add virtual funds"><Transfer kind="deposit" onDone={refresh} /></Card>
        <Card title="Withdraw virtual funds"><Transfer kind="withdraw" onDone={refresh} /></Card>
      </div>
      <Statement />
      <Card title="Wallet ledger" action={<select className="input w-44 py-1" aria-label="Filter type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="">All types</option>{['DEPOSIT', 'WITHDRAWAL', 'ORDER_BUY', 'ORDER_SELL', 'CHARGES'].map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}</select>} pad={false}>
        <Async state={txns}>{(d) => d.items.length === 0 ? <EmptyState title="No transactions" /> : (
          <>
            <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Time</th><th className="th">Type</th><th className="th">Description</th><th className="th text-right">Amount</th><th className="th text-right">Balance after</th></tr></thead>
              <tbody>{d.items.map((t) => (<tr key={t.id} className="tr"><td className="td text-xs text-slate-500">{dateTime(t.createdAt)}</td><td className="td"><Badge color={t.direction === 'CREDIT' ? 'green' : 'red'}>{t.type.replace('_', ' ')}</Badge></td><td className="td max-w-xs truncate">{t.description}</td>
                <td className={`td text-right font-bold ${t.direction === 'CREDIT' ? 'text-profit' : 'text-loss'}`}>{t.direction === 'CREDIT' ? '+' : '-'}{inr(t.amount)}</td><td className="td text-right">{inr(t.balanceAfter)}</td></tr>))}</tbody></table></div>
            <Pagination page={d.page} limit={d.limit} total={d.total} onPage={setPage} />
          </>
        )}</Async>
      </Card>
    </div>
  );
}
