'use strict';

const { makeLogger }      = require('support-common/src/util/logger');
const { getRequestId }    = require('support-common/src/util/requestId');
const { toErrorResponse } = require('support-common/src/util/errors');
const { verifyToken, assertTenantAccess } = require('support-common/src/auth/oktaJwt');
const { validateSearchInput }             = require('support-common/src/guardrails/validate');
const { executeQuery }                    = require('support-common/src/graphql/client');
const { SEARCH_NOTIFICATIONS }            = require('support-common/src/graphql/queries');

/**
 * Lambda handler for POST /search
 *
 * Accepts API Gateway proxy event.  Also called directly by Express via the
 * lambdaAdapter, which builds an equivalent event object.
 */
async function handler(event, context) {
  const requestId = getRequestId(context, event.headers || {});
  const logger    = makeLogger(requestId);
  const start     = Date.now();

  logger.info('search_start', { path: event.path });

  // ── Parse body ─────────────────────────────────────────────────────────────
  let body;
  try {
    body = typeof event.body === 'string'
      ? JSON.parse(event.body)
      : (event.body || {});
  } catch {
    const { statusCode, body: err } = toErrorResponse(requestId, {
      code: 'VALIDATION_ERROR', message: 'Request body must be valid JSON', statusCode: 400,
    });
    return { statusCode, body: JSON.stringify(err) };
  }

  // ── Auth ────────────────────────────────────────────────────────────────────
  let tokenPayload;
  try {
    tokenPayload = await verifyToken((event.headers || {})['authorization']);
  } catch (err) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  // ── Validate guardrails ─────────────────────────────────────────────────────
  let params;
  try {
    params = validateSearchInput(body);
  } catch (err) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  // ── Tenant scoping ──────────────────────────────────────────────────────────
  try {
    assertTenantAccess(tokenPayload, params.tenantId);
  } catch (err) {
    const { statusCode, body: errBody } = toErrorResponse(requestId, err);
    return { statusCode, body: JSON.stringify(errBody) };
  }

  // ── GraphQL call ────────────────────────────────────────────────────────────
  let gqlData, gqlMs;
  try {
    const result = await executeQuery(
      SEARCH_NOTIFICATIONS,
      {
        applicationId: params.applicationId,
        tenantId:      params.tenantId,
        from:          params.from,
        to:            params.to,
        recipients:    params.recipients,
        page:          params.page,
        pageSize:      params.pageSize,
        filters:       params.filters,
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
  const searchResult = (gqlData && gqlData.searchNotifications) || { items: [], pageInfo: {} };
  const pi           = searchResult.pageInfo || {};

  logger.info('search_complete', { totalMs, gqlMs, itemCount: (searchResult.items || []).length });

  const response = {
    requestId,
    items: (searchResult.items || []).map(item => ({
      messageId:         item.messageId         || null,
      recipient:         item.recipient         || null,
      createdAt:         item.createdAt         || null,
      lastEventAt:       item.lastEventAt       || null,
      lastStatus:        item.lastStatus        || null,
      providerMessageId: item.providerMessageId || null,
    })),
    pageInfo: {
      page:       pi.page       ?? params.page,
      pageSize:   pi.pageSize   ?? params.pageSize,
      hasNext:    pi.hasNext    ?? false,
      totalCount: pi.totalCount ?? null,
    },
  };

  return { statusCode: 200, body: JSON.stringify(response) };
}

module.exports = { handler };
