'use strict';

// node-fetch v2 (CJS) routes through Node's http module, making it
// compatible with nock for testing and usable in Node 18+ Lambda.
const fetch = require('node-fetch');

const { UpstreamError } = require('../util/errors');
const { getSecret }     = require('../util/secrets');

const GRAPHQL_SECRET_ARN   = process.env.GRAPHQL_SECRET_ARN        || '';
const GRAPHQL_ENDPOINT     = process.env.GRAPHQL_ENDPOINT          || 'http://localhost:4000/graphql';
const VTP_PRINCIPAL        = process.env.VTP_PRINCIPAL             || '';
const AUTH_HEADER_NAME     = process.env.GRAPHQL_AUTH_HEADER_NAME  || 'x-api-key';
const AUTH_HEADER_VALUE    = process.env.GRAPHQL_AUTH_HEADER_VALUE || '';

let _extraHeaders = {};
try {
  if (process.env.GRAPHQL_EXTRA_HEADERS) {
    _extraHeaders = JSON.parse(process.env.GRAPHQL_EXTRA_HEADERS);
  }
} catch {
  // malformed JSON — ignore, log at first use
}

// Resolved config from Secrets Manager (populated on first call)
let _resolvedConfig = null;

/**
 * Loads GraphQL config from Secrets Manager (once per cold start).
 * Falls back to environment variables when no secret ARN is configured.
 *
 * Expected secret JSON shape:
 *   { "graphqlEndpoint": "https://...", "vtpPrincipal": "..." }
 */
async function _resolveConfig() {
  if (_resolvedConfig) return _resolvedConfig;

  const secret = await getSecret(GRAPHQL_SECRET_ARN);

  _resolvedConfig = {
    endpoint:     (secret && secret.graphqlEndpoint) || GRAPHQL_ENDPOINT,
    vtpPrincipal: (secret && secret.vtpPrincipal)    || VTP_PRINCIPAL,
  };

  return _resolvedConfig;
}

/**
 * Executes a GraphQL query against the configured endpoint.
 *
 * @param {string} query       - GraphQL document string
 * @param {object} variables   - Query variables
 * @param {object} opts        - { logger, requestId }
 * @returns {{ data: object, gqlMs: number }}
 */
async function executeQuery(query, variables, opts = {}) {
  const { logger, requestId } = opts;

  const config = await _resolveConfig();

  const headers = {
    'content-type':    'application/json',
    'x-request-id':    requestId || '',
    'x-vtp-principal': config.vtpPrincipal,
    [AUTH_HEADER_NAME]: AUTH_HEADER_VALUE,
    ..._extraHeaders,
  };

  const start = Date.now();
  let resp;
  try {
    resp = await fetch(config.endpoint, {
      method:  'POST',
      headers,
      body:    JSON.stringify({ query, variables }),
    });
  } catch (e) {
    throw new UpstreamError(`GraphQL network error: ${e.message}`, requestId);
  }

  const gqlMs = Date.now() - start;
  if (logger) logger.info('graphql_call', { durationMs: gqlMs, status: resp.status });

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new UpstreamError(
      `GraphQL HTTP ${resp.status}: ${text.slice(0, 200)}`,
      requestId,
    );
  }

  let json;
  try {
    json = await resp.json();
  } catch (e) {
    throw new UpstreamError(`GraphQL non-JSON response: ${e.message}`, requestId);
  }

  if (json.errors && json.errors.length > 0) {
    const msg = json.errors.map(e => e.message).join('; ');
    throw new UpstreamError(`GraphQL errors: ${msg}`, requestId);
  }

  return { data: json.data, gqlMs };
}

module.exports = { executeQuery };
