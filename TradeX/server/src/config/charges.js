// Illustrative brokerage and statutory charges for the PAPER TRADING engine.
// IMPORTANT: these rates are approximations for simulation only. Real rates differ by broker
// and change over time (SEBI / exchange / government circulars). Verify before relying on them,
// and move them into PlatformSettings if you want admins to edit them at runtime.
export const CHARGES = {
  brokerageRate: 0.0003, // 0.03% of turnover ...
  brokerageCap: 20, // ... capped at INR 20 per executed order
  sttDeliveryRate: 0.001, // 0.1% on buy and sell (CNC)
  sttIntradaySellRate: 0.00025, // 0.025% on sell side (MIS)
  exchangeTxnRate: 0.0000297, // NSE transaction charge (approx.)
  sebiRate: 0.000001, // INR 10 per crore
  gstRate: 0.18, // on brokerage + exchange + SEBI charges
  stampDutyDeliveryRate: 0.00015, // buy side only
  stampDutyIntradayRate: 0.00003, // buy side only
};
