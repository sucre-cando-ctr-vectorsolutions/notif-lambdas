'use strict';

// node-fetch v2 (CJS) routes through Node's http module, making it
// compatible with nock for testing and usable in Node 18+ Lambda.
const fetch = require('node-fetch');
const http  = require('http');
const https = require('https');

const { UpstreamError } = require('../util/errors');
const { getSecret }     = require('../util/secrets');
const config            = require('../util/config');

// Module-level keep-alive agents — reused across Lambda invocations (warm starts)
const httpAgent  = new http.Agent({ keepAlive: true });
const httpsAgent = new https.Agent({ keepAlive: true });

// Resolved config from Secrets Manager (populated on first call)
let _resolvedConfig = null;

/**
 * Loads GraphQL config from Secrets Manager (once per cold start).
 * Falls back to centralized config values when no secret ARN is configured.
 * Secret values take precedence over config when present.
 *
 * Expected secret JSON shape:
 *   { "graphqlEndpoint": "https://...", "vtpPrincipal": "..." }
 */
async function _resolveConfig() {
  if (_resolvedConfig) return _resolvedConfig;

  const secret = await getSecret(config.graphql.secretArn);

  _resolvedConfig = {
    endpoint:     (secret && secret.graphqlEndpoint) || config.graphql.endpoint,
    vtpPrincipal: (secret && secret.vtpPrincipal)    || config.graphql.vtpPrincipal,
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

  const resolved = await _resolveConfig();

  const headers = {
    'content-type':    'application/json',
    'x-request-id':    requestId || '',
    'x-vtp-principal': resolved.vtpPrincipal,
    [config.graphql.authHeaderName]: config.graphql.authHeaderValue,
    ...config.graphql.extraHeaders,
  };

  // Select keep-alive agent based on endpoint protocol
  const agent = resolved.endpoint.startsWith('https') ? httpsAgent : httpAgent;

  // Set up AbortController for request timeout
  const timeoutMs = config.graphql.timeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const start = Date.now();
  let resp;
  try {
    resp = await fetch(resolved.endpoint, {
      method:  'POST',
      headers,
      body:    JSON.stringify({ query, variables }),
      signal:  controller.signal,
      agent,
    });
  } catch (e) {
    clearTimeout(timer);
    if (e.name === 'AbortError') {
      const err = new UpstreamError(`GraphQL timeout after ${timeoutMs}ms`, requestId, { retryable: true });
      if (logger) logger.error('graphql_error', { error: err.message, retryable: err.retryable });
      throw err;
    }
    const err = new UpstreamError(`GraphQL network error: ${e.message}`, requestId, { retryable: true });
    if (logger) logger.error('graphql_error', { error: err.message, retryable: err.retryable });
    throw err;
  }
  clearTimeout(timer);

  const gqlMs = Date.now() - start;
  if (logger) logger.info('graphql_call', { durationMs: gqlMs, status: resp.status });

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    const retryable = resp.status >= 500;
    const err = new UpstreamError(
      `GraphQL HTTP ${resp.status}: ${text.slice(0, 200)}`,
      requestId,
      { retryable },
    );
    if (logger) logger.error('graphql_error', { error: err.message, retryable: err.retryable, status: resp.status });
    throw err;
  }

  let json;
  try {
    json = await resp.json();
  } catch (e) {
    const err = new UpstreamError(`GraphQL non-JSON response: ${e.message}`, requestId, { retryable: true });
    if (logger) logger.error('graphql_error', { error: err.message, retryable: err.retryable });
    throw err;
  }

  if (json.errors && json.errors.length > 0) {
    const msg = json.errors.map(e => e.message).join('; ');
    const err = new UpstreamError(`GraphQL errors: ${msg}`, requestId, { retryable: false });
    if (logger) logger.error('graphql_error', { error: err.message, retryable: err.retryable });
    throw err;
  }

  return { data: json.data, gqlMs };
}

module.exports = { executeQuery };
