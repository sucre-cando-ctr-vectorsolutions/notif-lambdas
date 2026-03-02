'use strict';

// Set env vars BEFORE any module is loaded
process.env.AUTH_MODE         = 'none';
process.env.NODE_ENV          = 'test';
process.env.GRAPHQL_ENDPOINT  = 'http://mock-graphql.local/graphql';
process.env.TAXONOMY_VERSION  = 'v1';
process.env.APPLICATION_ID    = 'val-support-api';

const request  = require('supertest');
const nock     = require('nock');
const app      = require('../src/express/server');

beforeAll(() => {
  nock.disableNetConnect();
  // Allow supertest's loopback connection; block everything else
  nock.enableNetConnect('127.0.0.1');
});
afterAll(() => {
  nock.enableNetConnect();
  nock.cleanAll();
});
afterEach(() => nock.cleanAll());

// ── GET /api/v1/messages/search ───────────────────────────────────────────────

describe('GET /api/v1/messages/search', () => {

  test('400 — missing externalTenantId', async () => {
    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ year: '2026', month: '1' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toMatch(/externalTenantId/);
  });

  test('400 — missing year', async () => {
    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', month: '1' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/year/);
  });

  test('400 — missing month', async () => {
    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/month/);
  });

  test('400 — month out of range', async () => {
    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', month: '13' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/month/);
  });

  test('400 — invalid pageSize', async () => {
    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', month: '1', pageSize: 'not-a-number' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/pageSize/);
  });

  test('200 — calls GraphQL and returns normalised messages', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        data: {
          searchEmailMessages: {
            messages: [
              {
                emailMessageId:   'msg-001',
                recipientAddress: 'alice@example.com',
                externalUserId:   'user-001',
                externalTenantId: 'acme',
                statusDateTime:   '2026-01-01T12:05:00Z',
                lastEventType:    'DELIVERY',
              },
            ],
            pagination: { page: 1, pageSize: 20, hasNext: false, totalCount: 1 },
          },
        },
      });

    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', month: '1' });

    expect(res.status).toBe(200);
    expect(res.body.requestId).toBeDefined();
    expect(res.body.messages).toHaveLength(1);
    expect(res.body.messages[0].emailMessageId).toBe('msg-001');
    expect(res.body.messages[0].recipientAddress).toBe('alice@example.com');
    expect(res.body.pagination.hasNext).toBe(false);
    expect(res.body.pagination.totalCount).toBe(1);
  });

  test('502 — upstream GraphQL error is surfaced', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        errors: [{ message: 'Internal server error from GQL' }],
      });

    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', month: '1' });

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_ERROR');
  });
});

// ── GET /api/v1/messages/:messageId/timeline ──────────────────────────────────

describe('GET /api/v1/messages/:messageId/timeline', () => {

  test('400 — missing year', async () => {
    const res = await request(app)
      .get('/api/v1/messages/msg-123/timeline')
      .query({ month: '1' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/year/);
  });

  test('400 — missing month', async () => {
    const res = await request(app)
      .get('/api/v1/messages/msg-123/timeline')
      .query({ year: '2026' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/month/);
  });

  test('404 — message not found', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        data: {
          emailMessageTimeline: {
            emailMessage:        null,
            emailDeliveryEvents: [],
          },
        },
      });

    const res = await request(app)
      .get('/api/v1/messages/msg-missing/timeline')
      .query({ year: '2026', month: '1' });

    expect(res.status).toBe(404);
  });

  test('200 — classifies DELIVERED timeline', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        data: {
          emailMessageTimeline: {
            emailMessage: {
              emailMessageId:   'msg-abc',
              recipientAddress: 'bob@example.com',
              senderAddress:    'noreply@example.com',
              subject:          'Your receipt',
              statusDateTime:   '2026-01-15T10:00:00Z',
              externalTenantId: 'acme',
              externalUserId:   'user-bob',
            },
            emailDeliveryEvents: [
              { emailDeliveryEventId: 'e1', eventType: 'SUBMITTED', eventTime: '2026-01-15T10:00:00Z' },
              { emailDeliveryEventId: 'e2', eventType: 'INTRANSIT', eventTime: '2026-01-15T10:00:03Z' },
              { emailDeliveryEventId: 'e3', eventType: 'DELIVERY',  eventTime: '2026-01-15T10:00:10Z' },
            ],
          },
        },
      });

    const res = await request(app)
      .get('/api/v1/messages/msg-abc/timeline')
      .query({ year: '2026', month: '1' });

    expect(res.status).toBe(200);
    expect(res.body.requestId).toBeDefined();
    expect(res.body.emailMessage.emailMessageId).toBe('msg-abc');
    expect(res.body.timeline).toHaveLength(3);
    expect(res.body.timeline[0]).toHaveProperty('event');
    expect(res.body.timeline[0]).toHaveProperty('classification');
    expect(res.body.overallClassification.terminalCause).toBe('DELIVERED');
    expect(res.body.overallClassification.confidence).toBe(1.0);
    expect(res.body.overallClassification.nextSteps).toHaveLength(1);
  });

  test('200 — classifies hard bounce, includes rawDiagnostic and classificationBasis', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        data: {
          emailMessageTimeline: {
            emailMessage: {
              emailMessageId:   'msg-bounce',
              recipientAddress: 'noemail@fakednsx.example',
              externalTenantId: 'acme',
              externalUserId:   'user-x',
            },
            emailDeliveryEvents: [
              { emailDeliveryEventId: 'e1', eventType: 'SUBMITTED', eventTime: '2026-01-15T10:00:00Z' },
              {
                emailDeliveryEventId: 'e2',
                eventType:            'BOUNCE',
                bounceType:           'Permanent',
                bounceSubType:        'NoEmail',
                bounceStatusCode:     '550',
                bounceDiagnosticCode: '550 5.1.1 Unknown user',
                eventTime:            '2026-01-15T10:00:05Z',
              },
            ],
          },
        },
      });

    const res = await request(app)
      .get('/api/v1/messages/msg-bounce/timeline')
      .query({ year: '2026', month: '1' });

    expect(res.status).toBe(200);
    expect(res.body.overallClassification.terminalCause).toBe('BOUNCE_HARD');
    expect(res.body.overallClassification.rawDiagnostic).toBe('550 5.1.1 Unknown user');
    expect(res.body.overallClassification.classificationBasis).toBeTruthy();
    expect(res.body.overallClassification.nextSteps.length).toBeGreaterThan(0);
    expect(res.body.overallClassification.explanation).toMatch(/permanent/i);
  });

  test('502 — upstream GraphQL error surfaced', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .replyWithError('ECONNREFUSED');

    const res = await request(app)
      .get('/api/v1/messages/msg-err/timeline')
      .query({ year: '2026', month: '1' });

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_ERROR');
  });
});
