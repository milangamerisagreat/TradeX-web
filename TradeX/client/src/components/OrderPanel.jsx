import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import { api, errMsg } from '../services/api.js';
import { toast } from '../redux/store.js';
import { setWalletAvailable } from '../redux/uiSlice.js';
import { Button, Field, Modal, SimBanner } from './ui.jsx';
import { inr } from '../utils/format.js';

const TYPES = [['MARKET', 'Market'], ['LIMIT', 'Limit'], ['SL', 'Stop-loss'], ['SL_M', 'Stop-loss market']];

// Builds the API payload: only send the price fields the chosen order type uses.
function buildPayload(stockId, side, v) {
  const p = { stockId, side, orderType: v.orderType, productType: v.productType, quantity: Number(v.quantity) };
  if (['LIMIT', 'SL'].includes(v.orderType) && v.price) p.price = Number(v.price);
  if (['SL', 'SL_M'].includes(v.orderType) && v.triggerPrice) p.triggerPrice = Number(v.triggerPrice);
  return p;
}

export default function OrderPanel({ stock, onPlaced }) {
  const dispatch = useDispatch();
  const [side, setSide] = useState('BUY');
  const [est, setEst] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const { register, watch, handleSubmit, reset, formState: { errors } } = useForm({
    defaultValues: { orderType: 'MARKET', productType: 'CNC', quantity: 1, price: '', triggerPrice: '' },
  });
  const v = watch();
  const needsPrice = ['LIMIT', 'SL'].includes(v.orderType);
  const needsTrigger = ['SL', 'SL_M'].includes(v.orderType);

  // Live charges/margin preview (debounced) once the form is complete enough.
  const ready = Number(v.quantity) > 0 && (!needsPrice || Number(v.price) > 0) && (!needsTrigger || Number(v.triggerPrice) > 0);
  const key = useMemo(() => JSON.stringify([side, v.orderType, v.productType, v.quantity, v.price, v.triggerPrice, stock.id]), [side, v, stock.id]);
  useEffect(() => {
    if (!ready) { setEst(null); return undefined; }
    const id = setTimeout(() => {
      api.post('/orders/estimate', buildPayload(stock.id, side, v)).then((r) => setEst(r.data.data)).catch(() => setEst(null));
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  const submit = handleSubmit((vals) => setConfirm({ payload: { ...buildPayload(stock.id, side, vals), idempotencyKey: crypto.randomUUID() } }));

  const place = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/orders', confirm.payload);
      const o = data.data;
      if (o.status === 'REJECTED') toast.error(`Order rejected: ${o.rejectReason}`);
      else toast.success(o.status === 'EXECUTED' ? `Executed ${side} ${o.quantity} ${stock.symbol} @ ${inr(o.avgFillPrice)}` : 'Order placed and waiting for your price');
      setConfirm(null);
      reset();
      api.get('/wallet').then((r) => dispatch(setWalletAvailable(Number(r.data.data.availableMargin)))).catch(() => {});
      onPlaced?.(o);
    } catch (e) {
      toast.error(errMsg(e));
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setSide('BUY')} className={`rounded-lg py-2 text-sm font-bold ${side === 'BUY' ? 'bg-profit text-white' : 'bg-slate-100 text-slate-600 dark:bg-night-line dark:text-slate-300'}`}>Buy</button>
        <button type="button" onClick={() => setSide('SELL')} className={`rounded-lg py-2 text-sm font-bold ${side === 'SELL' ? 'bg-loss text-white' : 'bg-slate-100 text-slate-600 dark:bg-night-line dark:text-slate-300'}`}>Sell</button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Product" hint="CNC = delivery, MIS = intraday (auto-closed at 15:15 IST)">
          <select className="input" {...register('productType')}><option value="CNC">Delivery (CNC)</option><option value="MIS">Intraday (MIS)</option></select>
        </Field>
        <Field label="Order type">
          <select className="input" {...register('orderType')}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </Field>
        <Field label="Quantity" error={errors.quantity?.message}>
          <input type="number" min="1" step="1" className="input" {...register('quantity', { required: 'Enter a quantity', min: { value: 1, message: 'Minimum is 1' }, validate: (x) => Number.isInteger(Number(x)) || 'Whole shares only' })} />
        </Field>
        {needsPrice && (
          <Field label="Limit price" error={errors.price?.message}>
            <input type="number" step="0.05" className="input" {...register('price', { required: 'Enter a price' })} />
          </Field>
        )}
        {needsTrigger && (
          <Field label="Trigger price" error={errors.triggerPrice?.message}>
            <input type="number" step="0.05" className="input" {...register('triggerPrice', { required: 'Enter a trigger price' })} />
          </Field>
        )}
      </div>

      <dl className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs dark:bg-night">
        <div className="flex justify-between"><dt className="text-slate-500">Estimated value</dt><dd className="font-bold">{est ? inr(est.turnover) : '—'}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-500">Brokerage</dt><dd>{est ? inr(est.brokerage) : '—'}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-500">Taxes & statutory charges</dt><dd>{est ? inr(est.taxes) : '—'}</dd></div>
        {side === 'BUY' && <div className="flex justify-between border-t border-slate-200 pt-1 dark:border-night-line"><dt className="text-slate-500">Funds required</dt><dd className="font-bold">{est ? inr(est.requiredFunds) : '—'}</dd></div>}
        <p className="pt-1 text-[11px] text-slate-400">Charges are illustrative for paper trading.</p>
      </dl>

      <Button type="submit" variant={side === 'BUY' ? 'buy' : 'sell'} className="w-full">{side === 'BUY' ? 'Review buy order' : 'Review sell order'}</Button>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Confirm order">
        {confirm && (
          <div className="space-y-4">
            <SimBanner />
            <p className="text-sm">
              <b className={side === 'BUY' ? 'text-profit' : 'text-loss'}>{side}</b> {confirm.payload.quantity} × <b>{stock.symbol}</b>{' '}
              ({TYPES.find(([k]) => k === confirm.payload.orderType)[1]}, {confirm.payload.productType})
              {confirm.payload.price ? <> at limit {inr(confirm.payload.price)}</> : null}
              {confirm.payload.triggerPrice ? <>, trigger {inr(confirm.payload.triggerPrice)}</> : null}
            </p>
            {est && <p className="text-sm text-slate-500">Estimated value {inr(est.turnover)} + charges {inr(est.totalCharges)}</p>}
            <div className="flex gap-2">
              <Button variant="ghost" type="button" className="flex-1" onClick={() => setConfirm(null)}>Edit</Button>
              <Button variant={side === 'BUY' ? 'buy' : 'sell'} type="button" className="flex-1" loading={busy} onClick={place}>Place order</Button>
            </div>
          </div>
        )}
      </Modal>
    </form>
  );
}
