import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { connectSocket, disconnectSocket } from '../services/socket.js';
import { bumpUnread } from '../redux/uiSlice.js';
import { toast } from '../redux/store.js';

const Ctx = createContext({ byId: {}, indices: [], connected: false });
export const useLive = () => useContext(Ctx);

// Opens the Socket.IO connection once the user is signed in and keeps the latest quote per stock.
export function LiveProvider({ children }) {
  const token = useSelector((s) => s.auth.token);
  const dispatch = useDispatch();
  const [byId, setById] = useState({});
  const [indices, setIndices] = useState([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!token) return undefined;
    const socket = connectSocket(token);
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('price:batch', ({ quotes, indices: idx }) => {
      setById((prev) => { const next = { ...prev }; for (const q of quotes) next[q.stockId] = q; return next; });
      if (idx?.length) setIndices(idx);
    });
    socket.on('notification:new', (n) => { dispatch(bumpUnread()); toast.info(n.title); });
    return () => { socket.removeAllListeners(); disconnectSocket(); setConnected(false); };
  }, [token, dispatch]);

  const value = useMemo(() => ({ byId, indices, connected }), [byId, indices, connected]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Merge a REST stock object with the newest websocket quote (if any).
export function useLiveStock(stock) {
  const { byId } = useLive();
  const q = stock ? byId[stock.id] : null;
  return q ? { ...stock, lastPrice: q.lastPrice, change: q.change, changePct: q.changePct } : stock;
}
