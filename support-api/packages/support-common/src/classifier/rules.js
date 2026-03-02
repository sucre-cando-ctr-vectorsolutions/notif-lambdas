'use strict';

/** Event types that conclusively end the delivery chain */
const TERMINAL_TYPES = new Set([
  'DELIVERED', 'BOUNCE', 'COMPLAINT', 'REJECT', 'SUPPRESSED', 'ERROR',
]);

/** Event types that are contributing (non-terminal) signals */
const CONTRIBUTING_TYPES = new Set(['DELAY', 'IN_TRANSIT', 'SUBMITTED']);

/**
 * Canonical cause precedence — highest wins when multiple terminal signals exist.
 * COMPLAINT > SUPPRESSED > BOUNCE_HARD > REJECT_POLICY > BOUNCE_SOFT > DELIVERED
 */
const PRECEDENCE = [
  'COMPLAINT',
  'SUPPRESSED',
  'BOUNCE_HARD',
  'REJECT_POLICY',
  'BOUNCE_SOFT',
  'DELIVERED',
];

function _classifyBounce(event) {
  const bt = (event.bounceType || '').toLowerCase();
  if (bt === 'permanent')    return 'BOUNCE_HARD';
  if (bt === 'transient')    return 'BOUNCE_SOFT';
  if (bt === 'undetermined') return 'BOUNCE_SOFT';
  return 'BOUNCE_SOFT';
}

/**
 * Maps a single normalized event to a classification result object,
 * or null if the event is not classifiable.
 *
 * @returns {{ cause: string, rawDiagnostic: string|null, classificationBasis: string }|null}
 */
function classifyEvent(event, taxonomy) {
  const { errorCodeMap, patternMap } = taxonomy;
  const et = event.eventType;

  if (et === 'DELIVERED') {
    return { cause: 'DELIVERED', rawDiagnostic: null, classificationBasis: 'eventType=DELIVERED' };
  }
  if (et === 'COMPLAINT') {
    return { cause: 'COMPLAINT', rawDiagnostic: null, classificationBasis: 'eventType=COMPLAINT' };
  }
  if (et === 'SUPPRESSED') {
    return { cause: 'SUPPRESSED', rawDiagnostic: null, classificationBasis: 'eventType=SUPPRESSED' };
  }
  if (et === 'REJECT') {
    return { cause: 'REJECT_POLICY', rawDiagnostic: null, classificationBasis: 'eventType=REJECT' };
  }

  if (et === 'BOUNCE') {
    const cause  = _classifyBounce(event);
    const parts  = ['eventType=BOUNCE'];
    if (event.bounceType)       parts.push(`bounceType=${event.bounceType}`);
    if (event.bounceStatusCode) parts.push(`bounceStatusCode=${event.bounceStatusCode}`);
    return {
      cause,
      rawDiagnostic:       event.bounceDiagnosticCode || null,
      classificationBasis: parts.join(', '),
    };
  }

  if (et === 'ERROR') {
    const ec    = event.errorCode;
    const cause = (ec && errorCodeMap[ec]) ? errorCodeMap[ec] : 'UNKNOWN';
    const parts = ['eventType=ERROR'];
    if (ec) parts.push(`errorCode=${ec}`);
    return { cause, rawDiagnostic: null, classificationBasis: parts.join(', ') };
  }

  if (et === 'DELAY') {
    const dt    = event.delayType;
    const cause = (dt && patternMap[dt]) ? patternMap[dt] : 'THROTTLED';
    const parts = ['eventType=DELAY'];
    if (dt) parts.push(`delayType=${dt}`);
    return { cause, rawDiagnostic: null, classificationBasis: parts.join(', ') };
  }

  // SUBMITTED / IN_TRANSIT / UNKNOWN → not directly classifiable
  return null;
}

/**
 * Picks the highest-precedence cause from a list of terminal cause strings.
 */
function resolvePrecedence(causes) {
  if (causes.length === 0) return 'UNKNOWN';
  for (const candidate of PRECEDENCE) {
    if (causes.includes(candidate)) return candidate;
  }
  return causes[0];
}

/**
 * Heuristic confidence score based on terminal cause and evidence quality.
 */
function computeConfidence(terminalCause, contributingCauses, events) {
  if (terminalCause === 'UNKNOWN')    return 0.2;
  if (terminalCause === 'DELIVERED')  return 1.0;

  let confidence = 0.75;
  if (events.length >= 3) confidence += 0.05;
  if (contributingCauses.length > 0) confidence -= 0.05;

  return Math.round(Math.min(Math.max(confidence, 0.1), 1.0) * 100) / 100;
}

module.exports = {
  TERMINAL_TYPES,
  CONTRIBUTING_TYPES,
  classifyEvent,
  resolvePrecedence,
  computeConfidence,
};
