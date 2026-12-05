import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Reads "Authorization: Bearer <accessToken>", verifies it, and attaches req.user.
// It also checks the session is not revoked and the account is still ACTIVE.
export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw AppError.unauthorized();

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw AppError.unauthorized('Session expired');
  }

  const session = await prisma.loginSession.findUnique({
    where: { id: payload.sid },
    include: { user: { select: { id: true, role: true, status: true, email: true } } },
  });
  if (!session || session.revokedAt || session.user.status !== 'ACTIVE') throw AppError.unauthorized('Session is no longer valid');

  req.user = { id: session.user.id, role: session.user.role, email: session.user.email, sessionId: session.id };
  next();
});

// Usage: router.use(authenticate, authorize('ADMIN', 'SUPER_ADMIN'))
export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(AppError.forbidden());
  next();
};
