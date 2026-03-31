'use strict';

// Load .env only in non-test environments (tests set env vars themselves)
if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config();
}

const express    = require('express');
const { makeLogger } = require('support-common/src/util/logger');
const routes         = require('./routes');

const PORT   = parseInt(process.env.PORT || '3000', 10);
const logger = makeLogger('startup');
const app    = express();

// ── Middleware ────────────────────────────────────────────────────────────────

// Security headers on every response
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(express.json());

// CORS — allow local UI dev (localhost:5173) and any configured origin
const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map(s => s.trim());
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!origin || ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Per-request timing
app.use((req, _res, next) => {
  req._startTime = Date.now();
  next();
});

app.use((req, res, next) => {
  res.on('finish', () => {
    const log = makeLogger(req.requestId || 'none');
    log.info('http_request', {
      method:     req.method,
      path:       req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - (req._startTime || Date.now()),
    });
  });
  next();
});

// ── API routes ────────────────────────────────────────────────────────────────

app.use('/api/v1', routes);

// 404 handler (must come after routes)
app.use((_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
});

// Global error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  const log = makeLogger(req.requestId || 'none');
  log.error('unhandled_error', { error: err.message });
  res.status(500).json({
    requestId: req.requestId || 'none',
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
  });
});

// ── Start (only when run directly, not when imported by tests) ────────────────

if (require.main === module) {
  app.listen(PORT, () => {
    logger.info('server_started', { port: PORT, env: process.env.NODE_ENV || 'development' });
    console.log(`Support API listening on http://localhost:${PORT}/api/v1`);
  });
}

module.exports = app;
