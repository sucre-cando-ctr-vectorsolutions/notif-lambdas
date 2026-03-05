'use strict';

const VALID_MATCH_MODES = new Set(['any', 'latest', 'scan']);
const VALID_OPS = new Set(['equals', 'notEquals', 'in', 'notIn', 'regex', 'exists', 'notExists', 'smtpClass']);

/**
 * Validates the raw rules.json object without AJV.
 * Returns an array of error strings; empty = valid.
 *
 * @param {*} rules
 * @returns {string[]}
 */
function validateRules(rules) {
  const errors = [];

  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) {
    return ['rules must be a non-array object'];
  }
  if (typeof rules.version !== 'string' || !rules.version) {
    errors.push('rules.version must be a non-empty string');
  }
  if (typeof rules.entryNode !== 'string' || !rules.entryNode) {
    errors.push('rules.entryNode must be a non-empty string');
  }
  if (!Array.isArray(rules.nodes)) {
    errors.push('rules.nodes must be an array');
    return errors; // can't validate nodes further
  }
  if (rules.nodes.length === 0) {
    errors.push('rules.nodes must not be empty');
  }

  const seenIds = new Set();

  for (let i = 0; i < rules.nodes.length; i++) {
    const node = rules.nodes[i];
    const p = `nodes[${i}]`;

    if (!node || typeof node !== 'object') {
      errors.push(`${p} must be an object`);
      continue;
    }
    if (typeof node.id !== 'string' || !node.id) {
      errors.push(`${p}.id must be a non-empty string`);
    } else if (seenIds.has(node.id)) {
      errors.push(`${p}.id "${node.id}" is duplicated`);
    } else {
      seenIds.add(node.id);
    }
    if (node.matchMode !== undefined && !VALID_MATCH_MODES.has(node.matchMode)) {
      errors.push(`${p}.matchMode must be one of: ${[...VALID_MATCH_MODES].join(', ')}`);
    }
    if (node.eventFilter !== undefined && node.eventFilter !== null && !Array.isArray(node.eventFilter)) {
      errors.push(`${p}.eventFilter must be null or an array of strings`);
    }
    if (node.conditions !== undefined) {
      if (!Array.isArray(node.conditions)) {
        errors.push(`${p}.conditions must be an array`);
      } else {
        for (let j = 0; j < node.conditions.length; j++) {
          const cond = node.conditions[j];
          const cp = `${p}.conditions[${j}]`;
          if (!cond || typeof cond !== 'object') {
            errors.push(`${cp} must be an object`);
            continue;
          }
          if (typeof cond.field !== 'string' || !cond.field) {
            errors.push(`${cp}.field must be a non-empty string`);
          }
          if (!VALID_OPS.has(cond.op)) {
            errors.push(`${cp}.op must be one of: ${[...VALID_OPS].join(', ')}`);
          }
          if (['in', 'notIn'].includes(cond.op) && !Array.isArray(cond.value)) {
            errors.push(`${cp}.value must be an array when op is "${cond.op}"`);
          }
        }
      }
    }
  }

  // Validate contributingNodes if present
  if (rules.contributingNodes !== undefined && !Array.isArray(rules.contributingNodes)) {
    errors.push('rules.contributingNodes must be an array');
  }

  return errors;
}

module.exports = { validateRules };
