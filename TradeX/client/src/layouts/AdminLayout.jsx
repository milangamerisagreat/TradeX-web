import { NavLink, Outlet } from 'react-router-dom';


const LINKS = [['/admin', 'Overview'], ['/admin/users', 'Users'], ['/admin/stocks', 'Stocks'], ['/admin/orders', 'Orders'], ['/admin/content', 'News']];

export default function AdminLayout() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Admin</h1>
        <p className="text-sm text-slate-500">Platform management. Actions here are written to the audit log.</p>
      </div>
      <nav className="flex flex-wrap gap-2">
        {LINKS.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/admin'}
            className={({ isActive }) => `rounded-lg px-3 py-1.5 text-sm font-bold ${isActive ? 'bg-brand text-white' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-night-card dark:text-slate-300'}`}>
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
