// timeline.js (Node.js 20.x Lambda)
// GetNotificationTimeline - Fetches notification timeline from GraphQL
import 'dotenv/config';

const GRAPHQL_ENDPOINT = process.env.GRAPHQL_ENDPOINT;
const GRAPHQL_API_KEY = process.env.GRAPHQL_API_KEY;

// Query based on actual schema - fetches notification with email messages
const GET_NOTIFICATION_QUERY = `
query GetNotification($id: ID) {
  notification(id: $id) {
    notificationId
    senderAddress
    sendingIdentityId
    replyTo
    applicationId
    externalTenantId
  }
}
`;

// Query to get email delivery events for detailed status tracking
const GET_EMAIL_DELIVERY_EVENTS_QUERY = `
query GetEmailDeliveryEvents($emailMessageId: ID!) {
  emailDeliveryEvents(emailMessageId: $emailMessageId) {
    emailDeliveryEventId
    emailMessageId
    eventTime
    eventType
    bounceType
    bounceSubType
    bounceStatusCode
    bounceDiagnosticCode
    complaintType
    delayType
    errorCode
    applicationId
    externalTenantId
  }
}
`;

/**
 * Maps EmailStatus enum values to normalized status categories
 */
const STATUS_MAP = {
  SUBMITTED: "PENDING",
  INTRANSIT: "PENDING",
  DELIVERY: "DELIVERED",
  BOUNCE: "FAILED",
  COMPLAINT: "FAILED",
  REJECT: "FAILED",
  SUPPRESSED: "FAILED",
  ERROR: "FAILED",
  DELIVERYDELAY: "DELAYED"
};

/**
 * Maps bounce types and error codes to failure taxonomy categories
 */
const ERROR_CODE_MAP = {
  // NotificationErrorCodes from schema
  UNKNOWN: "UNKNOWN",
  DATABASE_ERROR: "PROVIDER_OUTAGE",
  NOT_FOUND: "USER_INPUT",
  DUPLICATE_FOUND: "PAYLOAD_INVALID",
  EMPTY_RECORD: "PAYLOAD_INVALID",
  ALREADY_EXISTS: "PAYLOAD_INVALID",
  LIMIT_EXCEEDED: "RATE_LIMIT",
  BAD_REQUEST: "PAYLOAD_INVALID",
  CONCURRENT_MODIFICATION: "PROVIDER_OUTAGE",
  TOO_MANY_REQUESTS: "RATE_LIMIT",
  INVALID_INPUT: "USER_INPUT",
  CONFIGURATION_ERROR: "AUTH",
  // Common bounce types
  Permanent: "USER_INPUT",
  Transient: "PROVIDER_OUTAGE",
  Undetermined: "UNKNOWN"
};

/**
 * Executes a GraphQL query
 */
async function executeQuery(query, variables) {
  const resp = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-vtp-principal": GRAPHQL_API_KEY
    },
    body: JSON.stringify({ query, variables })
  });

  if (!resp.ok) {
    throw new Error(`GraphQL request failed: ${resp.status} ${resp.statusText}`);
  }

  const json = await resp.json();

  if (json.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  return json.data;
}

/**
 * Normalizes an email delivery event into a timeline attempt
 */
function normalizeEvent(event, index) {
  const normalizedStatus = STATUS_MAP[event.eventType] || "UNKNOWN";
  const errorCategory = event.errorCode
    ? (ERROR_CODE_MAP[event.errorCode] || "UNKNOWN")
    : (event.bounceType ? (ERROR_CODE_MAP[event.bounceType] || "UNKNOWN") : null);

  return {
    attempt: index + 1,
    event_id: event.emailDeliveryEventId,
    email_message_id: event.emailMessageId,
    status: normalizedStatus,
    original_status: event.eventType,
    error_code: errorCategory,
    original_error_code: event.errorCode || null,
    bounce_type: event.bounceType || null,
    bounce_sub_type: event.bounceSubType || null,
    bounce_status_code: event.bounceStatusCode || null,
    bounce_diagnostic: event.bounceDiagnosticCode || null,
    complaint_type: event.complaintType || null,
    delay_type: event.delayType || null,
    timestamp: event.eventTime
  };
}

/**
 * Determines the final status from a list of events
 */
function determineFinalStatus(events) {
  if (!events || events.length === 0) return "UNKNOWN";

  // Sort by timestamp descending to get latest event
  const sorted = [...events].sort((a, b) =>
    new Date(b.timestamp) - new Date(a.timestamp)
  );

  return sorted[0].status;
}

/**
 * Lambda handler for GetNotificationTimeline
 *
 * Input: { notification_id: string } or { email_message_id: string }
 * Output: Normalized timeline with all delivery events
 */
export const handler = async (event) => {
  const notificationId = event.notification_id;
  const emailMessageId = event.email_message_id;

  if (!notificationId && !emailMessageId) {
    return {
      error: true,
      error_code: "MISSING_INPUT",
      message: "Either notification_id or email_message_id is required"
    };
  }

  try {
    // If we have a notification ID, fetch the notification first
    if (notificationId) {
      const notificationData = await executeQuery(GET_NOTIFICATION_QUERY, {
        id: notificationId
      });

      const notification = notificationData?.notification;

      if (!notification) {
        return {
          notification_id: notificationId,
          found: false,
          message: "Notification not found"
        };
      }

      // The Notification type does not expose emailMessages — delivery events
      // require an emailMessageId. Return a structured limitation signal so
      // callers (pipeline, test runner, Amazon Q) know to ask for email_message_id
      // rather than silently forwarding an empty attempts list to the classifier.
      return {
        notification_id: notification.notificationId,
        found: true,
        events_available: false,
        sender_address: notification.senderAddress,
        application_id: notification.applicationId,
        external_tenant_id: notification.externalTenantId,
        final_status: "UNKNOWN",
        attempts: [],
        message: "Notification found but delivery events require an email_message_id. Re-run with --email-id <emailMessageId>."
      };
    }

    // If we have an email message ID, fetch delivery events directly
    if (emailMessageId) {
      const eventsData = await executeQuery(GET_EMAIL_DELIVERY_EVENTS_QUERY, {
        emailMessageId
      });

      const events = eventsData?.emailDeliveryEvents || [];

      if (events.length === 0) {
        return {
          email_message_id: emailMessageId,
          found: false,
          message: "No delivery events found for this email message"
        };
      }

      // Sort events chronologically
      const sortedEvents = [...events].sort((a, b) =>
        new Date(a.eventTime) - new Date(b.eventTime)
      );

      // Normalize events into timeline attempts
      const attempts = sortedEvents.map((e, idx) => normalizeEvent(e, idx));
      const finalStatus = determineFinalStatus(attempts);

      return {
        email_message_id: emailMessageId,
        found: true,
        application_id: events[0]?.applicationId,
        external_tenant_id: events[0]?.externalTenantId,
        final_status: finalStatus,
        attempts
      };
    }
  } catch (error) {
    return {
      error: true,
      error_code: "EXECUTION_ERROR",
      message: error.message,
      notification_id: notificationId,
      email_message_id: emailMessageId
    };
  }
};
