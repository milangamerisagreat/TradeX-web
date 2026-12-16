import LicenceNotice from '../components/LicenceNotice.jsx';
import { useAppConfig } from '../hooks/useAppConfig.js';
import { Card } from '../components/ui.jsx';

const Todo = ({ children }) => (
  <p className="rounded-xl border border-dashed border-amber-400 bg-amber-200/30 p-3 text-sm text-amber-900 dark:bg-amber-300/10 dark:text-amber-200">
    <b>[PLACEHOLDER: to be written/approved by your lawyer or compliance officer]</b> {children}
  </p>
);

export default function Legal() {
  const cfg = useAppConfig();
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 pb-16">
      <h1 className="text-3xl font-extrabold">Legal & disclosures</h1>
      <Card title="Current status">
        <p className="text-sm">
          Mode: <b>{cfg?.paperTradingOnly === false ? 'Live trading' : 'Paper trading (practice) only'}</b>. In paper mode all money is virtual, orders are never sent to an exchange, and prices are simulated unless stated otherwise.
        </p>
      </Card>
      <Card title="Broker registration & licence"><LicenceNotice /></Card>
      <Card title="Risk disclosure"><Todo>Add your risk-disclosure document required for the services you offer (equity, derivatives, etc.).</Todo></Card>
      <Card title="Terms of use"><Todo>Add terms covering paper trading now, and live-trading terms before going live.</Todo></Card>
      <Card title="Privacy policy"><Todo>Describe what personal data you collect, why, retention, and user rights under applicable data-protection law.</Todo></Card>
      <Card title="Grievance redressal"><Todo>Add the grievance officer's name, contact details and escalation steps. Contact addresses appear automatically when BROKER_GRIEVANCE_EMAIL is configured.</Todo></Card>
    </div>
  );
}
