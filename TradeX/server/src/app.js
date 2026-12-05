import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound } from './middleware/error.js';

// Prisma returns BigInt for volume columns; JSON.stringify cannot handle BigInt natively.
BigInt.prototype.toJSON = function () { return Number(this); };

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true })); // credentials: allow the refresh-token cookie
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api/v1', apiLimiter, routes);
app.use(notFound);
app.use(errorHandler);

export default app;
