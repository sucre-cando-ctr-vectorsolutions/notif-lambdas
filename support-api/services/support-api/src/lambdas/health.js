'use strict';

/**
 * Health check Lambda handler.
 *
 * Returns service status without requiring authentication.
 * Used by monitoring and load balancers to verify the service is running.
 */
async function handler(_event, _context) {
  return {
    statusCode: 200,
    body: JSON.stringify({
      status: 'ok',
      timestamp: new Date().toISOString(),
    }),
  };
}

module.exports = { handler };
