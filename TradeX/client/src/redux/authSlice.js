import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, errMsg, refreshSession, setAccessToken } from '../services/api.js';

// App start: try to restore the session from the refresh-token cookie.
export const bootstrap = createAsyncThunk('auth/bootstrap', async () => refreshSession());
// rejectWithValue lets the page show the SERVER's message (e.g. "Incorrect email or password").
export const login = createAsyncThunk('auth/login', async (body, { rejectWithValue }) => {
  try { return (await api.post('/auth/login', body)).data.data; } catch (e) { return rejectWithValue(errMsg(e)); }
});
export const register = createAsyncThunk('auth/register', async (body, { rejectWithValue }) => {
  try { return (await api.post('/auth/register', body)).data.data; } catch (e) { return rejectWithValue(errMsg(e)); }
});
export const logout = createAsyncThunk('auth/logout', async () => { try { await api.post('/auth/logout'); } catch { /* ignore */ } });
export const fetchMe = createAsyncThunk('auth/me', async () => (await api.get('/users/me')).data.data);

const slice = createSlice({
  name: 'auth',
  initialState: { user: null, token: null, ready: false },
  reducers: { clear: (s) => { s.user = null; s.token = null; setAccessToken(null); } },
  extraReducers: (b) => {
    const setSession = (s, { payload }) => { s.user = payload.user; s.token = payload.accessToken; setAccessToken(payload.accessToken); };
    b.addCase(bootstrap.fulfilled, (s, a) => { setSession(s, a); s.ready = true; });
    b.addCase(bootstrap.rejected, (s) => { s.ready = true; });
    b.addCase(login.fulfilled, setSession);
    b.addCase(register.fulfilled, setSession);
    b.addCase(logout.fulfilled, (s) => { s.user = null; s.token = null; setAccessToken(null); });
    b.addCase(fetchMe.fulfilled, (s, a) => { s.user = a.payload; });
  },
});
export const { clear } = slice.actions;
export default slice.reducer;
