import { useEffect, useState } from 'react';
import axios from 'axios';

const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
let cache = null;
let pending = null;

// Public server config: trading mode (paper/live), feature flags, and licence details (null until configured).
export function useAppConfig() {
  const [cfg, setCfg] = useState(cache);
  useEffect(() => {
    if (cache) return;
    pending ??= axios.get(`${base}/config/public`).then((r) => r.data.data).catch(() => null);
    pending.then((c) => { cache = c; setCfg(c); });
  }, []);
  return cfg;
}
