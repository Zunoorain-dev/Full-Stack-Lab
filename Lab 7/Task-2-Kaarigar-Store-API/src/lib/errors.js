// Error type + Express middleware that turns every error into the same JSON shape:
// { success: false, error: { code, message, fields? } }

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }

  static badRequest(message, fields) {
    return new ApiError(400, 'VALIDATION_ERROR', message, fields);
  }

  static notFound(what, id) {
    return new ApiError(404, 'NOT_FOUND', `${what} ${id} was not found`);
  }

  static conflict(message) {
    return new ApiError(409, 'CONFLICT', message);
  }

  static unauthorized(message = 'Please log in first') {
    return new ApiError(401, 'UNAUTHORIZED', message);
  }

  static forbidden(message = 'You are not allowed to do this') {
    return new ApiError(403, 'FORBIDDEN', message);
  }
}

export function notFoundRoute(req, res) {
  res.status(404).json({
    success: false,
    error: { code: 'ROUTE_NOT_FOUND', message: `No route for ${req.method} ${req.originalUrl}` }
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, error: { code: 'BAD_JSON', message: 'Body is not valid JSON' } });
  }
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message, ...(err.fields && { fields: err.fields }) }
    });
  }
  console.error(err);
  return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Something went wrong' } });
}
