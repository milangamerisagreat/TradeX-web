
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function csrfProtection(req, res, next) {
  const origin = req.get('origin');

  // Reject requests without an Origin header.
  if (!origin) {
    return next(AppError.forbidden('Invalid request origin'));
  }

  const allowedOrigins = [
    env.clientUrl,
  ].filter(Boolean);

  if (!allowedOrigins.includes(origin)) {
    return next(AppError.forbidden('Invalid request origin'));
  }

  next();
}
