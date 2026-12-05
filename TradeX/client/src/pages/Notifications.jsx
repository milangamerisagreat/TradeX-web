import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Bell, Trash2 } from 'lucide-react';
import { api, errMsg } from '../services/api.js';
import { toast } from '../redux/store.js';
import { setUnread } from '../redux/uiSlice.js';
import { useApi } from '../hooks/useApi.js';
import { Async, Badge, Button, Card, EmptyState, Pagination, Tabs } from '../components/ui.jsx';
import { dateTime, inr } from '../utils/format.js';

const TYPES = ['ORDER', 'PRICE_ALERT', 'MARKET', 'PORTFOLIO', 'IPO', 'SYSTEM'];

function Inbox() {
  const dispatch = useDispatch();
  const [page, setPage] = useState(1);
  const state = useApi(() => api.get('/notifications', { params: { page, limit: 15 } }), [page]);
  const markAll = async () => { await api.post('/notifications/read-all'); dispatch(setUnread(0)); state.refresh(); };
  const markOne = async (n) => { if (n.isRead) return; await api.patch(`/notifications/${n.id}/read`); dispatch(setUnread(Math.max(0, (state.data?.unread ?? 1) - 1))); state.refresh(); };
  return (
    <Card title="Notification history" action={<Button variant="ghost" onClick={markAll}>Mark all read</Button>} pad={false}>
      <Async state={state}>{(d) => d.items.length === 0 ? <EmptyState icon={Bell} title="Nothing here yet" text="Order updates and price alerts will appear here." /> : (
        <>
          <ul>{d.items.map((n) => (
            <li key={n.id} onClick={() => markOne(n)} className={`tr flex cursor-pointer items-start justify-between gap-3 px-5 py-3 ${n.isRead ? '' : 'bg-brand-soft/40 dark:bg-brand/10'}`}>
              <div><p className="text-sm font-bold">{n.title} {!n.isRead && <span className="ml-1 inline-block h-2 w-2 rounded-full bg-brand" />}</p><p className="text-sm text-slate-500">{n.body}</p></div>
              <div className="shrink-0 text-right"><Badge>{n.type.replace('_', ' ')}</Badge><p className="mt-1 text-xs text-slate-400">{dateTime(n.createdAt)}</p></div>
            </li>))}</ul>
          <Pagination page={d.page} limit={d.limit} total={d.total} onPage={setPage} />
        </>
      )}</Async>
    </Card>
  );
}

function Alerts() {
  const state = useApi(() => api.get('/alerts'));
  const remove = async (id) => { try { await api.delete(`/alerts/${id}`); toast.success('Alert deleted'); state.refresh(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Card title="Price alerts" pad={false}>
      <Async state={state}>{(rows) => rows.length === 0 ? <EmptyState icon={Bell} title="No alerts yet" text="Open any stock and set a target price to create one." /> : (
        <table className="w-full"><thead><tr><th className="th">Stock</th><th className="th">Condition</th><th className="th text-right">Target</th><th className="th text-right">Now</th><th className="th">Status</th><th className="th" /></tr></thead>
          <tbody>{rows.map((a) => (<tr key={a.id} className="tr"><td className="td font-bold">{a.stock.symbol}</td><td className="td">{a.condition === 'ABOVE' ? 'At or above' : 'At or below'}</td><td className="td text-right">{inr(a.targetPrice)}</td><td className="td text-right">{inr(a.stock.lastPrice)}</td>
            <td className="td">{a.isActive ? <Badge color="blue">Active</Badge> : <Badge color="green">Triggered {dateTime(a.triggeredAt)}</Badge>}</td>
            <td className="td text-right"><button aria-label="Delete alert" className="rounded p-1.5 text-loss hover:bg-loss-soft" onClick={() => remove(a.id)}><Trash2 className="h-4 w-4" /></button></td></tr>))}</tbody></table>
      )}</Async>
    </Card>
  );
}

function Preferences() {
  const state = useApi(() => api.get('/notifications/preferences'));
  const [draft, setDraft] = useState(null);
  const prefs = draft ?? state.data;
  const toggle = (channel, type) => setDraft({ inApp: { ...prefs.inApp }, email: { ...prefs.email }, [channel]: { ...prefs[channel], [type]: !(prefs[channel]?.[type] ?? channel === 'inApp') } });
  const save = async () => { try { await api.put('/notifications/preferences', { inApp: prefs.inApp ?? {}, email: prefs.email ?? {} }); toast.success('Preferences saved'); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Card title="Notification preferences">
      <Async state={state}>{() => (
        <>
          <table className="w-full max-w-md"><thead><tr><th className="th">Type</th><th className="th">In-app</th><th className="th">Email</th></tr></thead>
            <tbody>{TYPES.map((t) => (<tr key={t} className="tr"><td className="td">{t.replace('_', ' ')}</td>
              <td className="td"><input type="checkbox" aria-label={`In-app ${t}`} checked={prefs.inApp?.[t] ?? true} onChange={() => toggle('inApp', t)} /></td>
              <td className="td"><input type="checkbox" aria-label={`Email ${t}`} checked={prefs.email?.[t] ?? false} onChange={() => toggle('email', t)} /></td></tr>))}</tbody></table>
          <p className="mt-3 text-xs text-slate-500">Email delivery needs SMTP settings on the server. Until then, only in-app notifications are sent.</p>
          <Button className="mt-4" onClick={save}>Save preferences</Button>
        </>
      )}</Async>
    </Card>
  );
}

export default function Notifications() {
  const [tab, setTab] = useState('inbox');
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Notifications & alerts</h1>
      <Tabs tabs={[{ value: 'inbox', label: 'Inbox' }, { value: 'alerts', label: 'Price alerts' }, { value: 'prefs', label: 'Preferences' }]} value={tab} onChange={setTab} />
      {tab === 'inbox' && <Inbox />}{tab === 'alerts' && <Alerts />}{tab === 'prefs' && <Preferences />}
    </div>
  );
}
