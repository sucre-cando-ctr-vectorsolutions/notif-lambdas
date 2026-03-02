'use strict';

const { makeLogger }      = require('support-common/src/util/logger');
const { getRequestId }    = require('support-common/src/util/requestId');
const { toErrorResponse } = require('support-common/src/util/errors');
const { verifyToken, assertTenantAccess } = require('support-common/src/auth/oktaJwt');
const { validateTimelineInput }           = require('support-common/src/guardrails/validate');
const { executeQuery }                    = require('support-common/src/graphql/client');
const { NOTIFICATION_TIMELINE }           = require('support-common/src/graphql/queries');
const { classify }                        = require('support-common/src/classifier');

/**
 * Lambda handler for GET /timeline/:messageId
 *
 * Path parameter messageId is in event.pathParameters.
 * Tenant / app scope is in event.queryStringParameters.
 */
async function handler(event, context) {
  const requestId = getRequestId(context, event.headers || {});
  const logger    = makeLogger(requestId);
  const start     = Date.now();

  const messageId     = (event.pathParameters || {}).messageId;
  const qs            = event.queryStringParameters || {};
  const applicationId = qs.applicationId;
  const tenantId      = qs.tenantId;

  logger.info('timeline_start', { messageId });

  // ── Auth ────────────────────────────────────────────────────────────────────
  let tokenPayload;
  try {
    tokenPayload = await verifyToken((event.headers || {})['authorization']);
  } catch (err) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  // ── Validate ────────────────────────────────────────────────────────────────
  try {
    validateTimelineInput({ applicationId, tenantId, messageId });
  } catch (err) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  // ── Tenant scoping ──────────────────────────────────────────────────────────
  try {
    assertTenantAccess(tokenPayload, tenantId);
  } catch (err) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  // ── GraphQL call ────────────────────────────────────────────────────────────
  let gqlData, gqlMs;
  try {
    const result = await executeQuery(
      NOTIFICATION_TIMELINE,
      { applicationId, tenantId, messageId },
      { logger, requestId },
    );
    gqlData = result.data;
    gqlMs   = result.gqlMs;
  } catch (err) {
    logger.error('graphql_error', { error: err.message });
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  const timelineResult = (gqlData && gqlData.notificationTimeline) || {};
  const rawEvents      = timelineResult.events  || [];
  const message        = timelineResult.message || {};

  // ── Classify ────────────────────────────────────────────────────────────────
  let classification;
  try {
    classification = classify(rawEvents);
  } catch (err) {
    logger.warn('classification_failed', { error: err.message });
    classification = {
      taxonomyVersion:     'v1',
      terminalCause:       'UNKNOWN',
      contributingCauses:  [],
      confidence:          0,
      explanation:         'Classification failed due to an internal error.',
      nextSteps:           [],
    };
  }

  const totalMs = Date.now() - start;
  logger.info('timeline_complete', {
    totalMs,
    gqlMs,
    eventCount:    rawEvents.length,
    terminalCause: classification.terminalCause,
  });

  const response = {
    requestId,
    message: {
      messageId:         message.messageId         || messageId,
      recipient:         message.recipient         || null,
      senderAddress:     message.senderAddress     || null,
      subject:           message.subject           || null,
      createdAt:         message.createdAt         || null,
      applicationId:     message.applicationId     || applicationId,
      tenantId:          message.tenantId          || tenantId,
      providerMessageId: message.providerMessageId || null,
    },
    timeline:       rawEvents,
    classification,
  };

  return { statusCode: 200, body: JSON.stringify(response) };
}

module.exports = { handler };
