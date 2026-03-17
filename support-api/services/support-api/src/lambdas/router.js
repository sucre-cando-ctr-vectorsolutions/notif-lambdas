'use strict';

const searchHandler = require('./search');
const timelineHandler = require('./timeline');
const rulesHandler = require('./rules');

/**
 * Lambda router handler - routes requests to appropriate handler based on path
 * Supports both API Gateway and Lambda URL formats
 */
async function handler(event, context) {
  const path = event.rawPath || event.path || '';
  const method = (event.requestContext?.http?.method || event.httpMethod || 'GET').toUpperCase();

  console.log(`[router] ${method} ${path}`);

  // Route: GET /api/v1/messages/search or /messages/search
  if (path.match(/\/(api\/v1\/)?messages\/search$/) && method === 'GET') {
    return searchHandler.handler(event, context);
  }

  // Route: GET /api/v1/messages/:messageId/timeline or /messages/:messageId/timeline
  const timelineMatch = path.match(/\/(api\/v1\/)?messages\/([^/]+)\/timeline$/);
  if (timelineMatch && method === 'GET') {
    // Inject pathParameters for timeline handler
    event.pathParameters = event.pathParameters || {};
    event.pathParameters.messageId = timelineMatch[2];
    return timelineHandler.handler(event, context);
  }

  // Route: GET /api/v1/rules or /rules
  if (path.match(/\/(api\/v1\/)?rules$/) && (method === 'GET' || method === 'PUT')) {
    return rulesHandler.handler(event, context);
  }

  // 404 Not Found
  return {
    statusCode: 404,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      error: {
        code: 'NOT_FOUND',
        message: `Route not found: ${method} ${path}`,
      },
    }),
  };
}

module.exports = { handler };
