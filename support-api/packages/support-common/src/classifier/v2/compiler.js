'use strict';

const { validateRules } = require('./schema');

/**
 * Compiles a raw rules.json object into an executable graph.
 *
 * Validates the schema, indexes nodes by id, and verifies all
 * node references (next, onMatch, onNoMatch) point to existing nodes.
 *
 * @param {object} rules - parsed rules.json
 * @returns {{
 *   version: string,
 *   entryNode: string,
 *   nodeMap: Record<string, object>,
 *   contributingNodes: object[]
 * }}
 * @throws {Error} if validation or reference-check fails
 */
function compile(rules) {
  const errors = validateRules(rules);
  if (errors.length > 0) {
    throw new Error(`Invalid rules: ${errors.join('; ')}`);
  }

  const nodeMap = Object.create(null);
  for (const node of rules.nodes) {
    nodeMap[node.id] = node;
  }

  // Verify all node cross-references are resolvable
  for (const node of rules.nodes) {
    for (const ref of [node.next, node.onMatch, node.onNoMatch]) {
      if (ref != null && !nodeMap[ref]) {
        throw new Error(`Node "${node.id}" references unknown node "${ref}"`);
      }
    }
  }

  if (!nodeMap[rules.entryNode]) {
    throw new Error(`Entry node "${rules.entryNode}" not found in nodes`);
  }

  return {
    version: rules.version,
    entryNode: rules.entryNode,
    nodeMap,
    contributingNodes: rules.contributingNodes || [],
  };
}

module.exports = { compile };
