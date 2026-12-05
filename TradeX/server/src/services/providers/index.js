import { env } from '../../config/env.js';
import { createDemoProvider } from './demoProvider.js';
import { createRealProvider } from './realProvider.js';

// Provider abstraction: the rest of the app only calls provider.start(onTick).
// To add another provider, create a file with the same shape and register it here.
export function getProvider() {
  return env.marketProvider === 'real' ? createRealProvider() : createDemoProvider();
}
