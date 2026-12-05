import { configureStore } from '@reduxjs/toolkit';
import auth from './authSlice.js';
import ui, { pushToast } from './uiSlice.js';

export const store = configureStore({ reducer: { auth, ui } });

// toast.success("Saved") from anywhere, no hooks needed.
export const toast = {
  success: (m) => store.dispatch(pushToast('success', m)),
  error: (m) => store.dispatch(pushToast('error', m)),
  info: (m) => store.dispatch(pushToast('info', m)),
};
