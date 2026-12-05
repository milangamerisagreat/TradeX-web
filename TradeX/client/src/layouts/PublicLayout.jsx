import { Link, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useEffect } from 'react';
import LicenceNotice from '../components/LicenceNotice.jsx';

export default function PublicLayout() {
  const theme = useSelector((s) => s.ui.theme);
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); }, [theme]);
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link to="/" className="text-xl font-extrabold text-brand">Trade<span className="text-slate-800 dark:text-white">X</span></Link>
        <nav className="flex items-center gap-2">
          <Link to="/login" className="btn-ghost">Sign in</Link>
          <Link to="/register" className="btn-primary">Create account</Link>
        </nav>
      </header>
      <Outlet />
      <footer className="mx-auto max-w-6xl space-y-2 px-4 py-10">
        <LicenceNotice />
        <p className="text-xs"><Link to="/legal" className="link">Legal & disclosures</Link></p>
      </footer>
    </div>
  );
}
