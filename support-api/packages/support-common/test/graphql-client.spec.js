'use strict';

/**
 * Tests for the GraphQL client timeout and error handling.
 *
 * Because client.js reads config at require-time, we set env vars BEFORE
 * requiring the module using jest.isolateModules.
 */

const nock = require('nock');

// Save original env
const originalEnv = { ...process.env };

beforeAll(() => {
  nock.disableNetConnect();
});

afterAll(() => {
  nock.enableNetConnect();
  nock.cleanAll();
});

afterEach(() => {
  nock.cleanAll();
  process.env = { ...originalEnv };
  jest.resetModules();
});

describe('GraphQL client', () => {

  function loadClient(envOverrides = {}) {
    let client;
    Object.assign(process.env, {
      NODE_ENV: 'test',
      AUTH_MODE: 'none',
      GRAPHQL_ENDPOINT: 'http://mock-gql.local/graphql',
      GRAPHQL_TIMEOUT_MS: '100',
      ...envOverrides,
    });
    jest.isolateModules(() => {
      client = require('../src/graphql/client');
    });
    return client;
  }

  test('timeout triggers UpstreamError with retryable: true', async () => {
    // Delay the nock response well beyond the 100ms timeout
    nock('http://mock-gql.local')
      .post('/graphql')
      .delay(500)
      .reply(200, { data: { test: true } });

    const { executeQuery } = loadClient();

    let caughtError;
    try {
      await executeQuery('{ test }', {});
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeDefined();
    expect(caughtError.name).toBe('UpstreamError');
    expect(caughtError.code).toBe('UPSTREAM_ERROR');
    expect(caughtError.statusCode).toBe(502);
    expect(caughtError.retryable).toBe(true);
    expect(caughtError.message).toMatch(/timeout/i);
  }, 10000);

  test('network error triggers UpstreamError with retryable: true', async () => {
    nock('http://mock-gql.local')
      .post('/graphql')
      .replyWithError('ECONNREFUSED');

    const { executeQuery } = loadClient();

    await expect(
      executeQuery('{ test }', {})
    ).rejects.toMatchObject({
      name: 'UpstreamError',
      code: 'UPSTREAM_ERROR',
      statusCode: 502,
      retryable: true,
    });
  });

  test('GraphQL errors in response trigger non-retryable UpstreamError', async () => {
    nock('http://mock-gql.local')
      .post('/graphql')
      .reply(200, {
        errors: [{ message: 'Something went wrong in GQL' }],
      });

    const { executeQuery } = loadClient();

    await expect(
      executeQuery('{ test }', {})
    ).rejects.toMatchObject({
      name: 'UpstreamError',
      code: 'UPSTREAM_ERROR',
      retryable: false,
    });
  });

  test('HTTP 500 error triggers retryable UpstreamError', async () => {
    nock('http://mock-gql.local')
      .post('/graphql')
      .reply(500, 'Internal Server Error');

    const { executeQuery } = loadClient();

    await expect(
      executeQuery('{ test }', {})
    ).rejects.toMatchObject({
      name: 'UpstreamError',
      statusCode: 502,
      retryable: true,
    });
  });

  test('HTTP 400 error triggers non-retryable UpstreamError', async () => {
    nock('http://mock-gql.local')
      .post('/graphql')
      .reply(400, 'Bad Request');

    const { executeQuery } = loadClient();

    await expect(
      executeQuery('{ test }', {})
    ).rejects.toMatchObject({
      name: 'UpstreamError',
      statusCode: 502,
      retryable: false,
    });
  });

  test('successful query returns data and gqlMs', async () => {
    nock('http://mock-gql.local')
      .post('/graphql')
      .reply(200, { data: { hello: 'world' } });

    const { executeQuery } = loadClient();
    const result = await executeQuery('{ hello }', {});

    expect(result.data).toEqual({ hello: 'world' });
    expect(typeof result.gqlMs).toBe('number');
    expect(result.gqlMs).toBeGreaterThanOrEqual(0);
  });
});
