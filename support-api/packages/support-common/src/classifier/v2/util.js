'use strict';

/**
 * Simple template interpolation — replaces {{key}} with ctx[key].
 * Unknown keys are left as-is ({{key}} unchanged).
 *
 * @param {string} template
 * @param {object} ctx
 * @returns {string}
 */
function interpolate(template, ctx) {
  if (!template || !ctx) return template || '';
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = ctx[key];
    return val != null && val !== '' ? String(val) : `{{${key}}}`;
  });
}

/**
 * Pick events from the timeline based on eventFilter and matchMode.
 *
 * @param {object[]} events     - normalized v2 events ({ type, ... })
 * @param {string[]|null} eventFilter - whitelist of event types; null = all
 * @param {'any'|'latest'|'scan'} matchMode
 * @returns {object[]}
 */
function pickEvents(events, eventFilter, matchMode) {
  let filtered = events;
  if (Array.isArray(eventFilter) && eventFilter.length > 0) {
    filtered = events.filter(e => eventFilter.includes(e.type));
  }
  if (filtered.length === 0) return [];
  if (matchMode === 'latest') return [filtered[filtered.length - 1]];
  return filtered; // 'any' and 'scan'
}

module.exports = { interpolate, pickEvents };
