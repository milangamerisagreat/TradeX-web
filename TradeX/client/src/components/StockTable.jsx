import { Link } from 'react-router-dom';
import { useLive } from '../hooks/useLivePrices.jsx';
import { crore, inr } from '../utils/format.js';
import { DemoBadge, PriceChange } from './ui.jsx';

// Reusable table of stocks with live-updating prices.
export default function StockTable({ items, showCap = false, renderActions }) {
  const { byId } = useLive();
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead><tr><th className="th">Stock</th><th className="th text-right">Price</th><th className="th text-right">Change</th>{showCap && <th className="th text-right">Market cap</th>}{renderActions && <th className="th" />}</tr></thead>
        <tbody>
          {items.map((s) => {
            const q = byId[s.id];
            const price = q?.lastPrice ?? s.lastPrice, change = q?.change ?? s.change, changePct = q?.changePct ?? s.changePct;
            return (
              <tr key={s.id} className="tr hover:bg-slate-50 dark:hover:bg-night-line/40">
                <td className="td"><Link to={`/stocks/${s.id}`} className="font-bold hover:text-brand">{s.symbol}</Link> <DemoBadge source={s.dataSource} /><div className="text-xs text-slate-500">{s.name}</div></td>
                <td className="td text-right font-semibold">{inr(price)}</td>
                <td className="td text-right"><PriceChange change={change} changePct={changePct} /></td>
                {showCap && <td className="td text-right text-slate-500">{crore(s.marketCap)}</td>}
                {renderActions && <td className="td text-right">{renderActions(s)}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
