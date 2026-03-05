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

const { classify: classifyV2 } = require('./v2/index');

const DEFAULT_VERSION = process.env.TAXONOMY_VERSION || 'v1';

/**
 * Classifies a notification delivery timeline deterministically.
 *
 * Dispatches to the v2 rule-graph engine when version starts with 'v2',
 * otherwise uses the v1 engine.
 *
 * @param {object[]} rawEvents - Events from GraphQL (emailDeliveryEvents)
 * @param {object}   [opts]    - { version: string, debug: boolean }
 */
function classify(rawEvents, opts) {
  const version = (opts && opts.version) || DEFAULT_VERSION;

  if (version.startsWith('v2')) {
    return classifyV2(rawEvents, opts);
  }

  // ── v1 engine ────────────────────────────────────────────────────────────
  const taxonomy = loadTaxonomy(version);
  const events   = normalizeTimeline(rawEvents);

  const terminalResults    = [];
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
