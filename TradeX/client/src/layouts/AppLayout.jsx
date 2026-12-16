import { useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard, TrendingUp, Star, Briefcase, ListOrdered, Wallet, Newspaper, Calculator, Bell, User,
  Shield, LogOut, Sun, Moon, Menu, X, Activity,
} from 'lucide-react';
import { logout } from '../redux/authSlice.js';
import { setTheme, setUnread, setWalletAvailable } from '../redux/uiSlice.js';
import { api } from '../services/api.js';
import { LiveProvider, useLive } from '../hooks/useLivePrices.jsx';
import { inr } from '../utils/format.js';
import { PriceChange } from '../components/ui.jsx';
import { ModeRibbon } from '../components/LicenceNotice.jsx';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/market', label: 'Market', icon: Activity },
  { to: '/stocks', label: 'Stocks', icon: TrendingUp },
  { to: '/watchlists', label: 'Watchlists', icon: Star },
  { to: '/portfolio', label: 'Portfolio', icon: Briefcase },
  { to: '/orders', label: 'Orders', icon: ListOrdered },
  { to: '/funds', label: 'Funds', icon: Wallet },
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/tools', label: 'Calculators', icon: Calculator },
];

function IndexTicker() {
  const { indices, connected } = useLive();
  return (
    <div className="flex items-center gap-5 overflow-x-auto whitespace-nowrap glass-bar px-4 py-1.5 text-xs">
      <span className={`inline-flex items-center gap-1 font-bold ${connected ? 'text-profit' : 'text-slate-400'}`}>
        <span className={`h-2 w-2 rounded-full ${connected ? 'bg-profit' : 'bg-slate-400'}`} /> {connected ? 'Live (demo feed)' : 'Connecting…'}
      </span>
      {indices.map((i) => (
        <span key={i.code} className="inline-flex items-center gap-2">
          <b>{i.name}</b> <span>{i.value.toLocaleString('en-IN')}</span> <PriceChange showAbs={false} changePct={i.changePct} />
        </span>
      ))}
    </div>
  );
}

function Shell() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((s) => s.auth);
  const { theme, unread, walletAvailable } = useSelector((s) => s.ui);
  const [open, setOpen] = useState(false);

  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); }, [theme]);
  useEffect(() => {
    api.get('/notifications', { params: { limit: 1 } }).then((r) => dispatch(setUnread(r.data.data.unread))).catch(() => {});
    api.get('/wallet').then((r) => dispatch(setWalletAvailable(Number(r.data.data.availableMargin)))).catch(() => {});
  }, [dispatch]);

  const signOut = async () => { await dispatch(logout()); navigate('/login'); };
  const items = user.role === 'USER' ? NAV : [...NAV, { to: '/admin', label: 'Admin', icon: Shield }];

  const NavItems = () => items.map(({ to, label, icon: Icon }) => (
    <NavLink key={to} to={to} onClick={() => setOpen(false)}
      className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'nav-active' : 'nav-idle'}`}>
      <Icon className="h-4 w-4" /> {label}
    </NavLink>
  ));

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="glass-panel hidden w-60 shrink-0 flex-col p-4 lg:flex">
        <Link to="/dashboard" className="mb-6 px-3 font-display text-2xl font-extrabold gradient-text">Trade<span>X</span></Link>
        <nav className="flex flex-1 flex-col gap-1"><NavItems /></nav>
        <p className="px-3 pt-4 text-[11px] leading-snug text-slate-400">Paper trading only. Prices are simulated unless a real data provider is configured. <Link to="/legal" className="underline">Legal & disclosures</Link></p>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 bg-[#030814]/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)}>
          <aside className="glass-panel h-full w-64 p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <span className="px-3 font-display text-xl font-extrabold gradient-text">TradeX</span>
              <button onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
            </div>
            <nav className="flex flex-col gap-1"><NavItems /></nav>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-bar sticky top-0 z-30 flex items-center gap-3 px-4 py-2.5">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <Link to="/funds" className="ml-auto hidden rounded-xl border border-line bg-soft px-3 py-1.5 text-xs font-bold sm:block">
            Available: {walletAvailable === null ? '…' : inr(walletAvailable, 0)} <span className="font-semibold text-slate-400">(simulated)</span>
          </Link>
          <button onClick={() => dispatch(setTheme(theme === 'dark' ? 'light' : 'dark'))} className="ml-auto rounded-lg p-2 hover:bg-hover sm:ml-0" aria-label="Toggle theme">
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link to="/notifications" className="relative rounded-lg p-2 hover:bg-hover" aria-label="Notifications">
            <Bell className="h-4 w-4" />
            {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-loss px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
          </Link>
          <Link to="/profile" className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-hover">
            <span className="flex h-7 w-7 items-center justify-center rounded-full avatar text-xs font-bold text-white">{(user.fullName || user.email)[0].toUpperCase()}</span>
            <span className="hidden text-sm font-semibold md:block">{user.fullName || user.email}</span>
          </Link>
          <button onClick={signOut} className="rounded-lg p-2 hover:bg-hover" aria-label="Sign out"><LogOut className="h-4 w-4" /></button>
        </header>
        <ModeRibbon />
        <IndexTicker />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6"><Outlet /></main>
      </div>
    </div>
  );
}

export default function AppLayout() {
  return <LiveProvider><Shell /></LiveProvider>;
}
