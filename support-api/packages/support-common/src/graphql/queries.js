'use strict';

/**
 * All GraphQL query documents live here.
 *
 * These are versioned alongside the Support API.  When the upstream schema
 * changes, update ONLY this file — no other module references query strings.
 *
 * NOTE: The field names below (searchNotifications, notificationTimeline) are
 * assumed from the design spec.  Replace with actual field names once the real
 * schema is confirmed.  The GraphQL client will surface schema errors clearly.
 */

const SEARCH_NOTIFICATIONS = `
query SearchNotifications(
  $applicationId: ID!
  $tenantId: String!
  $from: DateTime!
  $to: DateTime!
  $recipients: [String]
  $page: Int
  $pageSize: Int
  $filters: NotificationFilterInput
) {
  searchNotifications(
    applicationId: $applicationId
    tenantId: $tenantId
    from: $from
    to: $to
    recipients: $recipients
    page: $page
    pageSize: $pageSize
    filters: $filters
  ) {
    items {
      messageId
      recipient
      createdAt
      lastEventAt
      lastStatus
      providerMessageId
    }
    pageInfo {
      page
      pageSize
      hasNext
      totalCount
    }
  }
}
`;

const NOTIFICATION_TIMELINE = `
query NotificationTimeline(
  $applicationId: ID!
  $tenantId: String!
  $messageId: ID!
) {
  notificationTimeline(
    applicationId: $applicationId
    tenantId: $tenantId
    messageId: $messageId
  ) {
    message {
      messageId
      recipient
      senderAddress
      subject
      createdAt
      applicationId
      tenantId
      providerMessageId
    }
    events {
      eventId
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

module.exports = { SEARCH_NOTIFICATIONS, NOTIFICATION_TIMELINE };
