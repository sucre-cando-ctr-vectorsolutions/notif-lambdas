'use strict';

// Set env vars BEFORE any module is loaded
process.env.AUTH_MODE         = 'none';
process.env.NODE_ENV          = 'test';
process.env.GRAPHQL_ENDPOINT  = 'http://mock-graphql.local/graphql';
process.env.TAXONOMY_VERSION  = 'v1';

const request  = require('supertest');
const nock     = require('nock');
const app      = require('../src/express/server');

beforeAll(() => {
  nock.disableNetConnect();
  // Allow supertest's loopback connection; block everything else (including the mock GQL endpoint)
  nock.enableNetConnect('127.0.0.1');
});
afterAll(() => {
  nock.enableNetConnect();
  nock.cleanAll();
});
afterEach(() => nock.cleanAll());

// ── POST /api/v1/search ───────────────────────────────────────────────────────

describe('POST /api/v1/search', () => {

  test('400 — missing applicationId', async () => {
    const res = await request(app)
      .post('/api/v1/search')
      .send({ tenantId: 't-1', from: '2024-01-01T00:00:00Z', to: '2024-01-02T00:00:00Z' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toMatch(/applicationId/);
  });

  test('400 — missing tenantId', async () => {
    const res = await request(app)
      .post('/api/v1/search')
      .send({ applicationId: 'app-1', from: '2024-01-01T00:00:00Z', to: '2024-01-02T00:00:00Z' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/tenantId/);
  });

  test('400 — missing from', async () => {
    const res = await request(app)
      .post('/api/v1/search')
      .send({ applicationId: 'app-1', tenantId: 't-1', to: '2024-01-02T00:00:00Z' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/from/);
  });

  test('400 — time window exceeds 90 days', async () => {
    const res = await request(app)
      .post('/api/v1/search')
      .send({
        applicationId: 'app-1',
        tenantId:      't-1',
        from:          '2023-01-01T00:00:00Z',
        to:            '2023-07-01T00:00:00Z',  // 181 days
      });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Time window exceeds/);
  });

  test('400 — too many recipients (>25)', async () => {
    const recipients = Array.from({ length: 26 }, (_, i) => `user${i}@example.com`);
    const res = await request(app)
      .post('/api/v1/search')
      .send({
        applicationId: 'app-1',
        tenantId:      't-1',
        from:          '2024-01-01T00:00:00Z',
        to:            '2024-01-02T00:00:00Z',
        recipients,
      });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Too many recipients/);
  });

  test('400 — pageSize capped at 50 (over-limit request)', async () => {
    // pageSize > 50 is silently capped, not rejected.
    // But a non-numeric pageSize should 400.
    const res = await request(app)
      .post('/api/v1/search')
      .send({
        applicationId: 'app-1',
        tenantId:      't-1',
        from:          '2024-01-01T00:00:00Z',
        to:            '2024-01-02T00:00:00Z',
        pageSize:      'not-a-number',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/pageSize/);
  });

  test('200 — calls GraphQL and returns normalised items', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        data: {
          searchNotifications: {
            items: [
              {
                messageId:         'msg-001',
                recipient:         'alice@example.com',
                createdAt:         '2024-01-01T12:00:00Z',
                lastEventAt:       '2024-01-01T12:05:00Z',
                lastStatus:        'DELIVERY',
                providerMessageId: 'ses-abc123',
              },
            ],
            pageInfo: { page: 1, pageSize: 20, hasNext: false, totalCount: 1 },
          },
        },
      });

    const res = await request(app)
      .post('/api/v1/search')
      .send({
        applicationId: 'app-1',
        tenantId:      't-1',
        from:          '2024-01-01T00:00:00Z',
        to:            '2024-01-02T00:00:00Z',
      });

    expect(res.status).toBe(200);
    expect(res.body.requestId).toBeDefined();
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].messageId).toBe('msg-001');
    expect(res.body.items[0].recipient).toBe('alice@example.com');
    expect(res.body.pageInfo.hasNext).toBe(false);
    expect(res.body.pageInfo.totalCount).toBe(1);
  });

  test('502 — upstream GraphQL error is surfaced', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        errors: [{ message: 'Internal server error from GQL' }],
      });

    const res = await request(app)
      .post('/api/v1/search')
      .send({
        applicationId: 'app-1',
        tenantId:      't-1',
        from:          '2024-01-01T00:00:00Z',
        to:            '2024-01-02T00:00:00Z',
      });

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_ERROR');
  });
});

