const inrFmt = (d) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: d, maximumFractionDigits: d });
export const inr = (n, d = 2) => (n === null || n === undefined || n === '' || Number.isNaN(Number(n)) ? '—' : inrFmt(d).format(Number(n)));
export const num = (n, d = 2) => (n === null || n === undefined ? '—' : new Intl.NumberFormat('en-IN', { maximumFractionDigits: d }).format(Number(n)));
export const crore = (n) => (n ? `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n / 1e7)} Cr` : '—');
export const pct = (n) => (n === null || n === undefined ? '—' : `${Number(n) > 0 ? '+' : ''}${Number(n).toFixed(2)}%`);
export const tone = (n) => (Number(n) > 0 ? 'text-profit' : Number(n) < 0 ? 'text-loss' : 'text-slate-500');
export const dateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const dateOnly = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
