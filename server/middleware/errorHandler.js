import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
  });
}

export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || (err.name === 'MulterError' ? 400 : 500);
  const code = err.code || (err.name === 'MulterError' ? 'UPLOAD_ERROR' : 'INTERNAL_ERROR');

  if (env.nodeEnv !== 'production' && statusCode >= 500) {
    console.error('[Backend Error]', err);
  }

  const safeMessage =
    statusCode >= 500 && env.nodeEnv === 'production'
      ? 'An unexpected error occurred. Please try again.'
      : err.message || 'An unexpected error occurred.';

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message: safeMessage,
      ...(err.details ? { details: err.details } : {}),
    },
  });
}
