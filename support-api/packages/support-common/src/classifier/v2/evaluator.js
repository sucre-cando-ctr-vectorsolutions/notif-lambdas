'use strict';

const { pickEvents } = require('./util');
const { evalAgainstEvents } = require('./predicates');

const MAX_HOPS = 50; // guard against misconfigured cycles

/**
 * Walks the compiled rule graph against a normalized v2 event timeline.
 *
 * Traversal rules:
 *   - Start at graph.entryNode
 *   - At each node, filter events by eventFilter + matchMode, then test conditions
 *   - Match: record cause + matchedEvent; if node.onMatch → go there; else STOP
 *   - No match: go to node.next (or node.onNoMatch if defined); null → STOP
 *
 * Contributing nodes run as an independent scan after the main traversal.
 *
 * @param {object}   graph   - compiled graph from compiler.js
 * @param {object[]} events  - normalized v2 events
 * @param {object}   [opts]
 * @param {boolean}  [opts.debug=false] - collect per-node debug info
 * @returns {{
 *   cause: string,
 *   matchedEvent: object|null,
 *   contributingCauses: string[],
 *   rulePath: string[],
 *   debugLog: object[]|null
 * }}
 */
function evaluate(graph, events, opts) {
  opts = opts || {};
  const { entryNode, nodeMap, contributingNodes } = graph;
  const debugLog = opts.debug ? [] : null;
  const rulePath = [];

  let currentId = entryNode;
  let terminalCause = 'UNKNOWN';
  let matchedEvent = null;
  let hops = 0;

  while (currentId && hops < MAX_HOPS) {
    hops++;
    const node = nodeMap[currentId];
    if (!node) break;

    rulePath.push(currentId);

    const candidates = pickEvents(events, node.eventFilter || null, node.matchMode || 'any');
    const matched    = evalAgainstEvents(candidates, node.conditions || []);
    const isMatch    = matched.length > 0;

    if (debugLog) {
      debugLog.push({ node: currentId, candidates: candidates.length, matched: matched.length, isMatch });
    }

    if (isMatch) {
      if (node.cause) {
        terminalCause = node.cause;
        matchedEvent  = matched[matched.length - 1]; // prefer latest matched event
      }
      // onMatch overrides default stop behaviour — allows branching sub-graphs
      currentId = node.onMatch || null;
    } else {
      currentId = node.onNoMatch !== undefined ? node.onNoMatch : node.next || null;
    }
  }

  // ── Contributing causes (independent scan, never overrides terminal) ────────
  const contributingCauses = [];
  for (const contribNode of (contributingNodes || [])) {
    const candidates = pickEvents(events, contribNode.eventFilter || null, contribNode.matchMode || 'any');
    const matched    = evalAgainstEvents(candidates, contribNode.conditions || []);
    if (matched.length > 0 && contribNode.cause && !contributingCauses.includes(contribNode.cause)) {
      contributingCauses.push(contribNode.cause);
    }
  }

  return { cause: terminalCause, matchedEvent, contributingCauses, rulePath, debugLog };
}

module.exports = { evaluate };
