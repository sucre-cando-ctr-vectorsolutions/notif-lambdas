'use strict';

process.env.TAXONOMY_VERSION = 'v2';

const { classify } = require('../../src/classifier/v2/index');
const { clearCache } = require('../../src/classifier/v2/loader');

const fxDelivered    = require('./fixtures/delivered.json');
const fxBounceHard   = require('./fixtures/bounce_hard.json');
const fxBounceSoft   = require('./fixtures/bounce_soft.json');
const fxComplaint    = require('./fixtures/complaint.json');
const fxThrottled    = require('./fixtures/throttled.json');
const fxSenderConfig = require('./fixtures/sender_config.json');
const fxUnknown      = require('./fixtures/unknown.json');

beforeEach(() => clearCache());

// ── Fixture-driven tests ────────────────────────────────────────────────────

describe('classify() v2 — fixtures', () => {
  function check(label, fixture) {
    test(label, () => {
      const result = classify(fixture.events);
      expect(result.terminalCause).toBe(fixture.expected.terminalCause);
      expect(result.contributingCauses).toEqual(fixture.expected.contributingCauses);
      if (fixture.expected.rawDiagnostic !== undefined) {
        expect(result.rawDiagnostic).toBe(fixture.expected.rawDiagnostic);
      }
    });
  }

  check('delivered with transient delay', fxDelivered);
  check('hard bounce (Permanent)',         fxBounceHard);
  check('soft bounce (Transient)',          fxBounceSoft);
  check('complaint beats delivered',       fxComplaint);
  check('throttled via TOO_MANY_REQUESTS', fxThrottled);
  check('sender config error',             fxSenderConfig);
  check('unknown — in-flight only',        fxUnknown);
});

// ── Unit tests ──────────────────────────────────────────────────────────────

