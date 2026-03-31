'use strict';

/**
 * Default security headers applied to all API responses.
 * Used by both the Express middleware and Lambda handler responses.
 */
const SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options':        'DENY',
  'Cache-Control':          'no-store',
});

/**
 * Merges security headers into a Lambda-style response object.
 * Returns a new object — does not mutate the input.
 *
 * @param {{ statusCode: number, body: string, headers?: object }} response
 * @returns {{ statusCode: number, body: string, headers: object }}
 */
function withSecurityHeaders(response) {
  return {
    ...response,
    headers: {
      ...SECURITY_HEADERS,
      ...(response.headers || {}),
    },
  };
}

module.exports = { SECURITY_HEADERS, withSecurityHeaders };
