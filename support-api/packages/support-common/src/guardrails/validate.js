'use strict';

const { ValidationError } = require('../util/errors');

const MAX_TIME_WINDOW_DAYS = parseInt(process.env.MAX_TIME_WINDOW_DAYS || '90',  10);
const MAX_RECIPIENTS       = parseInt(process.env.MAX_RECIPIENTS       || '25',  10);
const MAX_PAGE_SIZE        = parseInt(process.env.MAX_PAGE_SIZE        || '50',  10);
const DEFAULT_PAGE_SIZE    = parseInt(process.env.DEFAULT_PAGE_SIZE    || '20',  10);

function _requireField(value, name) {
  if (value == null || String(value).trim() === '') {
    throw new ValidationError(`${name} is required`);
  }
}

/**
 * Validates and normalises POST /search request body.
 * Returns a cleaned params object ready to pass to GraphQL.
 */
function validateSearchInput(body) {
  _requireField(body.applicationId, 'applicationId');
  _requireField(body.tenantId, 'tenantId');
  _requireField(body.from, 'from (ISO datetime)');
  _requireField(body.to, 'to (ISO datetime)');

  const fromDate = new Date(body.from);
  const toDate   = new Date(body.to);

  if (isNaN(fromDate.getTime())) throw new ValidationError('from must be a valid ISO datetime');
  if (isNaN(toDate.getTime()))   throw new ValidationError('to must be a valid ISO datetime');
  if (fromDate >= toDate)        throw new ValidationError('from must be before to');

  const windowDays = (toDate - fromDate) / (1000 * 60 * 60 * 24);
  if (windowDays > MAX_TIME_WINDOW_DAYS) {
    throw new ValidationError(
      `Time window exceeds maximum of ${MAX_TIME_WINDOW_DAYS} days (requested ${Math.ceil(windowDays)} days)`,
    );
  }

  if (body.recipients != null) {
    if (!Array.isArray(body.recipients)) {
      throw new ValidationError('recipients must be an array of strings');
    }
    if (body.recipients.length > MAX_RECIPIENTS) {
      throw new ValidationError(
        `Too many recipients: max ${MAX_RECIPIENTS}, got ${body.recipients.length}`,
      );
    }
  }

  let pageSize = DEFAULT_PAGE_SIZE;
  if (body.pageSize != null) {
    pageSize = parseInt(body.pageSize, 10);
    if (isNaN(pageSize) || pageSize < 1) throw new ValidationError('pageSize must be a positive integer');
    pageSize = Math.min(pageSize, MAX_PAGE_SIZE);
  }

  let page = 1;
  if (body.page != null) {
    page = parseInt(body.page, 10);
    if (isNaN(page) || page < 1) throw new ValidationError('page must be a positive integer');
  }

  return {
    applicationId: String(body.applicationId),
    tenantId:      String(body.tenantId),
    from:          fromDate.toISOString(),
    to:            toDate.toISOString(),
    recipients:    body.recipients || null,
    page,
    pageSize,
    filters:       body.filters || null,
  };
}

/**
 * Validates GET /timeline/:messageId path + query params.
 */
function validateTimelineInput({ applicationId, tenantId, messageId }) {
  _requireField(applicationId, 'applicationId');
  _requireField(tenantId,      'tenantId');
  _requireField(messageId,     'messageId');
}

module.exports = {
  validateSearchInput,
  validateTimelineInput,
  MAX_TIME_WINDOW_DAYS,
  MAX_RECIPIENTS,
  MAX_PAGE_SIZE,
};
