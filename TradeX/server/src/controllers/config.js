import { env, isPlaceholder } from '../config/env.js';
import { FEATURES } from '../config/features.js';
import { ok } from '../utils/response.js';

// Public (no login) so the landing page and footer can show licence/disclosure info.
// Placeholder values are NEVER exposed: licence stays null until real details are configured.
export const publicConfig = (_req, res) => {
  const b = env.broker;
  ok(res, {
    tradingMode: b.mode,
    paperTradingOnly: b.mode !== 'live',
    features: FEATURES,
    licence: env.licenceConfigured
      ? {
          companyName: b.companyName,
          sebiRegNo: b.sebiRegNo,
          exchangeMemberCodes: isPlaceholder(b.exchangeMemberCodes) ? null : b.exchangeMemberCodes,
          grievanceEmail: isPlaceholder(b.grievanceEmail) ? null : b.grievanceEmail,
          complianceEmail: isPlaceholder(b.complianceEmail) ? null : b.complianceEmail,
        }
      : null,
  });
};
