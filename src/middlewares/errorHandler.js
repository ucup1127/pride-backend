import { env } from '../config/env.js';
import { fail } from '../utils/response.js';
import { error as logError } from '../utils/logger.js';

export function errorHandler(err, req, res, _next) {
  logError(err);
  const status = err.status || 500;
  const isUnexpectedServerError = status >= 500 && !err.status;
  const message = isUnexpectedServerError && env.NODE_ENV === 'production'
    ? 'Terjadi kesalahan pada server.'
    : (err.message || 'Internal Server Error');
  return fail(res, status, message);
}
