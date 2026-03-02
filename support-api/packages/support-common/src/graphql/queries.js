'use strict';

/**
 * All GraphQL query documents live here.
 *
 * These are versioned alongside the Support API.  When the upstream schema
 * changes, update ONLY this file — no other module references query strings.
 */

const SEARCH_EMAIL_MESSAGES = `
query SearchEmailMessages($input: SearchEmailMessagesInput!) {
  searchEmailMessages(input: $input) {
    messages {
      emailMessageId
      recipientAddress
      externalUserId
      externalTenantId
      statusDateTime
      lastEventType
    }
    pagination {
      page
      pageSize
      hasNext
      totalCount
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
      senderAddress
      subject
      statusDateTime
      externalTenantId
      externalUserId
    }
    emailDeliveryEvents {
      emailDeliveryEventId
      eventType
      statusDateTime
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
