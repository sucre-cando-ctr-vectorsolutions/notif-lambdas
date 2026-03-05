'use strict';

const path = require('path');
const fs   = require('fs');

function _getBase(version) {
  // AWS Lambda Layer path takes precedence
  const layerPath = `/opt/nodejs/node_modules/support-common/taxonomy/${version}`;
  if (fs.existsSync(layerPath)) return layerPath;
  // Local workspace fallback
  return path.join(__dirname, '../../../taxonomy', version);
}

const _cache = Object.create(null);

/**
 * Loads and caches a v2 taxonomy bundle from disk.
 *
 * @param {string} version - e.g. 'v2'
 * @returns {{ version: string, rules: object, explanations: object, nextSteps: object }}
 * @throws {Error} if any taxonomy file is missing or malformed
 */
function loadV2Taxonomy(version) {
  if (_cache[version]) return _cache[version];

  const base = _getBase(version);

  function load(file) {
    const filePath = path.join(base, file);
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (e) {
      throw new Error(`Failed to load taxonomy file "${filePath}": ${e.message}`);
    }
  }

  const taxonomy = {
    version,
    rules:        load('rules.json'),
    explanations: load('explanations.json'),
    nextSteps:    load('next_steps.json'),
  };

  _cache[version] = taxonomy;
  return taxonomy;
}

/** Clear the in-process cache (useful in tests). */
function clearCache() {
  for (const k of Object.keys(_cache)) delete _cache[k];
}

module.exports = { loadV2Taxonomy, clearCache };
