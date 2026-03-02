'use strict';

process.env.TAXONOMY_VERSION = 'v1';

const { classify }   = require('../src/classifier');
const fixture1       = require('./fixtures/timeline_1.json');
const fixture2       = require('./fixtures/timeline_2.json');

describe('classify()', () => {

  // ── Fixture-driven tests ──────────────────────────────────────────────────

  test('fixture 1: delivered with transient delay', () => {
    const result = classify(fixture1.events);
    expect(result.terminalCause).toBe(fixture1.expected.terminalCause);
    expect(result.contributingCauses).toEqual(fixture1.expected.contributingCauses);
    expect(result.confidence).toBe(fixture1.expected.confidence);
    expect(result.nextSteps.length).toBeGreaterThan(0);
  });

  test('fixture 2: hard bounce', () => {
    const result = classify(fixture2.events);
    expect(result.terminalCause).toBe(fixture2.expected.terminalCause);
    expect(result.contributingCauses).toEqual(fixture2.expected.contributingCauses);
    expect(result.confidence).toBe(fixture2.expected.confidence);
    expect(result.rawDiagnostic).toBe('550 5.1.1 The email account does not exist');
    expect(result.classificationBasis).toBeTruthy();
  });

  // ── Unit tests ────────────────────────────────────────────────────────────

  test('empty event list → UNKNOWN', () => {
    const result = classify([]);
    expect(result.terminalCause).toBe('UNKNOWN');
    expect(result.confidence).toBeLessThanOrEqual(0.3);
  });

  test('DELIVERY only → DELIVERED, confidence 1.0', () => {
    const result = classify([
      { eventType: 'DELIVERY', eventTime: '2024-01-01T00:00:00Z' },
    ]);
    expect(result.terminalCause).toBe('DELIVERED');
    expect(result.confidence).toBe(1.0);
  });

  test('soft bounce (Transient)', () => {
    const result = classify([
      { eventType: 'SUBMITTED', eventTime: '2024-01-01T00:00:00Z' },
      {
        eventType:   'BOUNCE',
        bounceType:  'Transient',
        bounceSubType: 'MailboxFull',
        eventTime:   '2024-01-01T00:01:00Z',
      },
    ]);
    expect(result.terminalCause).toBe('BOUNCE_SOFT');
  });

  test('complaint', () => {
    const result = classify([
      { eventType: 'DELIVERY',  eventTime: '2024-01-01T00:00:00Z' },
      { eventType: 'COMPLAINT', eventTime: '2024-01-01T01:00:00Z' },
    ]);
    // COMPLAINT has higher precedence than DELIVERED
    expect(result.terminalCause).toBe('COMPLAINT');
  });

  test('suppressed', () => {
    const result = classify([
      { eventType: 'SUBMITTED',  eventTime: '2024-01-01T00:00:00Z' },
      { eventType: 'SUPPRESSED', eventTime: '2024-01-01T00:01:00Z' },
    ]);
    expect(result.terminalCause).toBe('SUPPRESSED');
  });

  test('reject policy', () => {
    const result = classify([
      { eventType: 'SUBMITTED', eventTime: '2024-01-01T00:00:00Z' },
      { eventType: 'REJECT',    eventTime: '2024-01-01T00:01:00Z' },
    ]);
    expect(result.terminalCause).toBe('REJECT_POLICY');
  });

  test('throttled via DELAY + errorCode', () => {
    const result = classify([
      { eventType: 'SUBMITTED', eventTime: '2024-01-01T00:00:00Z' },
      {
        eventType:  'ERROR',
        errorCode:  'TOO_MANY_REQUESTS',
        eventTime:  '2024-01-01T00:01:00Z',
      },
    ]);
    expect(result.terminalCause).toBe('THROTTLED');
  });

  test('sender config error', () => {
    const result = classify([
      { eventType: 'SUBMITTED',       eventTime: '2024-01-01T00:00:00Z' },
      { eventType: 'ERROR', errorCode: 'CONFIGURATION_ERROR', eventTime: '2024-01-01T00:01:00Z' },
    ]);
    expect(result.terminalCause).toBe('SENDER_CONFIG');
  });

  test('explanation and nextSteps are populated for every cause', () => {
    const causes = [
      'DELIVERED', 'SUPPRESSED', 'BOUNCE_HARD', 'BOUNCE_SOFT',
      'COMPLAINT', 'REJECT_POLICY', 'THROTTLED', 'TRANSIENT_NETWORK',
      'SENDER_CONFIG', 'UNKNOWN',
    ];
    const eventSamples = {
      DELIVERED:        [{ eventType: 'DELIVERY',   eventTime: '2024-01-01T00:00:00Z' }],
      SUPPRESSED:       [{ eventType: 'SUPPRESSED',  eventTime: '2024-01-01T00:00:00Z' }],
      BOUNCE_HARD:      [{ eventType: 'BOUNCE', bounceType: 'Permanent', eventTime: '2024-01-01T00:00:00Z' }],
      BOUNCE_SOFT:      [{ eventType: 'BOUNCE', bounceType: 'Transient', eventTime: '2024-01-01T00:00:00Z' }],
      COMPLAINT:        [{ eventType: 'COMPLAINT',   eventTime: '2024-01-01T00:00:00Z' }],
      REJECT_POLICY:    [{ eventType: 'REJECT',      eventTime: '2024-01-01T00:00:00Z' }],
      THROTTLED:        [{ eventType: 'ERROR', errorCode: 'TOO_MANY_REQUESTS', eventTime: '2024-01-01T00:00:00Z' }],
      TRANSIENT_NETWORK:[{ eventType: 'ERROR', errorCode: 'DATABASE_ERROR',    eventTime: '2024-01-01T00:00:00Z' }],
      SENDER_CONFIG:    [{ eventType: 'ERROR', errorCode: 'CONFIGURATION_ERROR', eventTime: '2024-01-01T00:00:00Z' }],
      UNKNOWN:          [],
    };

    for (const cause of causes) {
      const result = classify(eventSamples[cause]);
      expect(result.terminalCause).toBe(cause);
      expect(typeof result.explanation).toBe('string');
      expect(result.explanation.length).toBeGreaterThan(10);
      expect(Array.isArray(result.nextSteps)).toBe(true);
      expect(result.nextSteps.length).toBeGreaterThan(0);
    }
  });

  test('taxonomyVersion is set', () => {
    const result = classify([{ eventType: 'DELIVERY', eventTime: '2024-01-01T00:00:00Z' }]);
    expect(result.taxonomyVersion).toBe('v1');
  });

  test('precedence: COMPLAINT beats DELIVERED', () => {
    const result = classify([
      { eventType: 'DELIVERY',  eventTime: '2024-01-01T00:00:00Z' },
      { eventType: 'COMPLAINT', eventTime: '2024-01-01T01:00:00Z' },
    ]);
    expect(result.terminalCause).toBe('COMPLAINT');
  });

  test('precedence: SUPPRESSED beats BOUNCE_HARD', () => {
    const result = classify([
      { eventType: 'BOUNCE',     bounceType: 'Permanent', eventTime: '2024-01-01T00:00:00Z' },
      { eventType: 'SUPPRESSED', eventTime: '2024-01-01T01:00:00Z' },
    ]);
    expect(result.terminalCause).toBe('SUPPRESSED');
  });
});
