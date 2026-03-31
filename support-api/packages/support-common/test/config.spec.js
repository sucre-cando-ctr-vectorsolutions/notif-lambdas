'use strict';

/**
 * Tests for the centralized config module (US-A01 & US-A02).
 *
 * Because config.js reads process.env at require-time, we use
 * jest.isolateModules to get a fresh require for each test.
 */

// Save original env so we can restore it
const originalEnv = { ...process.env };

afterEach(() => {
  // Restore env after each test
  process.env = { ...originalEnv };
});

describe('config module', () => {
  function loadConfig(envOverrides = {}) {
    let config;
    // Apply env overrides
    Object.assign(process.env, envOverrides);
    jest.isolateModules(() => {
      config = require('../src/util/config');
    });
    return config;
  }

  test('exports frozen config with all sections', () => {
    const config = loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'none' });
    expect(config).toHaveProperty('graphql');
    expect(config).toHaveProperty('auth');
    expect(config).toHaveProperty('guardrails');
    expect(config).toHaveProperty('app');
    expect(config).toHaveProperty('server');
    expect(Object.isFrozen(config)).toBe(true);
  });

  test('graphql section has correct defaults', () => {
    // Clear GRAPHQL_ENDPOINT so the default is used
    delete process.env.GRAPHQL_ENDPOINT;
    const config = loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'none' });
    expect(config.graphql.endpoint).toBe('http://localhost:4000/graphql');
    expect(config.graphql.authHeaderName).toBe('x-api-key');
    expect(config.graphql.timeoutMs).toBe(10000);
  });

  test('auth section reads AUTH_MODE', () => {
    const config = loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'none' });
    expect(config.auth.mode).toBe('none');
  });

  test('guardrails has numeric coercion', () => {
    const config = loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'none', MAX_RECIPIENTS: '50' });
    expect(config.guardrails.maxRecipients).toBe(50);
    expect(typeof config.guardrails.maxRecipients).toBe('number');
  });

  test('server.port is a number', () => {
    const config = loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'none', PORT: '8080' });
    expect(config.server.port).toBe(8080);
    expect(typeof config.server.port).toBe('number');
  });

  test('corsOrigins parses comma-separated string', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      AUTH_MODE: 'none',
      CORS_ORIGINS: 'http://localhost:5173,http://localhost:3000',
    });
    expect(config.server.corsOrigins).toEqual(['http://localhost:5173', 'http://localhost:3000']);
  });

  // ── US-A02: AUTH_MODE production guard ──────────────────────────────────

  test('throws if AUTH_MODE=none in production', () => {
    expect(() => {
      loadConfig({ NODE_ENV: 'production', AUTH_MODE: 'none' });
    }).toThrow('AUTH_MODE=none is not allowed in production');
  });

  test('throws if OKTA_ISSUER missing in production', () => {
    expect(() => {
      loadConfig({
        NODE_ENV: 'production',
        AUTH_MODE: 'okta',
        OKTA_ISSUER: '',
        GRAPHQL_SECRET_ARN: 'arn:aws:secretsmanager:us-east-1:123:secret:test',
      });
    }).toThrow('OKTA_ISSUER is required in production');
  });

  test('throws if GRAPHQL_SECRET_ARN missing in production', () => {
    expect(() => {
      loadConfig({
        NODE_ENV: 'production',
        AUTH_MODE: 'okta',
        OKTA_ISSUER: 'https://example.okta.com/oauth2/default',
        GRAPHQL_SECRET_ARN: '',
      });
    }).toThrow('GRAPHQL_SECRET_ARN is required in production');
  });

  test('does NOT throw in development mode with AUTH_MODE=none', () => {
    expect(() => {
      loadConfig({ NODE_ENV: 'development', AUTH_MODE: 'none' });
    }).not.toThrow();
  });

  test('does NOT throw in test mode with AUTH_MODE=none', () => {
    expect(() => {
      loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'none' });
    }).not.toThrow();
  });

  // ── Additional coverage ────────────────────────────────────────────────────

  test('graphql.timeoutMs is coerced from GRAPHQL_TIMEOUT_MS', () => {
    const config = loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'none', GRAPHQL_TIMEOUT_MS: '5000' });
    expect(config.graphql.timeoutMs).toBe(5000);
    expect(typeof config.graphql.timeoutMs).toBe('number');
  });

  test('app section includes rulesBucket and rulesKey', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      AUTH_MODE: 'none',
      RULES_BUCKET: 'my-bucket',
      RULES_KEY: 'v2/custom-rules.json',
    });
    expect(config.app.rulesBucket).toBe('my-bucket');
    expect(config.app.rulesKey).toBe('v2/custom-rules.json');
  });

  test('app.taxonomyVersion defaults to v1', () => {
    delete process.env.TAXONOMY_VERSION;
    const config = loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'none' });
    expect(config.app.taxonomyVersion).toBe('v1');
  });

  test('config sections are frozen (not deeply mutable)', () => {
    const config = loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'none' });
    expect(() => { config.graphql = {}; }).toThrow();
    expect(() => { config.newProp = 'x'; }).toThrow();
  });
});
