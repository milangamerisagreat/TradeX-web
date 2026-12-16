import { Link } from 'react-router-dom';
import { useAppConfig } from '../hooks/useAppConfig.js';

// Thin banner shown across the signed-in app while the platform is in Part 1 (paper) mode.
export function ModeRibbon() {
  const cfg = useAppConfig();
  if (!cfg?.paperTradingOnly) return null;
  return (
    <div className="bg-amber-200/40 px-4 py-1 text-center text-[11px] font-bold text-amber-900 backdrop-blur dark:bg-amber-300/10 dark:text-amber-200">
      PRACTICE MODE: paper trading with virtual money. No real orders are placed. <Link to="/legal" className="underline">Disclosures</Link>
    </div>
  );
}

// Licence / registration block for footers and the legal page.
// Until real BROKER_* values are set on the server, it shows a clear placeholder instead of any registration claim.
export default function LicenceNotice({ className = '' }) {
  const cfg = useAppConfig();
  const lic = cfg?.licence;
  return (
    <div className={`text-xs text-slate-500 ${className}`}>
      {lic ? (
        <p>
          <b>{lic.companyName}</b> · SEBI registration no. <b>{lic.sebiRegNo}</b>
          {lic.exchangeMemberCodes ? <> · Exchange member code(s): {lic.exchangeMemberCodes}</> : null}
          {lic.grievanceEmail ? <> · Grievances: {lic.grievanceEmail}</> : null}
        </p>
      ) : (
        <p>
          <b>Broker registration details: [PLACEHOLDER]</b>. TradeX currently runs as an educational paper-trading platform and is not a registered
          stock broker. Registration details will appear here after the licence is obtained and configured.
        </p>
      )}
      <p className="mt-1">Investments in securities markets are subject to market risks. Simulated results do not predict real results. Nothing here is investment advice.</p>
    </div>
  );
}
