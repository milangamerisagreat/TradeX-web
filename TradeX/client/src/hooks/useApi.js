import { useCallback, useEffect, useState } from 'react';
import { errMsg } from '../services/api.js';

// const { data, loading, error, reload } = useApi(() => api.get('/x'), [dep]);
// `fn` must return an axios promise; data is the server's `data` field.
export function useApi(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async (silent = false) => {
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fn();
      setState({ data: res.data.data, loading: false, error: null });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: errMsg(e) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { run(); }, [run]);
  return { ...state, reload: () => run(), refresh: () => run(true), setData: (data) => setState((s) => ({ ...s, data })) };
}
