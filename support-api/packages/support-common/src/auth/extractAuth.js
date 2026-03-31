'use strict';

const { verifyToken } = require('./oktaJwt');

/**
 * Extracts the token payload from a Lambda event.
 *
 * Checks for an already-verified payload in the API Gateway authorizer context
 * first (string or object).  Falls back to direct JWT verification via the
 * Authorization header when no authorizer context is present.
 *
 * @param {object} event - API Gateway proxy event
 * @returns {Promise<object>} Decoded token payload
 */
async function extractTokenPayload(event) {
  const authorizerPayload = event.requestContext &&
    event.requestContext.authorizer &&
    event.requestContext.authorizer.tokenPayload;

  if (authorizerPayload) {
    return typeof authorizerPayload === 'string'
      ? JSON.parse(authorizerPayload)
      : authorizerPayload;
  }

  return verifyToken((event.headers || {})['authorization']);
}

module.exports = { extractTokenPayload };
