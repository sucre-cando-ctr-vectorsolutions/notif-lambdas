'use strict';

/**
 * All GraphQL query documents live here.
 *
 * These are versioned alongside the Support API.  When the upstream schema
 * changes, update ONLY this file — no other module references query strings.
 *
 * Field names verified via introspection against the real GraphQL service.
 * Aligned with AI-1552 Solution Design (arch spec).
 */

const SEARCH_EMAIL_MESSAGES = `
query SearchEmailMessages($input: SearchEmailMessagesInput!) {
  searchEmailMessages(input: $input) {
    emailMessages {
      emailMessageId
      recipientAddress
      externalUserId
      externalTenantId
      messageId
      status
      statusDateTime
      subject
      applicationId
    }
    pagination {
      page
      pageSize
      hasNextPage
    }
  }
}
`;

const EMAIL_MESSAGE_TIMELINE = `
query EmailMessageTimeline($input: EmailMessageTimelineInput!) {
  emailMessageTimeline(input: $input) {
    emailMessage {
      emailMessageId
      recipientAddress
      externalUserId
      messageId
      status
      statusDateTime
      subject
      applicationId
      externalTenantId
    }
    events {
      emailDeliveryEventId
      emailMessageId
      eventType
      eventTime
      bounceType
      bounceSubType
      bounceStatusCode
      bounceDiagnosticCode
      complaintType
      delayType
      errorCode
    }
  }
}
`;

module.exports = { SEARCH_EMAIL_MESSAGES, EMAIL_MESSAGE_TIMELINE };
