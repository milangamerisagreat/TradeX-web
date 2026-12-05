import { createSlice } from '@reduxjs/toolkit';

const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('tx_theme') : null;
let nextId = 1;

const slice = createSlice({
  name: 'ui',
  initialState: { theme: saved || 'light', toasts: [], unread: 0, walletAvailable: null },
  reducers: {
    setTheme: (s, a) => { s.theme = a.payload; localStorage.setItem('tx_theme', a.payload); },
    pushToast: { reducer: (s, a) => { s.toasts.push(a.payload); }, prepare: (type, message) => ({ payload: { id: nextId++, type, message } }) },
    dismissToast: (s, a) => { s.toasts = s.toasts.filter((t) => t.id !== a.payload); },
    setUnread: (s, a) => { s.unread = a.payload; },
    bumpUnread: (s) => { s.unread += 1; },
    setWalletAvailable: (s, a) => { s.walletAvailable = a.payload; },
  },
});
export const { setTheme, pushToast, dismissToast, setUnread, bumpUnread, setWalletAvailable } = slice.actions;
export default slice.reducer;
