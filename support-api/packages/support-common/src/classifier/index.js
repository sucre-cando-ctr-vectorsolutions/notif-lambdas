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
 * @param {object[]} rawEvents - Events from GraphQL (emailDeliveryEvents)
 * @param {object}   opts      - { version: string }
 * @returns {{
 *   taxonomyVersion: string,
 *   terminalCause: string,
 *   contributingCauses: string[],
 *   confidence: number,
 *   explanation: string,
 *   nextSteps: string[],
 *   rawDiagnostic: string|null,
 *   classificationBasis: string|null
 * }}
 */
function classify(rawEvents, opts) {
  const version  = (opts && opts.version) || DEFAULT_VERSION;
  const taxonomy = loadTaxonomy(version);
  const events   = normalizeTimeline(rawEvents);

  const terminalResults    = []; // { cause, rawDiagnostic, classificationBasis }
  const contributingCauses = [];

  for (const event of events) {
    const result = classifyEvent(event, taxonomy);
    if (!result) continue;

    if (TERMINAL_TYPES.has(event.eventType)) {
      if (!terminalResults.find(r => r.cause === result.cause)) {
        terminalResults.push(result);
      }
    } else if (CONTRIBUTING_TYPES.has(event.eventType)) {
      if (!contributingCauses.includes(result.cause)) contributingCauses.push(result.cause);
    }
  }

  const terminalCauses = terminalResults.map(r => r.cause);
  const terminalCause  = resolvePrecedence(terminalCauses);
  const confidence     = computeConfidence(terminalCause, contributingCauses, events);

  // Diagnostic fields come from the winning terminal event
  const winningResult = terminalResults.find(r => r.cause === terminalCause);

  const explanation = taxonomy.explanations[terminalCause]
    || taxonomy.explanations['UNKNOWN']
    || 'No explanation available.';

  const nextSteps = taxonomy.nextSteps[terminalCause]
    || taxonomy.nextSteps['UNKNOWN']
    || [];

  return {
    taxonomyVersion:     taxonomy.version,
    terminalCause,
    contributingCauses,
    confidence,
    explanation,
    nextSteps,
    rawDiagnostic:       winningResult ? winningResult.rawDiagnostic       : null,
    classificationBasis: winningResult ? winningResult.classificationBasis : null,
  };
}

module.exports = { classify };
