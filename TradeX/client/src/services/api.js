import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

// The access token lives only in memory (not localStorage) so XSS cannot steal it.
// The refresh token is an HTTP-only cookie managed by the server.
let accessToken = null;
let onAuthFailure = () => {};
export const setAccessToken = (t) => { accessToken = t; };
export const getAccessToken = () => accessToken;
export const setAuthFailureHandler = (fn) => { onAuthFailure = fn; };

export const api = axios.create({ baseURL, withCredentials: true });

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// On a 401, try ONE silent refresh (shared between parallel requests), then retry the original request.
let refreshing = null;
export const refreshSession = () => {
  refreshing ??= axios.post(`${baseURL}/auth/refresh`, null, { withCredentials: true })
    .then((r) => { accessToken = r.data.data.accessToken; return r.data.data; })
    .finally(() => { refreshing = null; });
  return refreshing;
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const isAuthCall = original?.url?.includes('/auth/');
    if (error.response?.status === 401 && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        await refreshSession();
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch {
        onAuthFailure();
      }
    }
    return Promise.reject(error);
  }
);

// Pull a friendly message out of our standard error shape { error: { message, details } }.
export const errMsg = (e) => e?.response?.data?.error?.message || e?.message || 'Something went wrong';
export const fieldErrors = (e) => e?.response?.data?.error?.details || [];
