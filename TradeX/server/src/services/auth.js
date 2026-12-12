import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { signAccessToken, newRefreshToken, hashToken, newOtp } from '../utils/tokens.js';
import { applyWallet } from './wallet.js';
import { sendEmail } from './email.js';
import { disconnectSessionSockets } from '../sockets/index.js';

const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown, so "no such user" takes about as long as "wrong password".
const DUMMY_HASH = bcrypt.hashSync('tradex-dummy-password', BCRYPT_ROUNDS);

const refreshExpiry = () => new Date(Date.now() + env.refreshTokenTtlDays * 86400_000);

const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  role: u.role,
  status: u.status,
  emailVerified: u.emailVerified,
  fullName: u.profile?.fullName ?? null,
  photoUrl: u.profile?.photoUrl ?? null,
  theme: u.profile?.theme ?? 'light',
});

// Creates (or continues) a session + refresh token and signs an access token.
async function issueTokens(user, ctx, { sessionId, familyId } = {}) {
  const session = sessionId
    ? await prisma.loginSession.update({ where: { id: sessionId }, data: { lastActiveAt: new Date() } })
    : await prisma.loginSession.create({ data: { userId: user.id, ipAddress: ctx.ip, userAgent: ctx.userAgent?.slice(0, 250) } });

  const { raw, hash } = newRefreshToken();
  await prisma.refreshToken.create({
    data: { userId: user.id, sessionId: session.id, tokenHash: hash, familyId: familyId ?? crypto.randomUUID(), expiresAt: refreshExpiry() },
  });
  const accessToken = signAccessToken({ userId: user.id, role: user.role, sessionId: session.id });
  return { accessToken, refreshToken: raw };
}

async function createCode(userId, type, ttlMinutes) {
  await prisma.verificationToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } }); // invalidate older codes
  const code = newOtp();
  await prisma.verificationToken.create({
    data: { userId, type, codeHash: hashToken(code), expiresAt: new Date(Date.now() + ttlMinutes * 60000) },
  });
  return code;
}

async function consumeCode(userId, type, code) {
  const MAX_ATTEMPTS = 5;
  const now = new Date();

  const row = await prisma.verificationToken.findFirst({
    where: {
      userId,
      type,
      usedAt: null,
      expiresAt: { gt: now },
      attempts: { lt: MAX_ATTEMPTS },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!row) {
    throw AppError.badRequest('Invalid or expired code');
  }

  const isValid = row.codeHash === hashToken(String(code));

  if (!isValid) {
    const result = await prisma.verificationToken.updateMany({
      where: {
        id: row.id,
        usedAt: null,
        attempts: row.attempts,
        expiresAt: { gt: now },
      },
      data: {
        attempts: { increment: 1 },
        ...(row.attempts + 1 >= MAX_ATTEMPTS
          ? { usedAt: now }
          : {}),
      },
    });

    if (result.count !== 1) {
      throw AppError.badRequest('Invalid or expired code');
    }

    throw AppError.badRequest('Invalid or expired code');
  }

  const result = await prisma.verificationToken.updateMany({
    where: {
      id: row.id,
      usedAt: null,
      attempts: row.attempts,
      expiresAt: { gt: now },
    },
    data: {
      usedAt: now,
    },
  });

  if (result.count !== 1) {
    throw AppError.badRequest('Invalid or expired code');
  }
}

export async function register({ email, password, fullName, phone }, ctx) {
  const exists = await prisma.user.findFirst({ where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] } });
  if (exists) throw AppError.conflict('An account with this email or phone already exists');

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await prisma.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: {
        email, phone: phone || null, passwordHash,
        profile: { create: { fullName } },
        wallet: { create: {} },
        portfolio: { create: {} },
        watchlists: { create: { name: 'My Watchlist' } },
        notifPrefs: { create: { inApp: { ORDER: true, PRICE_ALERT: true, MARKET: true, PORTFOLIO: true, IPO: true, SYSTEM: true }, email: { ORDER: false } } },
      },
      include: { profile: true },
    });
    if (env.signupVirtualFunds > 0) {
      await applyWallet(tx, u.id, { direction: 'CREDIT', type: 'DEPOSIT', amount: env.signupVirtualFunds, description: 'Welcome virtual funds (simulated)' });
    }
    return u;
  });

  const code = await createCode(user.id, 'EMAIL_VERIFY', 30);
  await sendEmail({ to: email, subject: 'Verify your TradeX email', text: `Your TradeX verification code is ${code}. It expires in 30 minutes.` });

  const tokens = await issueTokens(user, ctx);
  return { user: publicUser(user), ...tokens };
}

