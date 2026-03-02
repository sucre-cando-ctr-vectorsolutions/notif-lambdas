'use strict';

// node-fetch v2 (CJS) routes through Node's http module, making it
// compatible with nock for testing and usable in Node 18+ Lambda.
const fetch = require('node-fetch');

const { UpstreamError } = require('../util/errors');

const GRAPHQL_ENDPOINT     = process.env.GRAPHQL_ENDPOINT          || 'http://localhost:4000/graphql';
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

  const headers = {
    'content-type': 'application/json',
    'x-request-id': requestId || '',
    [AUTH_HEADER_NAME]: AUTH_HEADER_VALUE,
    ..._extraHeaders,
  };

  const start = Date.now();
  let resp;
  try {
    resp = await fetch(GRAPHQL_ENDPOINT, {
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
