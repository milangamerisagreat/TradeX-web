import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { PageLoader } from '../components/ui.jsx';

export function RequireAuth() {
  const { user, ready } = useSelector((s) => s.auth);
  const loc = useLocation();
  if (!ready) return <PageLoader label="Signing you in…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <Outlet />;
}

export function RequireRole({ roles }) {
  const user = useSelector((s) => s.auth.user);
  if (!user || !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

// Login/register pages bounce signed-in users to the dashboard.
export function GuestOnly() {
  const { user, ready } = useSelector((s) => s.auth);
  if (!ready) return <PageLoader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
