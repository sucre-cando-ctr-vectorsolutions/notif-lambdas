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
  // No bounce type info — default conservative soft
  return 'BOUNCE_SOFT';
}

/**
 * Maps a single normalized event to a canonical taxonomy cause string,
 * or null if the event type is not classifiable as a terminal/contributing cause.
 */
function classifyEvent(event, taxonomy) {
  const { errorCodeMap, patternMap } = taxonomy;
  const et = event.eventType;

  if (et === 'DELIVERED')  return 'DELIVERED';
  if (et === 'COMPLAINT')  return 'COMPLAINT';
  if (et === 'SUPPRESSED') return 'SUPPRESSED';
  if (et === 'REJECT')     return 'REJECT_POLICY';
  if (et === 'BOUNCE')     return _classifyBounce(event);

  if (et === 'ERROR') {
    const ec = event.errorCode;
    if (ec && errorCodeMap[ec]) return errorCodeMap[ec];
    return 'UNKNOWN';
  }

  if (et === 'DELAY') {
    const dt = event.delayType;
    if (dt && patternMap[dt]) return patternMap[dt];
    return 'THROTTLED';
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
  // More events → slightly higher confidence in the diagnosis
  if (events.length >= 3) confidence += 0.05;
  // Contributing causes introduce ambiguity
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
