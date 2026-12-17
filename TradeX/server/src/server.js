import http from 'http';
import { env } from './config/env.js';
import app from './app.js';
import { initSocket } from './sockets/index.js';
import { startMarketFeed } from './jobs/marketFeed.js';
import { prisma } from './config/prisma.js';

const server = http.createServer(app);
initSocket(server);

server.listen(env.port, async () => {
  console.log(`[server] TradeX API listening on https://tradex-web-rzw6.onrender.com/api/v1 (${env.nodeEnv})`);
  try {
    await startMarketFeed();
  } catch (e) {
    console.error('[server] could not start market feed. Did you run the migration and seed?', e.message);
  }
});

const shutdown = async () => { server.close(); await prisma.$disconnect(); process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
