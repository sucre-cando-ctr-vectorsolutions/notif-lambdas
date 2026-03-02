'use strict';

const { verifyToken } = require('support-common/src/auth/oktaJwt');

/**
 * Lambda authorizer — validates Okta JWT from the Authorization header
 * and returns an IAM policy allowing or denying the request.
 *
 * API Gateway passes the raw token value via `event.authorizationToken`.
 * The verified payload is forwarded to downstream handlers via
 * `context.tokenPayload` (set in the policy's context map).
 */
async function handler(event) {
  const token     = event.authorizationToken;
  const methodArn = event.methodArn;

  let payload;
  try {
    payload = await verifyToken(token);
  } catch {
    return _generatePolicy('user', 'Deny', methodArn, null);
  }

  return _generatePolicy(payload.sub || 'user', 'Allow', methodArn, payload);
}

function _generatePolicy(principalId, effect, resource, payload) {
  const policy = {
    principalId,
    policyDocument: {
      Version: '2012-10-17',
      Statement: [
        {
          Action:   'execute-api:Invoke',
          Effect:   effect,
          Resource: resource,
        },
      ],
    },
  };

  if (payload) {
    policy.context = {
      tokenPayload: JSON.stringify(payload),
    };
  }

  return policy;
}

module.exports = { handler };
