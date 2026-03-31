'use strict';

/**
 * Centralized configuration module.
 *
 * Reads all environment variables in one place with defaults, type coercion,
 * and production validation.  Exports a frozen config object so that no handler
 * needs to touch process.env directly.
 */

const _env = (key, fallback = '') => process.env[key] || fallback;
const _int = (key, fallback) => {
  const raw = process.env[key];
  if (raw == null || raw === '') return fallback;
  const n = parseInt(raw, 10);
  return isNaN(n) ? fallback : n;
};

function _parseExtraHeaders(raw) {
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

function _parseCorsOrigins(raw) {
  if (!raw) return ['http://localhost:5173'];
  return raw.split(',').map(s => s.trim()).filter(Boolean);
}

// ── Build config ──────────────────────────────────────────────────────────────

function buildConfig() {
  const nodeEnv  = _env('NODE_ENV', 'development');
  const authMode = _env('AUTH_MODE', 'okta');

  // ── Production guards ────────────────────────────────────────────────────
  if (nodeEnv === 'production') {
    if (authMode === 'none') {
      throw new Error('AUTH_MODE=none is not allowed in production');
    }
    if (!process.env.OKTA_ISSUER) {
      throw new Error('OKTA_ISSUER is required in production');
    }
    if (!process.env.GRAPHQL_SECRET_ARN) {
      throw new Error('GRAPHQL_SECRET_ARN is required in production');
    }
  }

  const config = {
    graphql: {
      secretArn:        _env('GRAPHQL_SECRET_ARN'),
      endpoint:         _env('GRAPHQL_ENDPOINT', 'http://localhost:4000/graphql'),
      vtpPrincipal:     _env('VTP_PRINCIPAL'),
      authHeaderName:   _env('GRAPHQL_AUTH_HEADER_NAME', 'x-api-key'),
      authHeaderValue:  _env('GRAPHQL_AUTH_HEADER_VALUE'),
      extraHeaders:     _parseExtraHeaders(process.env.GRAPHQL_EXTRA_HEADERS),
      timeoutMs:        _int('GRAPHQL_TIMEOUT_MS', 10000),
    },
    auth: {
      mode:         authMode,
      oktaIssuer:   _env('OKTA_ISSUER'),
      oktaAudience: _env('OKTA_AUDIENCE'),
    },
    guardrails: {
      maxRecipients:   _int('MAX_RECIPIENTS', 25),
      maxPageSize:     _int('MAX_PAGE_SIZE', 100),
      defaultPageSize: _int('DEFAULT_PAGE_SIZE', 100),
    },
    app: {
      applicationId:   _env('APPLICATION_ID'),
      taxonomyVersion: _env('TAXONOMY_VERSION', 'v1'),
      rulesBucket:     _env('RULES_BUCKET'),
      rulesKey:        _env('RULES_KEY'),
      rulesPath:       _env('RULES_PATH'),
    },
    server: {
      port:        _int('PORT', 3000),
      logLevel:    _env('LOG_LEVEL', 'info'),
      nodeEnv,
      corsOrigins: _parseCorsOrigins(process.env.CORS_ORIGINS),
    },
  };

  return Object.freeze(config);
}

const config = buildConfig();

module.exports = config;
