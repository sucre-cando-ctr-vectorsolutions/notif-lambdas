'use strict';

const path = require('path');
const fs   = require('fs');

/**
 * Resolves the base path for taxonomy files.
 * Checks the Lambda Layer path first, then falls back to the package-local path.
 */
function _getTaxonomyBase(version) {
  // AWS Lambda Layer: /opt/nodejs/node_modules/support-common/taxonomy/<version>
  const layerPath = `/opt/nodejs/node_modules/support-common/taxonomy/${version}`;
  if (fs.existsSync(layerPath)) return layerPath;

  // Local workspace: packages/support-common/taxonomy/<version>
  return path.join(__dirname, '../../taxonomy', version);
}

const _cache = {};

/**
 * Loads and caches a versioned taxonomy from disk.
 * @param {string} version - e.g. 'v1'
 * @returns {{ version, errorCodeMap, patternMap, explanations, nextSteps }}
 */
function loadTaxonomy(version) {
  if (_cache[version]) return _cache[version];

  const base = _getTaxonomyBase(version);

  function load(file) {
    const filePath = path.join(base, file);
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (e) {
      throw new Error(`Failed to load taxonomy file ${filePath}: ${e.message}`);
    }
  }

  const taxonomy = {
    version,
    errorCodeMap: load('error_code_map.json'),
    patternMap:   load('pattern_map.json'),
    explanations: load('explanations.json'),
    nextSteps:    load('next_steps.json'),
  };

  _cache[version] = taxonomy;
  return taxonomy;
}

module.exports = { loadTaxonomy };
