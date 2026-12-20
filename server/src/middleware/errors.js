export function notFound(req, res) {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found.' } });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const fail = (status, code, message, details) => res.status(status).json({ success: false, error: { code, message, ...(details ? { details } : {}) } });
  if (err.name === 'ZodError') return fail(400, 'VALIDATION_ERROR', 'Check the submitted fields.', err.issues.map(i => ({ field: i.path.join('.'), message: i.message })));
  if (err.name === 'ValidationError') return fail(400, 'VALIDATION_ERROR', 'Check the submitted fields.', Object.values(err.errors).map(e => ({ field: e.path, message: e.message })));
  if (err.name === 'CastError') return fail(400, 'BAD_REQUEST', 'Invalid resource ID.');
  if (err.name === 'MongoServerError' && err.code === 11000) return fail(409, 'CONFLICT', 'A record with that value already exists.');
  console.error(err);
  fail(500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
}
