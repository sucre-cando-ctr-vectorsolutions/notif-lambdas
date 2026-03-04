'use strict';

const { ValidationError } = require('../util/errors');

const MAX_RECIPIENTS    = parseInt(process.env.MAX_RECIPIENTS    || '25',  10);
const MAX_PAGE_SIZE     = parseInt(process.env.MAX_PAGE_SIZE     || '100', 10);
const DEFAULT_PAGE_SIZE = parseInt(process.env.DEFAULT_PAGE_SIZE || '100', 10);

function _requireField(value, name) {
  if (value == null || String(value).trim() === '') {
    throw new ValidationError(`${name} is required`);
  }
}

/**
 * Parses the recipients param. Accepts:
 *   - a comma-separated string: "a@b.com,c@d.com"
 *   - a repeated query param (Express parses as array): ["a@b.com","c@d.com"]
 * Returns a flat string array.
 */
function _parseRecipients(raw) {
  if (raw == null) return null;
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr.flatMap(r => r.split(',').map(s => s.trim()).filter(Boolean));
}

/**
 * Validates and normalises GET /messages/search query parameters.
 * Returns a cleaned params object ready to pass to GraphQL.
 */
function validateSearchInput(params) {
  _requireField(params.externalTenantId, 'externalTenantId');
  _requireField(params.year,  'year');
  _requireField(params.month, 'month');

  const year  = parseInt(params.year,  10);
  const month = parseInt(params.month, 10);

  if (isNaN(year)  || year  < 2000 || year  > 2100) throw new ValidationError('year must be a 4-digit year');
  if (isNaN(month) || month < 1    || month > 12)   throw new ValidationError('month must be between 1 and 12');

  // recipients — required, comma-separated or repeated param (arch spec: max 25)
  const recipients = _parseRecipients(params.recipients);
  if (!recipients || recipients.length === 0) {
    throw new ValidationError('recipients is required (comma-separated email addresses)');
  }
  if (recipients.length > MAX_RECIPIENTS) {
    throw new ValidationError(`Too many recipients: max ${MAX_RECIPIENTS}, got ${recipients.length}`);
  }

  // Optional date range — must lie within the partition month
  if (params.dateFrom != null || params.dateTo != null) {
    const dateFrom = new Date(params.dateFrom);
    const dateTo   = new Date(params.dateTo);
    if (isNaN(dateFrom.getTime())) throw new ValidationError('dateFrom must be a valid ISO datetime');
    if (isNaN(dateTo.getTime()))   throw new ValidationError('dateTo must be a valid ISO datetime');
    if (dateFrom >= dateTo)        throw new ValidationError('dateFrom must be before dateTo');

    const partitionStart = new Date(year, month - 1, 1);
    const partitionEnd   = new Date(year, month,     1);
    if (dateFrom < partitionStart || dateFrom >= partitionEnd) {
      throw new ValidationError('dateFrom must be within the specified year/month partition');
    }
    if (dateTo <= partitionStart || dateTo > partitionEnd) {
      throw new ValidationError('dateTo must be within the specified year/month partition');
    }
  }

  let pageSize = DEFAULT_PAGE_SIZE;
  if (params.pageSize != null) {
    pageSize = parseInt(params.pageSize, 10);
    if (isNaN(pageSize) || pageSize < 1) throw new ValidationError('pageSize must be a positive integer');
    pageSize = Math.min(pageSize, MAX_PAGE_SIZE);
  }

  let page = 1;
  if (params.page != null) {
    page = parseInt(params.page, 10);
    if (isNaN(page) || page < 1) throw new ValidationError('page must be a positive integer');
  }

  return {
    externalTenantId: String(params.externalTenantId),
    year,
    month,
    recipients,
    dateFrom:  params.dateFrom  || null,
    dateTo:    params.dateTo    || null,
    // Optional pass-through filters (arch spec)
    statuses:  params.statuses  || null,
    sender:    params.sender    || null,
    page,
    pageSize,
  };
}

/**
 * Validates GET /messages/:messageId/timeline query params.
 */
function validateTimelineInput({ messageId, year, month }) {
  _requireField(messageId, 'messageId');
  _requireField(year,      'year');
  _requireField(month,     'month');

  const yearNum  = parseInt(year,  10);
  const monthNum = parseInt(month, 10);

  if (isNaN(yearNum)  || yearNum  < 2000 || yearNum  > 2100) throw new ValidationError('year must be a 4-digit year');
  if (isNaN(monthNum) || monthNum < 1    || monthNum > 12)   throw new ValidationError('month must be between 1 and 12');
}

module.exports = {
  validateSearchInput,
  validateTimelineInput,
  MAX_RECIPIENTS,
  MAX_PAGE_SIZE,
};
