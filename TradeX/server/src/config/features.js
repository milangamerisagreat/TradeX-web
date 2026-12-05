import { env } from './env.js';

// Feature flags the UI reads from GET /config/public.
// PART 1 (now): only simulation features are on.
// PART 2: flip these to true as each licensed capability goes live (see docs/PART-1-AND-PART-2.md).
export const FEATURES = {
  paperTrading: true,
  liveTrading: env.broker.mode === 'live', // controlled by BROKER_MODE, never hard-code true
  kyc: false,             // Part 2: customer onboarding / KYC
  realMoneyPayments: false, // Part 2: UPI / bank funding and payouts through a payment partner
  demat: false,           // Part 2: real holdings through a depository participant
};
