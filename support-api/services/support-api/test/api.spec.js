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
  nock.enableNetConnect('127.0.0.1');
});
afterAll(() => {
  nock.enableNetConnect();
  nock.cleanAll();
});
afterEach(() => nock.cleanAll());

// ── GET /api/v1/health ───────────────────────────────────────────────────────

describe('GET /api/v1/health', () => {

  test('200 — returns status ok with timestamp, no auth required', async () => {
    const res = await request(app)
      .get('/api/v1/health');
    // No Authorization header sent

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.timestamp).toBeDefined();
    // Verify timestamp is a valid ISO string
    expect(new Date(res.body.timestamp).toISOString()).toBe(res.body.timestamp);
  });
});

// ── GET /api/v1/messages/search ───────────────────────────────────────────────

describe('GET /api/v1/messages/search', () => {

  test('400 — missing externalTenantId', async () => {
    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ year: '2026', month: '1', recipients: 'alice@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toMatch(/externalTenantId/);
  });

  test('400 — missing year', async () => {
    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', month: '1', recipients: 'alice@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/year/);
  });

  test('400 — missing month', async () => {
    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', recipients: 'alice@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/month/);
  });

  test('400 — month out of range', async () => {
    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', month: '13', recipients: 'alice@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/month/);
  });

  test('400 — invalid pageSize', async () => {
    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', month: '1', recipients: 'alice@example.com', pageSize: 'not-a-number' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/pageSize/);
  });

  test('200 — calls GraphQL and returns normalised messages', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        data: {
          searchEmailMessages: {
            emailMessages: [
              {
                emailMessageId:   'msg-001',
                recipientAddress: 'alice@example.com',
                externalUserId:   'user-001',
                externalTenantId: 'acme',
                messageId:        'ses-abc123',
                status:           'DELIVERY',
                statusDateTime:   '2026-01-01T12:05:00Z',
                subject:          'Test subject',
                applicationId:    'val-support-api',
              },
            ],
            pagination: { page: 1, pageSize: 100, hasNextPage: false },
          },
        },
      });

    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', month: '1', recipients: 'alice@example.com' });

    expect(res.status).toBe(200);
    expect(res.body.requestId).toBeDefined();
    expect(res.body.messages).toHaveLength(1);
    expect(res.body.messages[0].id).toBe('msg-001');
    expect(res.body.messages[0].recipient).toBe('alice@example.com');
    expect(res.body.messages[0].status).toBe('delivery');
    expect(res.body.messages[0].lastEventAt).toBe('2026-01-01T12:05:00Z');
    expect(res.body.messages[0].subject).toBe('Test subject');
    expect(res.body.messages[0].messageId).toBe('ses-abc123');
    expect(res.body.pagination.hasNextPage).toBe(false);
  });

  test('200 — no recipients (tenant-only search)', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, { data: { searchEmailMessages: { emailMessages: [], pagination: { page: 1, pageSize: 100, hasNextPage: false } } } });

    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', month: '1' });

    expect(res.status).toBe(200);
  });

  test('200 — comma-separated recipients parsed correctly', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, { data: { searchEmailMessages: { emailMessages: [], pagination: { page: 1, pageSize: 100, hasNextPage: false } } } });

    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', month: '1', recipients: 'alice@example.com,bob@example.com' });

    expect(res.status).toBe(200);
  });

  test('502 — upstream GraphQL error is surfaced', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, { errors: [{ message: 'Internal server error from GQL' }] });

    const res = await request(app)
      .get('/api/v1/messages/search')
      .query({ externalTenantId: 'acme', year: '2026', month: '1', recipients: 'alice@example.com' });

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
        data: { emailMessageTimeline: { emailMessage: null, events: [] } },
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
              messageId:        'ses-xyz',
              status:           'DELIVERY',
              statusDateTime:   '2026-01-15T10:00:10Z',
              subject:          'Your receipt',
              applicationId:    'val-support-api',
              externalTenantId: 'acme',
              externalUserId:   'user-bob',
            },
            events: [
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
    // Arch spec: top-level key is "message"
    expect(res.body.message.emailMessageId).toBe('msg-abc');
    expect(res.body.message.recipient).toBe('bob@example.com');
    expect(res.body.message.status).toBe('delivery');
    expect(res.body.message.lastEventAt).toBe('2026-01-15T10:00:10Z');
    expect(res.body.message.messageId).toBe('ses-xyz');
    expect(res.body.timeline).toHaveLength(3);
    expect(res.body.timeline[0]).toHaveProperty('event');
    expect(res.body.timeline[0]).toHaveProperty('classification');
    expect(res.body.overallClassification.terminalCause).toBe('DELIVERED');
    expect(res.body.overallClassification.confidence).toBe(1.0);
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
              messageId:        null,
              status:           'BOUNCE',
              statusDateTime:   '2026-01-15T10:00:05Z',
              subject:          'Test',
              applicationId:    'val-support-api',
              externalTenantId: 'acme',
              externalUserId:   'user-x',
            },
            events: [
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
    expect(res.body.message.status).toBe('bounce');
    expect(res.body.overallClassification.terminalCause).toBe('BOUNCE_HARD');
    expect(res.body.overallClassification.rawDiagnostic).toBe('550 5.1.1 Unknown user');
    expect(res.body.overallClassification.classificationBasis).toBeTruthy();
    expect(res.body.overallClassification.nextSteps.length).toBeGreaterThan(0);
    expect(res.body.overallClassification.explanation).toMatch(/permanent/i);
  });

  test('200 — v2 engine: rulePath present in overallClassification', async () => {
    nock('http://mock-graphql.local')
      .post('/graphql')
      .reply(200, {
        data: {
          emailMessageTimeline: {
            emailMessage: {
              emailMessageId:   'msg-v2',
              recipientAddress: 'carol@example.com',
              messageId:        'ses-v2',
              status:           'DELIVERY',
              statusDateTime:   '2026-01-15T10:00:10Z',
              subject:          'V2 test',
              applicationId:    'val-support-api',
              externalTenantId: 'acme',
              externalUserId:   'user-carol',
            },
            events: [
              { emailDeliveryEventId: 'e1', eventType: 'SUBMITTED', eventTime: '2026-01-15T10:00:00Z' },
              { emailDeliveryEventId: 'e2', eventType: 'DELIVERY',  eventTime: '2026-01-15T10:00:10Z' },
            ],
          },
        },
      });

    const res = await request(app)
      .get('/api/v1/messages/msg-v2/timeline')
      .query({ year: '2026', month: '1', taxonomyVersion: 'v2' });

    expect(res.status).toBe(200);
    expect(res.body.overallClassification.terminalCause).toBe('DELIVERED');
    expect(Array.isArray(res.body.overallClassification.rulePath)).toBe(true);
    expect(res.body.overallClassification.rulePath.length).toBeGreaterThan(0);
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
