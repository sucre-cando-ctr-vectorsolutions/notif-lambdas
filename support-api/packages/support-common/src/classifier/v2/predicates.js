'use strict';

/**
 * Resolve a (possibly dot-notation) field path on an event object.
 * Returns null for missing/undefined values.
 */
function getField(event, field) {
  const parts = field.split('.');
  let val = event;
  for (const p of parts) {
    if (val == null) return null;
    val = val[p];
  }
  return val != null ? val : null;
}

/**
 * Maps first digit of an SMTP status code to its class string.
 */
const SMTP_CLASS_MAP = { '2': '2xx', '4': '4xx', '5': '5xx' };

/**
 * Evaluate a single condition against a single event.
 *
 * Supported ops:
 *   equals    — strict equality
 *   notEquals — strict inequality
 *   in        — value is in the array
 *   notIn     — value is not in the array
 *   regex     — string matches regular expression (case-insensitive)
 *   exists    — field is non-null and non-empty string
 *   notExists — field is null or empty string
 *   smtpClass — SMTP status code belongs to class ('2xx'|'4xx'|'5xx')
 *
 * @param {object} event
 * @param {{ field: string, op: string, value: * }} cond
 * @returns {boolean}
 */
function evalCondition(event, cond) {
  const { field, op, value } = cond;
  const actual = getField(event, field);

  switch (op) {
    case 'equals':    return actual === value;
    case 'notEquals': return actual !== value;
    case 'in':        return Array.isArray(value) && value.includes(actual);
    case 'notIn':     return Array.isArray(value) && !value.includes(actual);
    case 'regex':     return actual != null && new RegExp(value, 'i').test(String(actual));
    case 'exists':    return actual != null && actual !== '';
    case 'notExists': return actual == null || actual === '';
    case 'smtpClass': {
      const code = String(actual || '');
      return SMTP_CLASS_MAP[code[0]] === value;
    }
    default:
      throw new Error(`Unknown predicate op: "${op}"`);
  }
}

/**
 * Evaluate an array of conditions against a single event (AND logic).
 * Empty conditions array = always true.
 *
 * @param {object} event
 * @param {object[]} conditions
 * @returns {boolean}
 */
function evalConditions(event, conditions) {
  if (!conditions || conditions.length === 0) return true;
  return conditions.every(c => evalCondition(event, c));
}

/**
 * Filter a list of events to those that satisfy all conditions.
 *
 * @param {object[]} events
 * @param {object[]} conditions
 * @returns {object[]} matching events
 */
function evalAgainstEvents(events, conditions) {
  if (!events || events.length === 0) return [];
  return events.filter(e => evalConditions(e, conditions));
}

module.exports = { evalCondition, evalConditions, evalAgainstEvents, getField };
