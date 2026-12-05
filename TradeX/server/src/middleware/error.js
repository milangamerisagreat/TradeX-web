import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export const notFound = (req, _res, next) => next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));

// Central error handler: every error becomes { success:false, error:{ code, message, details } }.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  let status = 500, code = 'INTERNAL_ERROR', message = 'Something went wrong', details;

  if (err instanceof AppError) {
    ({ status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 400; code = 'VALIDATION_ERROR'; message = 'Please check the highlighted fields';
    details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') { status = 409; code = 'DUPLICATE'; message = 'That record already exists'; }
    else if (err.code === 'P2025') { status = 404; code = 'NOT_FOUND'; message = 'Record not found'; }
    else if (err.code === 'P2003') { status = 409; code = 'IN_USE'; message = 'This record is referenced by other data and cannot be removed'; }
  } else if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    status = 401; code = 'UNAUTHORIZED'; message = 'Invalid or expired token';
  }

  if (status === 500) console.error('[error]', err);
  res.status(status).json({
    success: false,
    error: { code, message, ...(details ? { details } : {}), ...(!env.isProd && status === 500 ? { stack: err.stack } : {}) },
  });
};