describe('classify() v2 — unit', () => {
  test('empty event list → UNKNOWN', () => {
    const r = classify([]);
    expect(r.terminalCause).toBe('UNKNOWN');
  });

  test('DELIVERY only → DELIVERED', () => {
    const r = classify([{ eventType: 'DELIVERY', eventTime: '2024-01-01T00:00:00Z' }]);
    expect(r.terminalCause).toBe('DELIVERED');
  });

  test('COMPLAINT has higher priority than DELIVERED', () => {
    const r = classify([
      { eventType: 'DELIVERY',  eventTime: '2024-01-01T00:00:00Z' },
      { eventType: 'COMPLAINT', eventTime: '2024-01-01T01:00:00Z' },
    ]);
    expect(r.terminalCause).toBe('COMPLAINT');
  });

  test('SUPPRESSED', () => {
    const r = classify([
      { eventType: 'SUBMITTED',  eventTime: '2024-01-01T00:00:00Z' },
      { eventType: 'SUPPRESSED', eventTime: '2024-01-01T00:01:00Z' },
    ]);
    expect(r.terminalCause).toBe('SUPPRESSED');
  });

  test('REJECT → REJECT_POLICY', () => {
    const r = classify([
      { eventType: 'SUBMITTED', eventTime: '2024-01-01T00:00:00Z' },
      { eventType: 'REJECT',    eventTime: '2024-01-01T00:01:00Z' },
    ]);
    expect(r.terminalCause).toBe('REJECT_POLICY');
  });

  test('Permanent bounce → BOUNCE_HARD', () => {
    const r = classify([
      { eventType: 'BOUNCE', bounceType: 'Permanent', eventTime: '2024-01-01T00:00:00Z' },
    ]);
    expect(r.terminalCause).toBe('BOUNCE_HARD');
  });

  test('Transient bounce → BOUNCE_SOFT', () => {
    const r = classify([
      { eventType: 'BOUNCE', bounceType: 'Transient', eventTime: '2024-01-01T00:00:00Z' },
    ]);
    expect(r.terminalCause).toBe('BOUNCE_SOFT');
  });

  test('Bounce with no bounceType → BOUNCE_SOFT', () => {
    const r = classify([
      { eventType: 'BOUNCE', eventTime: '2024-01-01T00:00:00Z' },
    ]);
    expect(r.terminalCause).toBe('BOUNCE_SOFT');
  });

  test('ERROR + LIMIT_EXCEEDED → THROTTLED', () => {
    const r = classify([
      { eventType: 'ERROR', errorCode: 'LIMIT_EXCEEDED', eventTime: '2024-01-01T00:00:00Z' },
    ]);
    expect(r.terminalCause).toBe('THROTTLED');
  });

  test('ERROR + DATABASE_ERROR → TRANSIENT_NETWORK', () => {
    const r = classify([
      { eventType: 'ERROR', errorCode: 'DATABASE_ERROR', eventTime: '2024-01-01T00:00:00Z' },
    ]);
    expect(r.terminalCause).toBe('TRANSIENT_NETWORK');
  });

  test('unrecognised ERROR errorCode → UNKNOWN', () => {
    const r = classify([
      { eventType: 'ERROR', errorCode: 'SOME_NEW_CODE', eventTime: '2024-01-01T00:00:00Z' },
    ]);
    expect(r.terminalCause).toBe('UNKNOWN');
  });

  test('explanation and nextSteps are populated for every canonical cause', () => {
    const samples = [
      [{ eventType: 'DELIVERY',   eventTime: '2024-01-01T00:00:00Z' }],                          // DELIVERED
      [{ eventType: 'SUPPRESSED', eventTime: '2024-01-01T00:00:00Z' }],                          // SUPPRESSED
      [{ eventType: 'BOUNCE',     bounceType: 'Permanent', eventTime: '2024-01-01T00:00:00Z' }], // BOUNCE_HARD
      [{ eventType: 'BOUNCE',     bounceType: 'Transient', eventTime: '2024-01-01T00:00:00Z' }], // BOUNCE_SOFT
      [{ eventType: 'COMPLAINT',  eventTime: '2024-01-01T00:00:00Z' }],                          // COMPLAINT
      [{ eventType: 'REJECT',     eventTime: '2024-01-01T00:00:00Z' }],                          // REJECT_POLICY
      [{ eventType: 'ERROR', errorCode: 'TOO_MANY_REQUESTS', eventTime: '2024-01-01T00:00:00Z' }],  // THROTTLED
      [{ eventType: 'ERROR', errorCode: 'CONFIGURATION_ERROR', eventTime: '2024-01-01T00:00:00Z' }], // SENDER_CONFIG
      [{ eventType: 'ERROR', errorCode: 'DATABASE_ERROR', eventTime: '2024-01-01T00:00:00Z' }],  // TRANSIENT_NETWORK
      [],                                                                                          // UNKNOWN
    ];
    for (const events of samples) {
      const r = classify(events);
      expect(typeof r.explanation).toBe('string');
      expect(r.explanation.length).toBeGreaterThan(10);
      expect(Array.isArray(r.nextSteps)).toBe(true);
      expect(r.nextSteps.length).toBeGreaterThan(0);
    }
  });

  test('taxonomyVersion is set to v2', () => {
    const r = classify([{ eventType: 'DELIVERY', eventTime: '2024-01-01T00:00:00Z' }]);
    expect(r.taxonomyVersion).toBe('v2');
  });

  test('rulePath is a non-empty array', () => {
    const r = classify([{ eventType: 'DELIVERY', eventTime: '2024-01-01T00:00:00Z' }]);
    expect(Array.isArray(r.rulePath)).toBe(true);
    expect(r.rulePath.length).toBeGreaterThan(0);
  });

  test('debug mode returns debugLog array', () => {
    const r = classify([{ eventType: 'DELIVERY', eventTime: '2024-01-01T00:00:00Z' }], { debug: true });
    expect(Array.isArray(r.debug)).toBe(true);
    expect(r.debug.length).toBeGreaterThan(0);
    expect(r.debug[0]).toHaveProperty('node');
    expect(r.debug[0]).toHaveProperty('isMatch');
  });

  test('DELIVERYDELAY + DELIVERY → contributing TRANSIENT_NETWORK', () => {
    const r = classify([
      { eventType: 'DELIVERYDELAY', delayType: 'General', eventTime: '2024-01-01T00:00:00Z' },
      { eventType: 'DELIVERY',                             eventTime: '2024-01-01T00:01:00Z' },
    ]);
    expect(r.terminalCause).toBe('DELIVERED');
    expect(r.contributingCauses).toContain('TRANSIENT_NETWORK');
  });

  test('classificationBasis is set for a matched event', () => {
    const r = classify([
      { eventType: 'BOUNCE', bounceType: 'Permanent', bounceStatusCode: '550', eventTime: '2024-01-01T00:00:00Z' },
    ]);
    expect(r.classificationBasis).toContain('type=BOUNCE');
    expect(r.classificationBasis).toContain('bounceType=permanent');
    expect(r.classificationBasis).toContain('smtpStatus=550');
  });

  test('classificationBasis is null when terminalCause is UNKNOWN with no events', () => {
    const r = classify([]);
    expect(r.classificationBasis).toBeNull();
  });
});
