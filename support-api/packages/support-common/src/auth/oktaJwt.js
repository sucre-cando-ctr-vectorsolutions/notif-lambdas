'use strict';

const jwt = require('jsonwebtoken');
const jwksClient = require('jwks-rsa');
const { AuthError } = require('../util/errors');

const AUTH_MODE    = process.env.AUTH_MODE    || 'okta';
const OKTA_ISSUER  = process.env.OKTA_ISSUER  || '';
const OKTA_AUDIENCE = process.env.OKTA_AUDIENCE || '';

// JWKS client cache keyed by issuer URL
const _clientCache = {};

function _getJwksClient(issuer) {
  if (!_clientCache[issuer]) {
    _clientCache[issuer] = jwksClient({
      jwksUri:      `${issuer}/v1/keys`,
      cache:        true,
      cacheMaxEntries: 5,
      cacheMaxAge:  600_000, // 10 min
    });
  }
  return _clientCache[issuer];
}

async function _getSigningKey(client, kid) {
  const key = await client.getSigningKey(kid);
  return key.getPublicKey();
}

/**
 * Verifies an Authorization header value (Bearer <token> or raw token).
 * In AUTH_MODE=none, skips all validation and returns a synthetic payload.
 *
 * @returns {Promise<object>} Decoded JWT payload (or synthetic local-dev payload)
 */
async function verifyToken(authHeader) {
  if (AUTH_MODE === 'none') {
    return { sub: 'local-dev', groups: [], tenants: [] };
  }

  if (!authHeader) {
    throw new AuthError('Missing Authorization header');
  }

  const raw = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;

  let decoded;
  try {
    decoded = jwt.decode(raw, { complete: true });
  } catch {
    throw new AuthError('Invalid token format');
  }

  if (!decoded) throw new AuthError('Invalid token');

  const client = _getJwksClient(OKTA_ISSUER);
  let signingKey;
  try {
    signingKey = await _getSigningKey(client, decoded.header.kid);
  } catch {
    throw new AuthError('Could not retrieve signing key');
  }

  try {
    return jwt.verify(raw, signingKey, {
      issuer:     OKTA_ISSUER,
      audience:   OKTA_AUDIENCE,
      algorithms: ['RS256'],
    });
  } catch (e) {
    throw new AuthError(`Token verification failed: ${e.message}`);
  }
}

/**
 * Asserts that the requesting token is permitted to access the given tenantId.
 * The token is expected to carry allowed tenants in a `tenants` or `groups` claim.
 * Skipped in AUTH_MODE=none.
 */
function assertTenantAccess(tokenPayload, requestedTenantId) {
  if (AUTH_MODE === 'none') return;

  const allowed = tokenPayload.tenants || tokenPayload.groups || [];
  if (allowed.length > 0 && !allowed.includes(requestedTenantId)) {
    throw new AuthError('Access to this tenant is not permitted', 'FORBIDDEN');
  }
}

module.exports = { verifyToken, assertTenantAccess };
