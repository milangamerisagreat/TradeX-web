import { env } from '../../config/env.js';
import { paperBroker } from './paperBroker.js';
import { liveBroker } from './liveBroker.js';

// One switch for the whole app: BROKER_MODE=paper (Part 1) or live (Part 2).
export const getBroker = () => (env.broker.mode === 'live' ? liveBroker : paperBroker);
