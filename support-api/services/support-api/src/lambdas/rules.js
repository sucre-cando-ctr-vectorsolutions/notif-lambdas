'use strict';

const fs   = require('fs');
const path = require('path');
const { makeLogger }   = require('support-common/src/util/logger');
const { getRequestId } = require('support-common/src/util/requestId');
const config           = require('support-common/src/util/config');

const DEFAULT_RULES_PATH = path.join(
  __dirname,
  '../../../../packages/support-common/taxonomy/v2/rules.json'
);

const RULES_PATH = config.app.rulesPath || DEFAULT_RULES_PATH;

async function handler(event, context) {
  const requestId = getRequestId(context, event.headers || {});
  const logger    = makeLogger(requestId);
  const method    = event.httpMethod;

  if (method === 'GET') {
    try {
      const content = fs.readFileSync(RULES_PATH, 'utf8');
      const rules   = JSON.parse(content);
      return { statusCode: 200, body: JSON.stringify(rules) };
    } catch (err) {
      logger.error('rules_read_error', { error: err.message });
      return {
        statusCode: 500,
        body: JSON.stringify({ error: { code: 'READ_ERROR', message: err.message } }),
      };
    }
  }

  if (method === 'PUT') {
    try {
      const rules = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
      if (!rules || !rules.version || !rules.entryNode || !Array.isArray(rules.nodes)) {
        return {
          statusCode: 400,
          body: JSON.stringify({
            error: { code: 'INVALID_RULES', message: 'Invalid rules JSON: missing version, entryNode, or nodes' },
          }),
        };
      }
      fs.writeFileSync(RULES_PATH, JSON.stringify(rules, null, 2), 'utf8');
      logger.info('rules_saved', { nodeCount: rules.nodes.length });
      return { statusCode: 200, body: JSON.stringify({ ok: true }) };
    } catch (err) {
      logger.error('rules_write_error', { error: err.message });
      return {
        statusCode: 500,
        body: JSON.stringify({ error: { code: 'WRITE_ERROR', message: err.message } }),
      };
    }
  }

  return {
    statusCode: 405,
    body: JSON.stringify({ error: { code: 'METHOD_NOT_ALLOWED', message: `Method ${method} not allowed` } }),
  };
}

module.exports = { handler };
