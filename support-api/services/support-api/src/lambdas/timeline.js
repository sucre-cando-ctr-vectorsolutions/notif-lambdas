'use strict';

const { makeLogger }      = require('support-common/src/util/logger');
const { getRequestId }    = require('support-common/src/util/requestId');
const { toErrorResponse } = require('support-common/src/util/errors');
const { verifyToken }     = require('support-common/src/auth/oktaJwt');
const { validateTimelineInput }  = require('support-common/src/guardrails/validate');
const { executeQuery }           = require('support-common/src/graphql/client');
const { EMAIL_MESSAGE_TIMELINE } = require('support-common/src/graphql/queries');
const { classify }               = require('support-common/src/classifier');

/**
 * Lambda handler for GET /messages/:messageId/timeline
 *
 * Path parameter messageId is in event.pathParameters.
 * year and month are required query parameters (partition pruning).
 */
async function handler(event, context) {
  const requestId = getRequestId(context, event.headers || {});
  const logger    = makeLogger(requestId);
  const start     = Date.now();

  // Support both API Gateway (pathParameters) and Lambda URL (rawPath)
  let messageId = (event.pathParameters || {}).messageId;
  if (!messageId && event.rawPath) {
    const match = event.rawPath.match(/^\/messages\/([^/]+)\/timeline$/);
    if (match) messageId = match[1];
  }
  const qs        = event.queryStringParameters || {};
  const { year, month, taxonomyVersion, debug } = qs;

  logger.info('timeline_start', { messageId });

  // ── Auth ────────────────────────────────────────────────────────────────────
  let tokenPayload; // eslint-disable-line no-unused-vars
  try {
    const authorizerPayload = event.requestContext &&
      event.requestContext.authorizer &&
      event.requestContext.authorizer.tokenPayload;
    if (authorizerPayload) {
      tokenPayload = typeof authorizerPayload === 'string'
        ? JSON.parse(authorizerPayload)
        : authorizerPayload;
    } else {
      tokenPayload = await verifyToken((event.headers || {})['authorization']);
    }
  } catch (err) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  // ── Validate ────────────────────────────────────────────────────────────────
  try {
    validateTimelineInput({ messageId, year, month });
  } catch (err) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  // ── GraphQL call ────────────────────────────────────────────────────────────
  let gqlData, gqlMs;
  try {
    const result = await executeQuery(
      EMAIL_MESSAGE_TIMELINE,
      { input: { emailMessageId: messageId, year: parseInt(year, 10), month: parseInt(month, 10) } },
      { logger, requestId },
    );
    gqlData = result.data;
    gqlMs   = result.gqlMs;
  } catch (err) {
    logger.error('graphql_error', { error: err.message });
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  const timelineResult = (gqlData && gqlData.emailMessageTimeline) || {};

  // 404 if message not found
  if (!timelineResult.emailMessage) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, {
      code: 'NOT_FOUND', message: `Message ${messageId} not found`, statusCode: 404,
    });
    return { statusCode, body: JSON.stringify(errBody) };
  }

  const rawEvents    = timelineResult.events || [];
  const emailMessage = timelineResult.emailMessage;

  // ── Classify ────────────────────────────────────────────────────────────────
  const classifyOpts = {
    version: taxonomyVersion || undefined,
    debug:   debug === 'true',
  };

  let overallClassification;
  try {
    overallClassification = classify(rawEvents, classifyOpts);
  } catch (err) {
    logger.warn('classification_failed', { error: err.message });
    overallClassification = {
      taxonomyVersion:     taxonomyVersion || 'v1',
      terminalCause:       'UNKNOWN',
      contributingCauses:  [],
      explanation:         'Classification failed due to an internal error.',
      nextSteps:           [],
      rawDiagnostic:       null,
      classificationBasis: null,
      rulePath:            null,
    };
  }

  const totalMs = Date.now() - start;
  logger.info('timeline_complete', {
    totalMs,
    gqlMs,
    eventCount:    rawEvents.length,
    terminalCause: overallClassification.terminalCause,
  });

  const response = {
    requestId,
    // Arch spec: top-level key is "message" with renamed fields
    message: {
      emailMessageId: emailMessage.emailMessageId || messageId,
      recipient:      emailMessage.recipientAddress || null,
      subject:        emailMessage.subject           || null,
      status:         (emailMessage.status || '').toLowerCase() || null,
      lastEventAt:    emailMessage.statusDateTime    || null,
      messageId:      emailMessage.messageId         || null,
      // Extra context fields (not in arch spec response but useful for CX)
      applicationId:    emailMessage.applicationId    || null,
      externalTenantId: emailMessage.externalTenantId || null,
      externalUserId:   emailMessage.externalUserId   || null,
    },
    timeline: rawEvents.map(event => ({ event, classification: null })),
    overallClassification,
  };

  return { statusCode: 200, body: JSON.stringify(response) };
}

module.exports = { handler };
