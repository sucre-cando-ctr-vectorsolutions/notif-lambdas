'use strict';

const { SECURITY_HEADERS } = require('support-common/src/util/securityHeaders');

/**
 * Adapts an Express req/res pair to/from the AWS API Gateway proxy event format,
 * allowing the same Lambda handlers to be called from Express in local dev.
 */

/**
 * Builds an API Gateway-compatible event object from an Express request.
 * @param {import('express').Request} req
 * @param {object} pathParameters - req.params from Express route
 * @returns {object}
 */
function buildEvent(req, pathParameters) {
  return {
    httpMethod:            req.method,
    path:                  req.path,
    headers:               req.headers,
    pathParameters:        pathParameters || {},
    queryStringParameters: req.query || {},
    body:                  (req.method !== 'GET' && req.body)
                             ? JSON.stringify(req.body)
                             : null,
    requestContext: {
      requestId: req.requestId || '',
      authorizer: {
        tokenPayload: JSON.stringify(req.tokenPayload || {}),
      },
    },
  };
}

/**
 * Builds a minimal Lambda context object from an Express request.
 * @param {import('express').Request} req
 * @returns {object}
 */
function buildContext(req) {
  return {
    awsRequestId:           req.requestId || '',
    functionName:           'local-dev',
    remainingTimeInMillis:  () => 30_000,
  };
}

/**
 * Calls a Lambda handler with the Express request, writing the handler's
 * response back to the Express response object.
 *
 * @param {Function} handler          - Lambda handler (event, context) => Promise<{statusCode, body}>
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 * @param {object}  pathParameters    - req.params
 */
async function adapt(handler, req, res, pathParameters) {
  const event   = buildEvent(req, pathParameters);
  const context = buildContext(req);

  const result     = await handler(event, context);
  const statusCode = result.statusCode || 200;
  const body       = typeof result.body === 'string'
    ? JSON.parse(result.body)
    : (result.body || {});

  // Apply security headers from the Lambda response (if any) to Express
  const lambdaHeaders = { ...SECURITY_HEADERS, ...(result.headers || {}) };
  for (const [key, value] of Object.entries(lambdaHeaders)) {
    res.setHeader(key, value);
  }

  res.status(statusCode).json(body);
}

module.exports = { adapt, buildEvent, buildContext };
