'use strict';

const { makeLogger }      = require('support-common/src/util/logger');
const { getRequestId }    = require('support-common/src/util/requestId');
const { toErrorResponse } = require('support-common/src/util/errors');
const { verifyToken, assertTenantAccess } = require('support-common/src/auth/oktaJwt');
const { validateSearchInput }             = require('support-common/src/guardrails/validate');
const { executeQuery }                    = require('support-common/src/graphql/client');
const { SEARCH_EMAIL_MESSAGES }           = require('support-common/src/graphql/queries');
const config                              = require('support-common/src/util/config');

const APPLICATION_ID = config.app.applicationId;

/**
 * Lambda handler for GET /messages/search
 *
 * Accepts API Gateway proxy event.  Also called directly by Express via the
 * lambdaAdapter, which builds an equivalent event object.
 */
async function handler(event, context) {
  const requestId = getRequestId(context, event.headers || {});
  const logger    = makeLogger(requestId);
  const start     = Date.now();

  logger.info('search_start', { path: event.path });

  // ── Auth ────────────────────────────────────────────────────────────────────
  let tokenPayload;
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

  // ── Parse + validate query params ──────────────────────────────────────────
  const qs = event.queryStringParameters || {};

  let params;
  try {
    params = validateSearchInput(qs);
  } catch (err) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  // ── Tenant scoping ──────────────────────────────────────────────────────────
  try {
    assertTenantAccess(tokenPayload, params.externalTenantId);
  } catch (err) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  // ── GraphQL call ────────────────────────────────────────────────────────────
  let gqlData, gqlMs;
  try {
    const result = await executeQuery(
      SEARCH_EMAIL_MESSAGES,
      {
        input: {
          applicationId:    params.applicationId || APPLICATION_ID || null,
          externalTenantId: params.externalTenantId,
          year:             params.year,
          month:            params.month,
          dateFrom:         params.dateFrom,
          dateTo:           params.dateTo,
          recipients:       params.recipients ?? [], // GraphQL field is non-nullable; pass [] when no filter
          statuses:         params.statuses,
          sender:           params.sender,
          page:             params.page,
          pageSize:         params.pageSize,
        },
      },
      { logger, requestId },
    );
    gqlData = result.data;
    gqlMs   = result.gqlMs;
  } catch (err) {
    logger.error('graphql_error', { error: err.message });
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  const totalMs      = Date.now() - start;
  const searchResult = (gqlData && gqlData.searchEmailMessages) || { emailMessages: [], pagination: {} };
  const pg           = searchResult.pagination || {};

  logger.info('search_complete', { totalMs, gqlMs, messageCount: (searchResult.emailMessages || []).length });

  const response = {
    requestId,
    messages: (searchResult.emailMessages || []).map(item => ({
      id:               item.emailMessageId   || null,
      recipient:        item.recipientAddress || null,
      subject:          item.subject          || null,
      status:           (item.status || '').toLowerCase() || null,
      lastEventAt:      item.statusDateTime   || null,
      messageId:        item.messageId        || null,
      applicationId:    item.applicationId    || null,
      externalTenantId: item.externalTenantId || null,
      externalUserId:   item.externalUserId   || null,
    })),
    pagination: {
      page:        pg.page        ?? params.page,
      pageSize:    pg.pageSize    ?? params.pageSize,
      hasNextPage: pg.hasNextPage ?? false,
    },
  };

  return { statusCode: 200, body: JSON.stringify(response) };
}

module.exports = { handler };
