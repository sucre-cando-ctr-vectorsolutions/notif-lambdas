'use strict';

const { makeLogger }     = require('support-common/src/util/logger');
const { getRequestId }   = require('support-common/src/util/requestId');
const { errorResponse }  = require('support-common/src/util/errors');
const { getRules, putRules } = require('support-common/src/util/rulesStore');

async function handler(event, context) {
  const requestId = getRequestId(context, event.headers || {});
  const logger    = makeLogger(requestId);
  const method    = event.httpMethod;

  if (method === 'GET') {
    try {
      const rules = await getRules();
      return { statusCode: 200, body: JSON.stringify(rules) };
    } catch (err) {
      logger.error('rules_read_error', { error: err.message });
      if (!err.code) err.code = 'READ_ERROR';
      return errorResponse(requestId, err);
    }
  }

  if (method === 'PUT') {
    try {
      const rules = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
      await putRules(rules);
      logger.info('rules_saved', { nodeCount: rules.nodes.length });
      return { statusCode: 200, body: JSON.stringify({ ok: true }) };
    } catch (err) {
      logger.error('rules_write_error', { error: err.message });
      if (!err.code) err.code = 'WRITE_ERROR';
      return errorResponse(requestId, err);
    }
  }

  return errorResponse(requestId, {
    code: 'METHOD_NOT_ALLOWED',
    message: `Method ${method} not allowed`,
    statusCode: 405,
  });
}

module.exports = { handler };
