'use strict';

const { normalizeTimeline }  = require('./normalizeTimeline');
const { loadTaxonomy }       = require('./taxonomyLoader');
const {
  TERMINAL_TYPES,
  CONTRIBUTING_TYPES,
  classifyEvent,
  resolvePrecedence,
  computeConfidence,
} = require('./rules');

const DEFAULT_VERSION = process.env.TAXONOMY_VERSION || 'v1';

/**
 * Classifies a notification delivery timeline deterministically.
 *
 * @param {object[]} rawEvents - Events from GraphQL (emailDeliveryEvents or notificationTimeline.events)
 * @param {object}   opts      - { version: string }
 * @returns {{
 *   taxonomyVersion: string,
 *   terminalCause: string,
 *   contributingCauses: string[],
 *   confidence: number,
 *   explanation: string,
 *   nextSteps: string[]
 * }}
 */
function classify(rawEvents, opts) {
  const version  = (opts && opts.version) || DEFAULT_VERSION;
  const taxonomy = loadTaxonomy(version);
  const events   = normalizeTimeline(rawEvents);

  const terminalCauses     = [];
  const contributingCauses = [];

  for (const event of events) {
    const cause = classifyEvent(event, taxonomy);
    if (!cause) continue;

    if (TERMINAL_TYPES.has(event.eventType)) {
      if (!terminalCauses.includes(cause)) terminalCauses.push(cause);
    } else if (CONTRIBUTING_TYPES.has(event.eventType)) {
      if (!contributingCauses.includes(cause)) contributingCauses.push(cause);
    }
  }

  const terminalCause = resolvePrecedence(terminalCauses);
  const confidence    = computeConfidence(terminalCause, contributingCauses, events);

  const explanation = taxonomy.explanations[terminalCause]
    || taxonomy.explanations['UNKNOWN']
    || 'No explanation available.';

  const nextSteps = taxonomy.nextSteps[terminalCause]
    || taxonomy.nextSteps['UNKNOWN']
    || [];

  return {
    taxonomyVersion: taxonomy.version,
    terminalCause,
    contributingCauses,
    confidence,
    explanation,
    nextSteps,
  };
}

module.exports = { classify };
