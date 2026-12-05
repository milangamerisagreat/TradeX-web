import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { bootstrap, clear } from './redux/authSlice.js';
import { setAuthFailureHandler } from './services/api.js';
import { GuestOnly, RequireAuth, RequireRole } from './routes/guards.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import { Toaster } from './components/ui.jsx';
import Landing from './pages/Landing.jsx';
import Legal from './pages/Legal.jsx';
import { ForgotPassword, Login, Register } from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Market from './pages/Market.jsx';
import Stocks from './pages/Stocks.jsx';
import StockDetail from './pages/StockDetail.jsx';
import Trade from './pages/Trade.jsx';
import Watchlists from './pages/Watchlists.jsx';
import Portfolio from './pages/Portfolio.jsx';
import { OrderDetail, Orders } from './pages/Orders.jsx';
import Funds from './pages/Funds.jsx';
import Notifications from './pages/Notifications.jsx';
import { News, NewsDetail } from './pages/News.jsx';
import Tools from './pages/Tools.jsx';
import Profile from './pages/Profile.jsx';
import { AdminContent, AdminOrders, AdminOverview, AdminStocks, AdminUsers } from './pages/admin/Admin.jsx';

export default function App() {
  const dispatch = useDispatch();
  useEffect(() => {
    setAuthFailureHandler(() => dispatch(clear())); // refresh failed: drop to the login page
    dispatch(bootstrap());
  }, [dispatch]);

  return (
    <>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/legal" element={<Legal />} />
          <Route element={<GuestOnly />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Route>
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/market" element={<Market />} />
            <Route path="/stocks" element={<Stocks />} />
            <Route path="/stocks/:id" element={<StockDetail />} />
            <Route path="/trade" element={<Trade />} />
            <Route path="/trade/:stockId" element={<Trade />} />
            <Route path="/watchlists" element={<Watchlists />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/orders/:id" element={<OrderDetail />} />
            <Route path="/funds" element={<Funds />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/news" element={<News />} />
            <Route path="/news/:id" element={<NewsDetail />} />
            <Route path="/tools" element={<Tools />} />
            <Route path="/profile" element={<Profile />} />
            <Route element={<RequireRole roles={['ADMIN', 'SUPER_ADMIN']} />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminOverview />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="stocks" element={<AdminStocks />} />
                <Route path="orders" element={<AdminOrders />} />
                <Route path="content" element={<AdminContent />} />
              </Route>
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  );
}
