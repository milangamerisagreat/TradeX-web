import { Prisma } from '@prisma/client';
import { CHARGES as C } from '../config/charges.js';
import { D, round2 } from '../utils/money.js';

// Returns the brokerage + statutory charges for one executed order (all Decimal, 2dp).
export function calcCharges({ side, productType, turnover }) {
  const t = D(turnover);
  const brokerage = round2(Prisma.Decimal.min(t.times(C.brokerageRate), C.brokerageCap));
  const stt = round2(
    productType === 'CNC' ? t.times(C.sttDeliveryRate) : side === 'SELL' ? t.times(C.sttIntradaySellRate) : 0
  );
  const exchange = round2(t.times(C.exchangeTxnRate));
  const sebi = round2(t.times(C.sebiRate));
  const gst = round2(brokerage.plus(exchange).plus(sebi).times(C.gstRate));
  const stamp = round2(
    side === 'BUY' ? t.times(productType === 'CNC' ? C.stampDutyDeliveryRate : C.stampDutyIntradayRate) : 0
  );
  const taxes = stt.plus(exchange).plus(sebi).plus(gst).plus(stamp);
  return {
    brokerage,
    taxes,
    total: brokerage.plus(taxes),
    breakdown: { brokerage, stt, exchange, sebi, gst, stamp },
  };
}
