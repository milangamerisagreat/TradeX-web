import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { api, errMsg } from '../../services/api.js';
import { toast } from '../../redux/store.js';
import { useApi } from '../../hooks/useApi.js';
import { Async, Badge, Button, Card, EmptyState, Field, Modal, Pagination, StatCard } from '../../components/ui.jsx';
import { dateTime, inr, num } from '../../utils/format.js';
import { StatusBadge } from '../Orders.jsx';

const useDebounced = (value, ms = 300) => { const [v, setV] = useState(value); useEffect(() => { const id = setTimeout(() => setV(value), ms); return () => clearTimeout(id); }, [value, ms]); return v; };

export function AdminOverview() {
  const ov = useApi(() => api.get('/admin/overview'));
  const logs = useApi(() => api.get('/admin/audit-logs'));
  const [busy, setBusy] = useState(false);
  const squareOff = async () => {
    if (!confirm('Close all open intraday (MIS) positions for every user now?')) return;
    setBusy(true);
    try { const r = await api.post('/admin/square-off'); toast.success(`Square-off done: ${r.data.data.positionsClosed} positions closed`); logs.refresh(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-5">
      <Async state={ov}>{(d) => (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Registered users" value={num(d.users, 0)} /><StatCard label="Active users" value={num(d.activeUsers, 0)} /><StatCard label="New (7 days)" value={num(d.newUsersLast7Days, 0)} />
          <StatCard label="System" value={d.system.status.toUpperCase()} sub={`Uptime ${Math.round(d.system.uptimeSeconds / 60)} min`} valueClass="text-profit" />
          <StatCard label="Total simulated orders" value={num(d.totalOrders, 0)} /><StatCard label="Executed orders" value={num(d.executedOrders, 0)} /><StatCard label="Simulated traded volume" value={inr(d.tradedVolume, 0)} />
        </div>
      )}</Async>
      <Card title="Maintenance tools"><Button variant="ghost" loading={busy} onClick={squareOff}>Run intraday square-off now</Button>
        <p className="mt-2 text-xs text-slate-500">In demo mode (market hours ignored) the automatic 15:15 IST square-off does not run, so use this button.</p></Card>
      <Card title="Audit log" pad={false}>
        <Async state={logs}>{(rows) => rows.length === 0 ? <EmptyState title="No admin actions recorded yet" /> : (
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Time</th><th className="th">Admin</th><th className="th">Action</th><th className="th">Entity</th></tr></thead>
            <tbody>{rows.map((l) => <tr key={l.id} className="tr"><td className="td text-xs text-slate-500">{dateTime(l.createdAt)}</td><td className="td">{l.actor?.email ?? '—'}</td><td className="td font-semibold">{l.action}</td><td className="td text-slate-500">{l.entityType} {l.entityId?.slice(-6)}</td></tr>)}</tbody></table></div>
        )}</Async>
      </Card>
    </div>
  );
}

export function AdminUsers() {
  const me = useSelector((s) => s.auth.user);
  const [q, setQ] = useState(''); const [role, setRole] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const state = useApi(() => api.get('/admin/users', { params: { q: dq || undefined, role: role || undefined, status: status || undefined, page, limit: 15 } }), [dq, role, status, page]);
  const act = async (fn, ok) => { try { await fn(); toast.success(ok); state.refresh(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Card pad={false}>
      <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4 dark:border-night-line">
        <input className="input max-w-xs" placeholder="Search name or email" aria-label="Search users" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select className="input w-40" aria-label="Role filter" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}><option value="">All roles</option>{['USER', 'ADMIN', 'SUPER_ADMIN'].map((r) => <option key={r}>{r}</option>)}</select>
        <select className="input w-40" aria-label="Status filter" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{['ACTIVE', 'INACTIVE', 'SUSPENDED'].map((r) => <option key={r}>{r}</option>)}</select>
      </div>
      <Async state={state}>{(d) => d.items.length === 0 ? <EmptyState title="No users match" /> : (
        <>
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">User</th><th className="th">Joined</th><th className="th text-right">Orders</th><th className="th">Role</th><th className="th">Status</th></tr></thead>
            <tbody>{d.items.map((u) => (
              <tr key={u.id} className="tr">
                <td className="td"><b>{u.profile?.fullName ?? '—'}</b><div className="text-xs text-slate-500">{u.email}</div></td><td className="td text-xs text-slate-500">{dateTime(u.createdAt)}</td><td className="td text-right">{u._count.orders}</td>
                <td className="td">{me.role === 'SUPER_ADMIN' && u.id !== me.id ? (
                  <select className="input w-36 py-1" aria-label={`Role for ${u.email}`} value={u.role} onChange={(e) => act(() => api.patch(`/admin/users/${u.id}/role`, { role: e.target.value }), 'Role updated')}>{['USER', 'ADMIN', 'SUPER_ADMIN'].map((r) => <option key={r}>{r}</option>)}</select>) : <Badge color="blue">{u.role}</Badge>}</td>
                <td className="td">{u.id === me.id ? <Badge color="green">ACTIVE (you)</Badge> : (
                  <select className="input w-36 py-1" aria-label={`Status for ${u.email}`} value={u.status} onChange={(e) => act(() => api.patch(`/admin/users/${u.id}/status`, { status: e.target.value }), 'Status updated')}>{['ACTIVE', 'INACTIVE', 'SUSPENDED'].map((r) => <option key={r}>{r}</option>)}</select>)}</td>
              </tr>))}</tbody></table></div>
          <Pagination page={d.page} limit={d.limit} total={d.total} onPage={setPage} />
        </>
      )}</Async>
    </Card>
  );
}

export function AdminStocks() {
  const [q, setQ] = useState(''); const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const state = useApi(() => api.get('/admin/stocks', { params: { q: dq || undefined, page, limit: 15 } }), [dq, page]);
  const sectors = useApi(() => api.get('/sectors'));
  const [modal, setModal] = useState(null); // { mode: 'create' } | { mode: 'edit', stock }
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const open = (m) => { setModal(m); reset(m.mode === 'edit' ? { name: m.stock.name, sectorId: m.stock.sectorId ?? '' } : { exchange: 'NSE', sectorId: '' }); };
  const save = async (v) => {
    try {
      if (modal.mode === 'create') await api.post('/admin/stocks', { symbol: v.symbol, name: v.name, exchange: v.exchange, sectorId: v.sectorId || undefined, initialPrice: Number(v.initialPrice) });
      else await api.patch(`/admin/stocks/${modal.stock.id}`, { name: v.name, sectorId: v.sectorId || null });
      toast.success('Saved'); setModal(null); state.refresh();
    } catch (e) { toast.error(errMsg(e)); }
  };
  const toggle = async (s) => { try { await api.patch(`/admin/stocks/${s.id}`, { isActive: !s.isActive }); toast.success(s.isActive ? 'Deactivated' : 'Activated'); state.refresh(); } catch (e) { toast.error(errMsg(e)); } };
  const del = async (s) => { if (!confirm(`Delete ${s.symbol}? This cannot be undone.`)) return; try { await api.delete(`/admin/stocks/${s.id}`); toast.success('Deleted'); state.refresh(); } catch (e) { toast.error(e.response?.status === 409 ? 'This stock has orders or holdings. Deactivate it instead.' : errMsg(e)); } };

  return (
    <Card pad={false}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-night-line">
        <input className="input max-w-xs" placeholder="Search symbol or name" aria-label="Search stocks" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <Button onClick={() => open({ mode: 'create' })}><Plus className="h-4 w-4" /> Add stock</Button>
      </div>
      <Async state={state}>{(d) => d.items.length === 0 ? <EmptyState title="No stocks found" /> : (
        <>
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Symbol</th><th className="th">Name</th><th className="th">Sector</th><th className="th text-right">Price</th><th className="th">Source</th><th className="th">Status</th><th className="th" /></tr></thead>
            <tbody>{d.items.map((s) => (
              <tr key={s.id} className="tr"><td className="td font-bold">{s.symbol} <span className="text-xs font-normal text-slate-400">{s.exchange}</span></td><td className="td">{s.name}</td><td className="td">{s.sector ?? '—'}</td><td className="td text-right">{inr(s.lastPrice)}</td><td className="td"><Badge color={s.dataSource === 'LIVE' ? 'green' : 'amber'}>{s.dataSource}</Badge></td>
                <td className="td">{s.isActive ? <Badge color="green">Active</Badge> : <Badge>Inactive</Badge>}</td>
                <td className="td text-right"><span className="flex justify-end gap-2"><Button variant="ghost" onClick={() => open({ mode: 'edit', stock: s })}>Edit</Button><Button variant="ghost" onClick={() => toggle(s)}>{s.isActive ? 'Deactivate' : 'Activate'}</Button><button aria-label={`Delete ${s.symbol}`} className="rounded p-2 text-loss hover:bg-loss-soft" onClick={() => del(s)}><Trash2 className="h-4 w-4" /></button></span></td></tr>))}</tbody></table></div>
          <Pagination page={d.page} limit={d.limit} total={d.total} onPage={setPage} />
        </>
      )}</Async>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === 'create' ? 'Add stock' : 'Edit stock'}>
        <form onSubmit={handleSubmit(save)} className="space-y-3" noValidate>
          {modal?.mode === 'create' && (<>
            <Field label="Symbol" error={errors.symbol?.message}><input className="input uppercase" {...register('symbol', { required: 'Required' })} /></Field>
            <Field label="Exchange"><select className="input" {...register('exchange')}><option>NSE</option><option>BSE</option></select></Field>
            <Field label="Initial demo price (₹)" error={errors.initialPrice?.message} hint="Starting price for the DEMO simulator. Real prices come from the market-data provider."><input type="number" step="0.05" className="input" {...register('initialPrice', { required: 'Required', min: { value: 1, message: 'Must be positive' } })} /></Field>
          </>)}
          <Field label="Company name" error={errors.name?.message}><input className="input" {...register('name', { required: 'Required', minLength: { value: 2, message: 'Too short' } })} /></Field>
          <Field label="Sector"><select className="input" {...register('sectorId')}><option value="">None</option>{sectors.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Button type="submit" className="w-full">Save</Button>
        </form>
      </Modal>
    </Card>
  );
}

export function AdminOrders() {
  const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const state = useApi(() => api.get('/admin/orders', { params: { status: status || undefined, page, limit: 20 } }), [status, page]);
  return (
    <Card pad={false}>
      <div className="border-b border-slate-100 p-4 dark:border-night-line"><select className="input w-44" aria-label="Status filter" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option>{['OPEN', 'EXECUTED', 'CANCELLED', 'REJECTED'].map((s) => <option key={s}>{s}</option>)}</select></div>
      <Async state={state}>{(d) => d.items.length === 0 ? <EmptyState title="No orders" /> : (
        <>
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Time</th><th className="th">User</th><th className="th">Stock</th><th className="th">Side</th><th className="th">Type</th><th className="th text-right">Qty</th><th className="th text-right">Fill</th><th className="th">Status</th></tr></thead>
            <tbody>{d.items.map((o) => <tr key={o.id} className="tr"><td className="td text-xs text-slate-500">{dateTime(o.placedAt)}</td><td className="td">{o.user.email}</td><td className="td font-bold">{o.stock.symbol}</td><td className={`td font-bold ${o.side === 'BUY' ? 'text-profit' : 'text-loss'}`}>{o.side}</td><td className="td">{o.orderType} · {o.productType}</td><td className="td text-right">{o.quantity}</td><td className="td text-right">{o.avgFillPrice ? inr(o.avgFillPrice) : '—'}</td><td className="td"><StatusBadge s={o.status} /></td></tr>)}</tbody></table></div>
          <Pagination page={d.page} limit={d.limit} total={d.total} onPage={setPage} />
        </>
      )}</Async>
    </Card>
  );
}

export function AdminContent() {
  const state = useApi(() => api.get('/news', { params: { limit: 20 } }));
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ defaultValues: { category: 'MARKET' } });
  const [syncing, setSyncing] = useState(false);
  const add = async (v) => { try { await api.post('/admin/news', { ...v, url: v.url || undefined, summary: v.summary || undefined }); toast.success('Article added'); reset(); state.refresh(); } catch (e) { toast.error(errMsg(e)); } };
  const del = async (id) => { try { await api.delete(`/admin/news/${id}`); toast.success('Deleted'); state.refresh(); } catch (e) { toast.error(errMsg(e)); } };
  const sync = async () => { setSyncing(true); try { const r = await api.post('/admin/news/sync'); toast.success(`Synced ${r.data.data.added} new articles`); state.refresh(); } catch (e) { toast.error(errMsg(e)); } finally { setSyncing(false); } };
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card title="Add article manually" className="lg:col-span-1">
        <form onSubmit={handleSubmit(add)} className="space-y-3" noValidate>
          <Field label="Headline" error={errors.title?.message}><input className="input" {...register('title', { required: 'Required', minLength: { value: 5, message: 'Too short' } })} /></Field>
          <Field label="Source / publisher" error={errors.source?.message} hint="Use the real publisher's name. Never invent attributions."><input className="input" {...register('source', { required: 'Required' })} /></Field>
          <Field label="Category"><select className="input" {...register('category')}>{['MARKET', 'COMPANY', 'ECONOMY', 'IPO', 'ANALYSIS'].map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Link (optional)"><input className="input" type="url" {...register('url')} /></Field>
          <Field label="Summary (optional)"><textarea rows={3} className="input" {...register('summary')} /></Field>
          <Button type="submit" className="w-full">Publish</Button>
        </form>
        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-night-line"><Button variant="ghost" loading={syncing} onClick={sync} className="w-full">Sync from news API</Button>
          <p className="mt-2 text-xs text-slate-500">Needs NEWS_API_KEY in server/.env.</p></div>
      </Card>
      <Card title="Published news" className="lg:col-span-2" pad={false}>
        <Async state={state}>{(d) => d.items.length === 0 ? <EmptyState title="No news yet" /> : (
          <ul>{d.items.map((n) => <li key={n.id} className="tr flex items-center justify-between gap-3 px-5 py-3"><div><p className="text-sm font-bold">{n.title}</p><p className="text-xs text-slate-500">{n.source} · {dateTime(n.publishedAt)}</p></div><button aria-label="Delete article" className="rounded p-2 text-loss hover:bg-loss-soft" onClick={() => del(n.id)}><Trash2 className="h-4 w-4" /></button></li>)}</ul>
        )}</Async>
      </Card>
    </div>
  );
}
