'use strict';

const { randomUUID } = require('crypto');

function generateRequestId() {
  return randomUUID();
}

/**
 * Resolves a request ID from, in order of preference:
 *   1. Lambda context awsRequestId
 *   2. Incoming x-request-id / x-amzn-requestid header
 *   3. A freshly generated UUID
 */
function getRequestId(lambdaContext, headers) {
  if (lambdaContext && lambdaContext.awsRequestId) {
    return lambdaContext.awsRequestId;
  }
  const h = headers || {};
  return h['x-request-id'] || h['x-amzn-requestid'] || generateRequestId();
}

module.exports = { generateRequestId, getRequestId };
