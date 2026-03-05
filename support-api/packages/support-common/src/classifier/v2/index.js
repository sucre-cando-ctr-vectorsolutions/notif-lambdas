'use strict';

const { normalizeTimeline } = require('../normalizeTimeline');
const { loadV2Taxonomy }    = require('./loader');
const { compile }           = require('./compiler');
const { evaluate }          = require('./evaluator');
const { interpolate }       = require('./util');

/**
 * Map a v1-normalized event to the v2 event shape.
 * v2 uses `type` instead of `eventType`, and lower-cases bounceType.
 */
function _toV2(e) {
  return {
    type:          e.eventType,
    smtpStatus:    e.bounceStatusCode  || null,
    diagnostic:    e.bounceDiagnosticCode || null,
    bounceType:    e.bounceType ? e.bounceType.toLowerCase() : null,
    bounceSubType: e.bounceSubType     || null,
    errorCode:     e.errorCode         || null,
    delayType:     e.delayType         || null,
    complaintType: e.complaintType     || null,
    eventTime:     e.eventTime         || null,
    _raw:          e._raw,
  };
}

function _buildBasis(event) {
  const parts = [`type=${event.type}`];
  if (event.bounceType)  parts.push(`bounceType=${event.bounceType}`);
  if (event.smtpStatus)  parts.push(`smtpStatus=${event.smtpStatus}`);
  if (event.errorCode)   parts.push(`errorCode=${event.errorCode}`);
  if (event.delayType)   parts.push(`delayType=${event.delayType}`);
  return parts.join(', ');
}

/**
 * Classify a notification timeline using the v2 rule-graph engine.
 *
 * @param {object[]} rawEvents  - raw events from GraphQL
 * @param {object}   [opts]
 * @param {string}   [opts.version='v2'] - taxonomy version to load
 * @param {boolean}  [opts.debug=false]  - include per-node debug log
 * @returns {{
 *   taxonomyVersion: string,
 *   terminalCause: string,
 *   contributingCauses: string[],
 *   explanation: string,
 *   nextSteps: string[],
 *   classificationBasis: string|null,
 *   rawDiagnostic: string|null,
 *   rulePath: string[],
 *   debug?: object[]
 * }}
 */
function classify(rawEvents, opts) {
  opts = opts || {};
  const version  = opts.version || process.env.TAXONOMY_VERSION || 'v2';
  const taxonomy = loadV2Taxonomy(version);
  const graph    = compile(taxonomy.rules);

  const v1Events = normalizeTimeline(rawEvents);
  const events   = v1Events.map(_toV2);

  const result = evaluate(graph, events, { debug: !!opts.debug });

  const cause      = result.cause;
  const matchedEvt = result.matchedEvent;

  // Build interpolation context from the matched event
  const ctx = {
    cause,
    smtpStatus:   matchedEvt ? (matchedEvt.smtpStatus  || '') : '',
    diagnostic:   matchedEvt ? (matchedEvt.diagnostic   || '') : '',
    bounceType:   matchedEvt ? (matchedEvt.bounceType   || '') : '',
    errorCode:    matchedEvt ? (matchedEvt.errorCode    || '') : '',
    delayType:    matchedEvt ? (matchedEvt.delayType    || '') : '',
  };

  const rawExpl  = taxonomy.explanations[cause] || taxonomy.explanations['UNKNOWN'] || '';
  const rawSteps = taxonomy.nextSteps[cause]    || taxonomy.nextSteps['UNKNOWN']    || [];

  const output = {
    taxonomyVersion:     version,
    terminalCause:       cause,
    contributingCauses:  result.contributingCauses,
    explanation:         interpolate(rawExpl, ctx),
    nextSteps:           rawSteps.map(s => interpolate(s, ctx)),
    classificationBasis: matchedEvt ? _buildBasis(matchedEvt) : null,
    rawDiagnostic:       matchedEvt ? (matchedEvt.diagnostic || null) : null,
    rulePath:            result.rulePath,
  };

  if (opts.debug) {
    output.debug = result.debugLog;
  }

  return output;
}

module.exports = { classify };