// ── GET /api/v1/timeline/:messageId ───────────────────────────────────────────

describe('GET /api/v1/timeline/:messageId', () => {

  test('400 — missing applicationId', async () => {
    const res = await request(app)
      .get('/api/v1/timeline/msg-123')
      .query({ tenantId: 't-1' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/applicationId/);
  });

  test('400 — missing tenantId', async () => {
    const res = await request(app)
      .get('/api/v1/timeline/msg-123')
      .query({ applicationId: 'app-1' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/tenantId/);
  });

  test('200 — classifies DELIVERED timeline', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        data: {
          notificationTimeline: {
            message: {
              messageId:     'msg-abc',
              recipient:     'bob@example.com',
              senderAddress: 'noreply@example.com',
              subject:       'Your receipt',
              createdAt:     '2024-01-15T10:00:00Z',
              applicationId: 'app-1',
              tenantId:      't-1',
            },
            events: [
              { eventId: 'e1', eventType: 'SUBMITTED', eventTime: '2024-01-15T10:00:00Z' },
              { eventId: 'e2', eventType: 'INTRANSIT', eventTime: '2024-01-15T10:00:03Z' },
              { eventId: 'e3', eventType: 'DELIVERY',  eventTime: '2024-01-15T10:00:10Z' },
            ],
          },
        },
      });

    const res = await request(app)
      .get('/api/v1/timeline/msg-abc')
      .query({ applicationId: 'app-1', tenantId: 't-1' });

    expect(res.status).toBe(200);
    expect(res.body.requestId).toBeDefined();
    expect(res.body.message.messageId).toBe('msg-abc');
    expect(res.body.timeline).toHaveLength(3);
    expect(res.body.classification.terminalCause).toBe('DELIVERED');
    expect(res.body.classification.confidence).toBe(1.0);
    expect(res.body.classification.nextSteps).toHaveLength(1);
  });

  test('200 — classifies hard bounce', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        data: {
          notificationTimeline: {
            message: {
              messageId:     'msg-bounce',
              recipient:     'noemail@fakednsx.example',
              applicationId: 'app-1',
              tenantId:      't-1',
            },
            events: [
              { eventId: 'e1', eventType: 'SUBMITTED', eventTime: '2024-01-15T10:00:00Z' },
              {
                eventId:            'e2',
                eventType:          'BOUNCE',
                bounceType:         'Permanent',
                bounceSubType:      'NoEmail',
                bounceStatusCode:   '550',
                bounceDiagnosticCode: '550 5.1.1 Unknown user',
                eventTime:          '2024-01-15T10:00:05Z',
              },
            ],
          },
        },
      });

    const res = await request(app)
      .get('/api/v1/timeline/msg-bounce')
      .query({ applicationId: 'app-1', tenantId: 't-1' });

    expect(res.status).toBe(200);
    expect(res.body.classification.terminalCause).toBe('BOUNCE_HARD');
    expect(res.body.classification.nextSteps.length).toBeGreaterThan(0);
    expect(res.body.classification.explanation).toMatch(/permanent/i);
  });

  test('502 — upstream GraphQL error surfaced', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .replyWithError('ECONNREFUSED');

    const res = await request(app)
      .get('/api/v1/timeline/msg-err')
      .query({ applicationId: 'app-1', tenantId: 't-1' });

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_ERROR');
  });
});
