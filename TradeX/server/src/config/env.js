import 'dotenv/config';

// A value is a "placeholder" if it is empty or still contains the <<...>> marker from .env.example.
export const isPlaceholder = (v) => !v || String(v).includes('<<');

const required = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
const missing = required.filter((k) => isPlaceholder(process.env[k]));
if (missing.length) {
  console.error(
    `\n[config] These variables in server/.env are missing or still placeholders: ${missing.join(', ')}\n` +
      `         Copy .env.example to .env and replace every <<PLACEHOLDER>> you need.\n`
  );
  process.exit(1);
}

const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const bool = (v, d) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: num(process.env.PORT, 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshTokenTtlDays: num(process.env.REFRESH_TOKEN_TTL_DAYS, 7),

  marketProvider: (process.env.MARKET_DATA_PROVIDER || 'demo').toLowerCase(),
  marketApiKey: process.env.MARKET_DATA_API_KEY,
  marketBaseUrl: process.env.MARKET_DATA_BASE_URL,
  marketPollMs: num(process.env.MARKET_POLL_INTERVAL_MS, 3000),
  demoIgnoreMarketHours: bool(process.env.DEMO_IGNORE_MARKET_HOURS, true),

  newsApiKey: process.env.NEWS_API_KEY,
  newsBaseUrl: process.env.NEWS_API_BASE_URL || 'https://newsapi.org/v2',

  smtp: {
    host: process.env.SMTP_HOST,
    port: num(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.EMAIL_FROM || 'TradeX <no-reply@tradex.local>',
  },

  // ---- Broker / licence (Part 2). Paper mode needs none of these. ----
  broker: {
    mode: (process.env.BROKER_MODE || 'paper').toLowerCase(),
    companyName: process.env.BROKER_COMPANY_NAME,
    sebiRegNo: process.env.BROKER_SEBI_REG_NO,
    exchangeMemberCodes: process.env.BROKER_EXCHANGE_MEMBER_CODES,
    grievanceEmail: process.env.BROKER_GRIEVANCE_EMAIL,
    complianceEmail: process.env.BROKER_COMPLIANCE_EMAIL,
    apiKey: process.env.BROKER_API_KEY,
    apiSecret: process.env.BROKER_API_SECRET,
    baseUrl: process.env.BROKER_BASE_URL,
  },

  signupVirtualFunds: num(process.env.SIGNUP_VIRTUAL_FUNDS, 100000),
  maxDepositPerTxn: num(process.env.MAX_DEPOSIT_PER_TXN, 1000000),
};

// True only when real licence details (not placeholders) have been entered.
env.licenceConfigured = !isPlaceholder(env.broker.companyName) && !isPlaceholder(env.broker.sebiRegNo);

// Safety gate: live trading can never start by accident.
if (env.broker.mode === 'live') {
  const missingLive = [];
  if (!env.licenceConfigured) missingLive.push('BROKER_COMPANY_NAME / BROKER_SEBI_REG_NO');
  if (isPlaceholder(env.broker.apiKey)) missingLive.push('BROKER_API_KEY');
  if (isPlaceholder(env.broker.apiSecret)) missingLive.push('BROKER_API_SECRET');
  if (isPlaceholder(env.broker.baseUrl)) missingLive.push('BROKER_BASE_URL');
  if (missingLive.length) {
    console.error(`\n[config] BROKER_MODE=live requires: ${missingLive.join(', ')}.\n         Set BROKER_MODE=paper to run the simulation.\n`);
    process.exit(1);
  }
}
