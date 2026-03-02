'use strict';

/**
 * Minimal structured JSON logger.
 * Each call emits a single-line JSON object to stdout (or stderr for errors).
 * requestId flows through every log line for correlation.
 */
function makeLogger(requestId) {
  function log(level, message, extra) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      requestId: requestId || 'none',
      message,
      ...(extra || {}),
    };
    const line = JSON.stringify(entry) + '\n';
    if (level === 'error') {
      process.stderr.write(line);
    } else {
      process.stdout.write(line);
    }
  }

  return {
    info:  (msg, extra) => log('info',  msg, extra),
    warn:  (msg, extra) => log('warn',  msg, extra),
    error: (msg, extra) => log('error', msg, extra),
    debug: (msg, extra) => {
      if (process.env.LOG_LEVEL === 'debug') log('debug', msg, extra);
    },
  };
}

module.exports = { makeLogger };
