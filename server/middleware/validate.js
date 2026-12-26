import { AppError } from '../utils/AppError.js';

export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const formatted = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      const first = formatted[0];
      const msg = first
        ? first.path && !first.message.toLowerCase().includes(first.path.toLowerCase())
          ? `${first.path}: ${first.message}`
          : first.message
        : 'Validation failed';
      return next(new AppError(msg, 400, 'VALIDATION_ERROR', formatted));
    }
    req.validatedBody = result.data;
    return next();
  };
}
