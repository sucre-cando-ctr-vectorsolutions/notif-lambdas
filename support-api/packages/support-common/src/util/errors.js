'use strict';

class AppError extends Error {
  constructor(code, message, statusCode = 500, details = null) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

class ValidationError extends AppError {
  constructor(message, details = null) {
    super('VALIDATION_ERROR', message, 400, details);
    this.name = 'ValidationError';
  }
}

class AuthError extends AppError {
  constructor(message, code = 'UNAUTHORIZED') {
    super(code, message, code === 'FORBIDDEN' ? 403 : 401);
    this.name = 'AuthError';
  }
}

class UpstreamError extends AppError {
  /**
   * @param {string}  message         - Error description
   * @param {string}  correlationId   - Request/correlation ID
   * @param {object}  [opts]          - Additional options
   * @param {boolean} [opts.retryable] - Whether the error is transient and retryable
   */
  constructor(message, correlationId = null, opts = {}) {
    super('UPSTREAM_ERROR', message, 502, correlationId ? { correlationId } : null);
    this.name = 'UpstreamError';
    this.retryable = opts.retryable != null ? opts.retryable : false;
  }
}

/**
 * Converts an AppError (or unknown error) to a { statusCode, body } pair
 * suitable for returning from a Lambda handler or Express route.
 */
function toErrorResponse(requestId, error) {
  const statusCode = error.statusCode || 500;
  const body = {
    requestId,
    error: {
      code: error.code || 'INTERNAL_ERROR',
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    },
  };
  return { statusCode, body };
}

/**
 * Convenience wrapper that calls toErrorResponse and JSON-stringifies the body,
 * returning a Lambda-ready { statusCode, body: string } response object.
 *
 * Replaces the repeated pattern:
 *   const { statusCode, body: errBody } = toErrorResponse(requestId, err);
 *   return { statusCode, body: JSON.stringify(errBody) };
 */
function errorResponse(requestId, error) {
  const { statusCode, body } = toErrorResponse(requestId, error);
  return { statusCode, body: JSON.stringify(body) };
}

module.exports = { AppError, ValidationError, AuthError, UpstreamError, toErrorResponse, errorResponse };
