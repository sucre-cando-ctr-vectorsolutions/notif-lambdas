'use strict';

const { Router } = require('express');
const { makeLogger }       = require('support-common/src/util/logger');
const { getRequestId }     = require('support-common/src/util/requestId');
const { toErrorResponse }  = require('support-common/src/util/errors');
const { verifyToken }      = require('support-common/src/auth/oktaJwt');
const { adapt }            = require('./lambdaAdapter');

const searchHandler   = require('../lambdas/search');
const timelineHandler = require('../lambdas/timeline');
const rulesHandler    = require('../lambdas/rules');
const healthHandler   = require('../lambdas/health');

const router = Router();

// ── Auth middleware ───────────────────────────────────────────────────────────

async function authMiddleware(req, res, next) {
  const requestId = getRequestId(null, req.headers);
  req.requestId   = requestId;
  req.logger      = makeLogger(requestId);

  try {
    req.tokenPayload = await verifyToken(req.headers['authorization']);
    next();
  } catch (err) {
    const { statusCode, body } = toErrorResponse(requestId, err);
    return res.status(statusCode).json(body);
  }
}

// ── Routes ────────────────────────────────────────────────────────────────────

// Health check — no auth required
router.get('/health', async (req, res, next) => {
  try {
    await adapt(healthHandler.handler, req, res);
  } catch (err) {
    next(err);
  }
});

router.get('/messages/search', authMiddleware, async (req, res, next) => {
  try {
    await adapt(searchHandler.handler, req, res);
  } catch (err) {
    next(err);
  }
});

router.get('/messages/:messageId/timeline', authMiddleware, async (req, res, next) => {
  try {
    await adapt(timelineHandler.handler, req, res, req.params);
  } catch (err) {
    next(err);
  }
});

router.get('/rules', authMiddleware, async (req, res, next) => {
  try {
    await adapt(rulesHandler.handler, req, res);
  } catch (err) {
    next(err);
  }
});

router.put('/rules', authMiddleware, async (req, res, next) => {
  try {
    await adapt(rulesHandler.handler, req, res);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
