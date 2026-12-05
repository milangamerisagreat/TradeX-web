import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ListOrdered } from 'lucide-react';
import { api, errMsg } from '../services/api.js';
import { toast } from '../redux/store.js';
import { useApi } from '../hooks/useApi.js';
import { Async, Badge, Button, Card, EmptyState, Field, Modal, Pagination, Tabs } from '../components/ui.jsx';
import { dateTime, inr } from '../utils/format.js';

const STATUS_COLOR = { OPEN: 'blue', EXECUTED: 'green', CANCELLED: 'slate', REJECTED: 'red' };
export const StatusBadge = ({ s }) => <Badge color={STATUS_COLOR[s]}>{s}</Badge>;

export function Orders() {
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState(null);
  const state = useApi(() => api.get('/orders', { params: { status: status === 'all' ? undefined : status, page, limit: 15 } }), [status, page]);

  const cancel = async (o) => { try { await api.delete(`/orders/${o.id}`); toast.success('Order cancelled'); state.refresh(); } catch (e) { toast.error(errMsg(e)); } };
  const saveEdit = async () => {
    const body = {};
    if (edit.quantity !== String(edit.o.quantity)) body.quantity = Number(edit.quantity);
    if (edit.o.price && edit.price !== String(Number(edit.o.price))) body.price = Number(edit.price);
    if (edit.o.triggerPrice && edit.triggerPrice !== String(Number(edit.o.triggerPrice))) body.triggerPrice = Number(edit.triggerPrice);
    if (!Object.keys(body).length) return setEdit(null);
    try { await api.patch(`/orders/${edit.o.id}`, body); toast.success('Order modified'); setEdit(null); state.refresh(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Orders</h1>
      <Tabs tabs={['all', 'open', 'executed', 'cancelled', 'rejected'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      <Card pad={false}>
        <Async state={state}>{(d) => d.items.length === 0 ? (
          <EmptyState icon={ListOrdered} title="No orders here" text="Orders you place show up with their status." action={<Link to="/trade" className="btn-primary">Place an order</Link>} />
        ) : (
          <>
            <div className="overflow-x-auto"><table className="w-full">
              <thead><tr><th className="th">Time</th><th className="th">Stock</th><th className="th">Side</th><th className="th">Type</th><th className="th text-right">Qty</th><th className="th text-right">Price</th><th className="th text-right">Fill price</th><th className="th">Status</th><th className="th" /></tr></thead>
              <tbody>{d.items.map((o) => (
                <tr key={o.id} className="tr">
                  <td className="td text-xs text-slate-500">{dateTime(o.placedAt)}</td>
                  <td className="td"><Link className="font-bold hover:text-brand" to={`/orders/${o.id}`}>{o.stock.symbol}</Link></td>
                  <td className={`td font-bold ${o.side === 'BUY' ? 'text-profit' : 'text-loss'}`}>{o.side}</td>
                  <td className="td">{o.orderType} · {o.productType}</td><td className="td text-right">{o.quantity}</td>
                  <td className="td text-right">{o.price ? inr(o.price) : o.triggerPrice ? `Trig ${inr(o.triggerPrice)}` : 'Market'}</td>
                  <td className="td text-right">{o.avgFillPrice ? inr(o.avgFillPrice) : '—'}</td>
                  <td className="td"><StatusBadge s={o.status} />{o.rejectReason && <div className="max-w-[16rem] truncate text-xs text-slate-500" title={o.rejectReason}>{o.rejectReason}</div>}</td>
                  <td className="td text-right">{o.status === 'OPEN' && <span className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setEdit({ o, quantity: String(o.quantity), price: o.price ? String(Number(o.price)) : '', triggerPrice: o.triggerPrice ? String(Number(o.triggerPrice)) : '' })}>Modify</Button>
                    <Button variant="danger" onClick={() => cancel(o)}>Cancel</Button></span>}</td>
                </tr>))}</tbody></table></div>
            <Pagination page={d.page} limit={d.limit} total={d.total} onPage={setPage} />
          </>
        )}</Async>
      </Card>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit ? `Modify ${edit.o.side} ${edit.o.stock.symbol}` : ''}>
        {edit && (
          <div className="space-y-4">
            <Field label="Quantity"><input type="number" min="1" className="input" value={edit.quantity} onChange={(e) => setEdit({ ...edit, quantity: e.target.value })} /></Field>
            {edit.o.price && <Field label="Limit price"><input type="number" step="0.05" className="input" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></Field>}
            {edit.o.triggerPrice && <Field label="Trigger price"><input type="number" step="0.05" className="input" value={edit.triggerPrice} onChange={(e) => setEdit({ ...edit, triggerPrice: e.target.value })} /></Field>}
            <Button className="w-full" onClick={saveEdit}>Save changes</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const state = useApi(() => api.get(`/orders/${id}`), [id]);
  return (
    <div className="space-y-5">
      <Link to="/orders" className="link text-sm">← Back to orders</Link>
      <Async state={state}>{(o) => (
        <>
          <div className="flex items-center gap-3"><h1 className="text-2xl font-extrabold">{o.side} {o.stock.symbol}</h1><StatusBadge s={o.status} /></div>
          <Card title="Order details">
            <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              {[['Order ID', o.id.slice(-10)], ['Placed', dateTime(o.placedAt)], ['Executed', dateTime(o.executedAt)], ['Type', o.orderType], ['Product', o.productType], ['Quantity', `${o.filledQuantity}/${o.quantity} filled`],
                ['Limit price', o.price ? inr(o.price) : '—'], ['Trigger price', o.triggerPrice ? inr(o.triggerPrice) : '—'], ['Average fill price', o.avgFillPrice ? inr(o.avgFillPrice) : '—'], ['Charges', inr(o.charges)], ['Funds blocked', o.status === 'OPEN' ? inr(o.blockedAmount) : '—'], ['Reject reason', o.rejectReason || '—']]
                .map(([k, v]) => <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd className="font-bold">{v}</dd></div>)}
            </dl>
          </Card>
          <Card title="Trades (fills)" pad={false}>
            {o.trades.length === 0 ? <EmptyState title="No trades yet" text="This order has not been filled." /> : (
              <table className="w-full"><thead><tr><th className="th">Time</th><th className="th text-right">Qty</th><th className="th text-right">Price</th><th className="th text-right">Brokerage</th><th className="th text-right">Taxes</th><th className="th text-right">Realised P&L</th></tr></thead>
                <tbody>{o.trades.map((t) => <tr key={t.id} className="tr"><td className="td">{dateTime(t.executedAt)}</td><td className="td text-right">{t.quantity}</td><td className="td text-right">{inr(t.price)}</td><td className="td text-right">{inr(t.brokerage)}</td><td className="td text-right">{inr(t.taxes)}</td><td className="td text-right">{t.realizedPnl === null ? '—' : inr(t.realizedPnl)}</td></tr>)}</tbody></table>
            )}
          </Card>
        </>
      )}</Async>
    </div>
  );
}