export async function login({ email, password }, ctx) {
  const user = await prisma.user.findUnique({ where: { email }, include: { profile: true } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw AppError.unauthorized('Incorrect email or password');
  if (user.status !== 'ACTIVE') throw AppError.forbidden('This account is not active. Contact support.');
  const tokens = await issueTokens(user, ctx);
  return { user: publicUser(user), ...tokens };
}

// Refresh-token rotation: each refresh token works ONCE. Reusing an old one means it may have been
// stolen, so we revoke the whole token family and session.

export async function refresh(rawToken, ctx) {
  if (!rawToken) {
    throw AppError.unauthorized('No refresh token');
  }

  const now = new Date();

  const row = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: {
      user: {
        include: { profile: true },
      },
    },
  });

  if (!row) {
    throw AppError.unauthorized('Invalid refresh token');
  }

  // Reuse detection: an already-revoked token was presented again.
  if (row.revokedAt) {
    await prisma.$transaction([
      prisma.refreshToken.updateMany({
        where: {
          familyId: row.familyId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      }),
      prisma.loginSession.updateMany({
        where: {
          id: row.sessionId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      }),
    ]);

    throw AppError.unauthorized(
      'Session was revoked, please sign in again'
    );
  }

  const session = await prisma.loginSession.findUnique({
    where: { id: row.sessionId },
  });

  if (
    row.expiresAt <= now ||
    !session ||
    session.revokedAt ||
    row.user.status !== 'ACTIVE'
  ) {
    throw AppError.unauthorized('Session expired');
  }

  // Atomic compare-and-set: only one concurrent request can win.
  const rotation = await prisma.refreshToken.updateMany({
    where: {
      id: row.id,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    data: {
      revokedAt: now,
    },
  });

  if (rotation.count !== 1) {
    throw AppError.unauthorized(
      'Refresh token already used or expired'
    );
  }

  const tokens = await issueTokens(row.user, ctx, {
    sessionId: row.sessionId,
    familyId: row.familyId,
  });

  return {
    user: publicUser(row.user),
    ...tokens,
  };
}

export async function logout(rawToken) {
  if (!rawToken) return;

  const row = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
  });

  if (!row) return;

  await prisma.$transaction([
    prisma.refreshToken.updateMany({
      where: { sessionId: row.sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.loginSession.updateMany({
      where: { id: row.sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  disconnectSessionSockets(row.sessionId);
}

export async function me(userId) {
  const u = await prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
  if (!u) throw AppError.notFound('User not found');
  return publicUser(u);
}

export async function updateProfile(userId, { fullName, theme }) {
  await prisma.userProfile.update({ where: { userId }, data: { ...(fullName ? { fullName } : {}), ...(theme ? { theme } : {}) } });
  return me(userId);
}

export async function changePassword(userId, { currentPassword, newPassword }, sessionId) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!(await bcrypt.compare(currentPassword, u.passwordHash))) throw AppError.badRequest('Current password is incorrect');
  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    // sign out every OTHER device
    prisma.loginSession.updateMany({ where: { userId, id: { not: sessionId }, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
}

export async function forgotPassword(email) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    const code = await createCode(user.id, 'PASSWORD_RESET', 15);
    await sendEmail({ to: email, subject: 'Reset your TradeX password', text: `Your password reset code is ${code}. It expires in 15 minutes. If you did not request this, ignore this email.` });
  }
  // Same response either way, so attackers cannot discover which emails are registered.
}

export async function resetPassword({ email, code, newPassword }) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw AppError.badRequest('Invalid or expired code');
  await consumeCode(user.id, 'PASSWORD_RESET', code);
  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.loginSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
}

export async function verifyEmail(userId, code) {
  await consumeCode(userId, 'EMAIL_VERIFY', code);
  await prisma.user.update({ where: { id: userId }, data: { emailVerified: true } });
}

export async function resendVerification(userId) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (u.emailVerified) throw AppError.badRequest('Email already verified');
  const code = await createCode(userId, 'EMAIL_VERIFY', 30);
  await sendEmail({ to: u.email, subject: 'Verify your TradeX email', text: `Your TradeX verification code is ${code}.` });
}

export const listSessions = (userId) =>
  prisma.loginSession.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 20,
    select: { id: true, ipAddress: true, userAgent: true, createdAt: true, lastActiveAt: true, revokedAt: true } });

export async function revokeSession(userId, id) {
  const now = new Date();

  const r = await prisma.loginSession.updateMany({
    where: {
      id,
      userId,
      revokedAt: null,
    },
    data: { revokedAt: now },
  });

  if (!r.count) {
    throw AppError.notFound('Session not found');
  }

  await prisma.refreshToken.updateMany({
    where: {
      sessionId: id,
      revokedAt: null,
    },
    data: { revokedAt: now },
  });

  disconnectSessionSockets(id);
}
