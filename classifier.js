// classifier.js (Node.js 20.x Lambda)
// ClassifyNotificationFailure - Analyzes timeline to determine root cause
import fs from "node:fs";

const TAXONOMY = JSON.parse(
  fs.readFileSync(new URL("./failure-taxonomy.json", import.meta.url))
);

/**
 * Maps error codes to taxonomy categories
 * Based on NotificationErrorCodes enum and common failure patterns
 */
const ERROR_TO_CATEGORY = {
  // User input errors (not recoverable)
  USER_INPUT: "USER_INPUT",
  INVALID_INPUT: "USER_INPUT",
  NOT_FOUND: "USER_INPUT",
  BAD_EMAIL: "USER_INPUT",
  INVALID_PHONE: "USER_INPUT",
  SUPPRESSED: "USER_INPUT",

  // Rate limiting (recoverable)
  RATE_LIMIT: "RATE_LIMIT",
  TOO_MANY_REQUESTS: "RATE_LIMIT",
  LIMIT_EXCEEDED: "RATE_LIMIT",

  // Provider/infrastructure issues (recoverable)
  PROVIDER_OUTAGE: "PROVIDER_OUTAGE",
  DATABASE_ERROR: "PROVIDER_OUTAGE",
  CONCURRENT_MODIFICATION: "PROVIDER_OUTAGE",
  TIMEOUT: "PROVIDER_OUTAGE",

  // Authentication issues (not recoverable without config change)
  AUTH: "AUTH",
  CONFIGURATION_ERROR: "AUTH",

  // Payload issues (not recoverable without fix)
  PAYLOAD_INVALID: "PAYLOAD_INVALID",
  BAD_REQUEST: "PAYLOAD_INVALID",
  DUPLICATE_FOUND: "PAYLOAD_INVALID",
  EMPTY_RECORD: "PAYLOAD_INVALID",
  ALREADY_EXISTS: "PAYLOAD_INVALID",

  // Unknown
  UNKNOWN: "UNKNOWN"
};

/**
 * Maps bounce types to taxonomy categories
 */
const BOUNCE_TO_CATEGORY = {
  Permanent: "USER_INPUT",      // Hard bounce - bad address
  Transient: "PROVIDER_OUTAGE", // Soft bounce - temporary issue
  Undetermined: "UNKNOWN"
};

/**
 * Maps email status to failure category
 */
const STATUS_TO_CATEGORY = {
  BOUNCE: "USER_INPUT",      // Default for bounces, refined by bounce type
  COMPLAINT: "USER_INPUT",   // User marked as spam
  REJECT: "PAYLOAD_INVALID", // SES rejected the message
  SUPPRESSED: "USER_INPUT",  // On suppression list
  ERROR: "UNKNOWN"           // Generic error
};

/**
 * Determines the category for a single attempt/event
 */
function categorizeAttempt(attempt) {
  // First check explicit error code
  if (attempt.error_code && ERROR_TO_CATEGORY[attempt.error_code]) {
    return ERROR_TO_CATEGORY[attempt.error_code];
  }

  // Check original error code
  if (attempt.original_error_code && ERROR_TO_CATEGORY[attempt.original_error_code]) {
    return ERROR_TO_CATEGORY[attempt.original_error_code];
  }

  // Check bounce type for bounced messages
  if (attempt.bounce_type && BOUNCE_TO_CATEGORY[attempt.bounce_type]) {
    return BOUNCE_TO_CATEGORY[attempt.bounce_type];
  }

  // Check original status
  if (attempt.original_status && STATUS_TO_CATEGORY[attempt.original_status]) {
    return STATUS_TO_CATEGORY[attempt.original_status];
  }

  return "UNKNOWN";
}

/**
 * Determines if a category is recoverable based on taxonomy
 */
function isRecoverable(category) {
  return TAXONOMY.causes[category]?.recoverable === true;
}

/**
 * Lambda handler for ClassifyNotificationFailure
 *
 * Input: Timeline output from GetNotificationTimeline
 * Output: Classification with terminal cause, contributing causes, and confidence
 */
