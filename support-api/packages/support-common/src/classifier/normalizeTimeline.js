'use strict';

/**
 * Maps raw eventType strings from both GraphQL schemas to canonical types
 * used internally by the classifier.
 *
 * Real schema (emailDeliveryEvents) uses upper-case AWS SES names.
 * notificationTimeline may use different casing — both are handled here.
 */
const EVENT_TYPE_MAP = {
  // emailDeliveryEvents field values (AWS SES)
  SUBMITTED:     'SUBMITTED',
  INTRANSIT:     'IN_TRANSIT',
  DELIVERY:      'DELIVERED',
  BOUNCE:        'BOUNCE',
  COMPLAINT:     'COMPLAINT',
  REJECT:        'REJECT',
  SUPPRESSED:    'SUPPRESSED',
  ERROR:         'ERROR',
  DELIVERYDELAY: 'DELAY',
  // notificationTimeline variants (lower/mixed case)
  delivered:     'DELIVERED',
  bounced:       'BOUNCE',
  complained:    'COMPLAINT',
  rejected:      'REJECT',
  suppressed:    'SUPPRESSED',
  delayed:       'DELAY',
  failed:        'ERROR',
  submitted:     'SUBMITTED',
  in_transit:    'IN_TRANSIT',
};

function normalizeEvent(raw) {
  const rawType = raw.eventType || '';
  return {
    eventId:              raw.eventId              || raw.emailDeliveryEventId || null,
    eventType:            EVENT_TYPE_MAP[rawType]  || rawType                  || 'UNKNOWN',
    eventTime:            raw.eventTime            || raw.timestamp            || null,
    bounceType:           raw.bounceType           || null,
    bounceSubType:        raw.bounceSubType        || null,
    bounceStatusCode:     raw.bounceStatusCode     || null,
    bounceDiagnosticCode: raw.bounceDiagnosticCode || null,
    complaintType:        raw.complaintType        || null,
    delayType:            raw.delayType            || null,
    errorCode:            raw.errorCode            || null,
    _raw: raw,
  };
}

/**
 * Normalizes and sorts a list of raw events chronologically.
 * @param {object[]} events - Raw events from GraphQL
 * @returns {object[]} Normalized + sorted events
 */
function normalizeTimeline(events) {
  if (!Array.isArray(events) || events.length === 0) return [];

  return events
    .map(normalizeEvent)
    .sort((a, b) => {
      if (!a.eventTime) return 1;
      if (!b.eventTime) return -1;
      return new Date(a.eventTime) - new Date(b.eventTime);
    });
}

module.exports = { normalizeTimeline, normalizeEvent };
