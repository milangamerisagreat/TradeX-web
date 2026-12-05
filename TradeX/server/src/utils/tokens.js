import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const signAccessToken = ({ userId, role, sessionId }) =>
  jwt.sign({ sub: userId, role, sid: sessionId }, env.jwtAccessSecret, { expiresIn: env.accessTokenTtl });

export const verifyAccessToken = (token) => jwt.verify(token, env.jwtAccessSecret);

// Refresh tokens are random opaque strings. We store only a SHA-256 hash, so a DB leak is not a token leak.
export const hashToken = (raw) => crypto.createHash('sha256').update(raw).digest('hex');
export const newRefreshToken = () => {
  const raw = crypto.randomBytes(48).toString('hex');
  return { raw, hash: hashToken(raw) };
};
export const newOtp = () => String(crypto.randomInt(100000, 1000000));
