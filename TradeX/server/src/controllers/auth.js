import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import { env } from '../config/env.js';
import * as auth from '../services/auth.js';
import { prisma } from '../config/prisma.js';
import { disconnectSessionSockets } from '../sockets/index.js';

// The refresh token lives ONLY in an HTTP-only cookie, so JavaScript on the page can never read it.
const COOKIE = 'tx_refresh';
const cookieOpts = () => ({
  httpOnly: true, secure: env.isProd, sameSite: env.isProd ? 'none' : 'lax',
  path: '/api/v1/auth', maxAge: env.refreshTokenTtlDays * 86400_000,
});
const ctx = (req) => ({ ip: req.ip, userAgent: req.headers['user-agent'] });
const sendSession = (res, { user, accessToken, refreshToken }, status = 200) => {
  res.cookie(COOKIE, refreshToken, cookieOpts());
  return ok(res, { user, accessToken }, undefined, status);
};

export const register = asyncHandler(async (req, res) => sendSession(res, await auth.register(req.body, ctx(req)), 201));
export const login = asyncHandler(async (req, res) => sendSession(res, await auth.login(req.body, ctx(req))));
export const refresh = asyncHandler(async (req, res) => {
  try {
    return sendSession(res, await auth.refresh(req.cookies[COOKIE], ctx(req)));
  } catch (e) {
    res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
    throw e;
  }
});
export const logout = asyncHandler(async (req, res) => {
  await auth.logout(req.cookies[COOKIE]);
  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
  ok(res, null, 'Signed out');
});
export const me = asyncHandler(async (req, res) => ok(res, await auth.me(req.user.id)));
export const updateProfile = asyncHandler(async (req, res) => ok(res, await auth.updateProfile(req.user.id, req.body)));
export const changePassword = asyncHandler(async (req, res) => { await auth.changePassword(req.user.id, req.body, req.user.sessionId); ok(res, null, 'Password changed'); });
export const forgotPassword = asyncHandler(async (req, res) => { await auth.forgotPassword(req.body.email); ok(res, null, 'If that email is registered, a reset code has been sent'); });
export const resetPassword = asyncHandler(async (req, res) => { await auth.resetPassword(req.body); ok(res, null, 'Password reset. You can sign in now.'); });
export const verifyEmail = asyncHandler(async (req, res) => { await auth.verifyEmail(req.user.id, req.body.code); ok(res, null, 'Email verified'); });
export const resendVerification = asyncHandler(async (req, res) => { await auth.resendVerification(req.user.id); ok(res, null, 'Verification code sent'); });
export const sessions = asyncHandler(async (req, res) => ok(res, (await auth.listSessions(req.user.id)).map((s) => ({ ...s, current: s.id === req.user.sessionId }))));
export const revokeSession = asyncHandler(async (req, res) => { await auth.revokeSession(req.user.id, req.params.id); ok(res, null, 'Session ended'); });
export const dbPing = asyncHandler(async (_req, res) => { await prisma.$queryRaw`SELECT 1`; ok(res, { db: 'up' }); });