export const handler = async (event) => {
  const attempts = event.attempts || [];
  const notificationId = event.notification_id || event.email_message_id;
  const finalStatus = event.final_status;

  // If no attempts or not a failure, return early
  if (attempts.length === 0) {
    return {
      notification_id: notificationId,
      final_status: finalStatus,
      terminal_cause: null,
      contributing_causes: [],
      confidence: "LOW",
      message: "No delivery attempts found to analyze"
    };
  }

  // Filter to only failed attempts
  const failures = attempts.filter(a =>
    a.status === "FAILED" ||
    ["BOUNCE", "COMPLAINT", "REJECT", "SUPPRESSED", "ERROR"].includes(a.original_status)
  );

  if (failures.length === 0 && finalStatus !== "FAILED") {
    return {
      notification_id: notificationId,
      final_status: finalStatus,
      terminal_cause: null,
      contributing_causes: [],
      confidence: "HIGH",
      message: "No failures detected in delivery timeline"
    };
  }

  // Categorize each failure
  const categorizedFailures = failures.map(f => ({
    ...f,
    category: categorizeAttempt(f),
    recoverable: isRecoverable(categorizeAttempt(f))
  }));

  // Collect all unique categories
  const allCategories = [...new Set(categorizedFailures.map(f => f.category))];

  // Find terminal cause: last non-recoverable error, or RETRY_EXHAUSTED if all were recoverable
  let terminalCause = "RETRY_EXHAUSTED";

  // Walk backwards through failures to find terminal cause
  for (let i = categorizedFailures.length - 1; i >= 0; i--) {
    const failure = categorizedFailures[i];
    if (!failure.recoverable && failure.category !== "UNKNOWN") {
      terminalCause = failure.category;
      break;
    }
  }

  // Contributing causes are all categories except the terminal cause
  const contributingCauses = allCategories.filter(c => c !== terminalCause);

  // Determine confidence
  let confidence = "HIGH";
  if (terminalCause === "UNKNOWN" || terminalCause === "RETRY_EXHAUSTED") {
    confidence = "MEDIUM";
  }
  if (allCategories.includes("UNKNOWN") && allCategories.length === 1) {
    confidence = "LOW";
  }

  // Build remediation hints based on terminal cause
  const remediation = getRemediation(terminalCause);

  return {
    notification_id: notificationId,
    final_status: finalStatus,
    terminal_cause: terminalCause,
    terminal_cause_recoverable: isRecoverable(terminalCause),
    contributing_causes: contributingCauses,
    confidence,
    remediation,
    failure_count: failures.length,
    categorized_failures: categorizedFailures,
    taxonomy_version: TAXONOMY.version
  };
};

/**
 * Returns remediation hints for a given cause category
 */
function getRemediation(cause) {
  const remediations = {
    USER_INPUT: {
      action: "Verify recipient address",
      details: "The recipient email or phone number appears to be invalid or has been marked as undeliverable. Check for typos or ask the user to verify their contact information."
    },
    RATE_LIMIT: {
      action: "Retry later",
      details: "The message was rate-limited by the provider. It may succeed if retried after a delay. Consider implementing exponential backoff."
    },
    PROVIDER_OUTAGE: {
      action: "Monitor and retry",
      details: "A temporary provider issue prevented delivery. The system should automatically retry. If failures persist, check provider status pages."
    },
    AUTH: {
      action: "Check configuration",
      details: "There may be an issue with sending identity configuration or credentials. Verify the sending identity is properly verified and has correct permissions."
    },
    PAYLOAD_INVALID: {
      action: "Review message content",
      details: "The message content or format was rejected. Check for invalid characters, formatting issues, or content policy violations."
    },
    RETRY_EXHAUSTED: {
      action: "Manual review required",
      details: "All retry attempts were exhausted without a clear terminal error. Review the full timeline for patterns or intermittent issues."
    },
    UNKNOWN: {
      action: "Investigate",
      details: "The failure reason could not be automatically determined. Manual investigation of the delivery events is required."
    }
  };

  return remediations[cause] || remediations.UNKNOWN;
}

