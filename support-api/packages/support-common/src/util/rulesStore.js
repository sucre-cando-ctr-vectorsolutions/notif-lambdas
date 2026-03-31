'use strict';

const fs     = require('fs');
const path   = require('path');
const config = require('./config');

const DEFAULT_RULES_PATH = path.join(
  __dirname,
  '../../taxonomy/v2/rules.json'
);

// ── In-memory cache ──────────────────────────────────────────────────────────
let _cachedRules = null;

// ── Lazy S3 client ───────────────────────────────────────────────────────────
let _s3Client = null;

function _getS3Client() {
  if (!_s3Client) {
    const { S3Client } = require('@aws-sdk/client-s3');
    _s3Client = new S3Client({});
  }
  return _s3Client;
}

/**
 * Reads the v2 taxonomy rules.
 *
 * When RULES_BUCKET is configured, reads from S3 and caches in memory.
 * Otherwise falls back to filesystem read (local dev).
 *
 * @returns {Promise<object>} Parsed rules JSON
 */
async function getRules() {
  if (_cachedRules) return _cachedRules;

  const bucket = config.app.rulesBucket;
  const key    = config.app.rulesKey;

  if (bucket && key) {
    const { GetObjectCommand } = require('@aws-sdk/client-s3');
    const client = _getS3Client();
    const resp   = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const body   = await resp.Body.transformToString();
    _cachedRules = JSON.parse(body);
    return _cachedRules;
  }

  // Filesystem fallback (local dev)
  const rulesPath = config.app.rulesPath || DEFAULT_RULES_PATH;
  const content   = fs.readFileSync(rulesPath, 'utf8');
  _cachedRules    = JSON.parse(content);
  return _cachedRules;
}

/**
 * Writes the v2 taxonomy rules.
 *
 * Validates the rules structure, writes to S3 (or filesystem in local dev),
 * and clears the in-memory cache so the next getRules() fetches fresh data.
 *
 * @param {object} rules - Rules object with version, entryNode, and nodes
 * @returns {Promise<void>}
 * @throws {Error} If rules structure is invalid
 */
async function putRules(rules) {
  if (!rules || !rules.version || !rules.entryNode || !Array.isArray(rules.nodes)) {
    const err = new Error('Invalid rules JSON: missing version, entryNode, or nodes');
    err.code = 'INVALID_RULES';
    err.statusCode = 400;
    throw err;
  }

  const bucket = config.app.rulesBucket;
  const key    = config.app.rulesKey;

  if (bucket && key) {
    const { PutObjectCommand } = require('@aws-sdk/client-s3');
    const client = _getS3Client();
    await client.send(new PutObjectCommand({
      Bucket:      bucket,
      Key:         key,
      Body:        JSON.stringify(rules, null, 2),
      ContentType: 'application/json',
    }));
  } else {
    // Filesystem fallback (local dev)
    const rulesPath = config.app.rulesPath || DEFAULT_RULES_PATH;
    fs.writeFileSync(rulesPath, JSON.stringify(rules, null, 2), 'utf8');
  }

  // Clear cache so next getRules() fetches fresh
  _cachedRules = null;
}

/**
 * Clears the in-memory rules cache. Useful for testing.
 */
function clearCache() {
  _cachedRules = null;
}

module.exports = { getRules, putRules, clearCache };
