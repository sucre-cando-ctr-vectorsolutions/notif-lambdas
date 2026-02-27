// query-parser.js (Node.js 18.x Lambda)
// ParseUserQuery - Extracts notification/email IDs from natural language queries
// This Lambda is designed to be called by Amazon Q to interpret user questions

import 'dotenv/config';

/**
 * Common patterns for notification and email message IDs
 * Adjust these regex patterns based on your actual ID formats
 */
const ID_PATTERNS = {
  // UUID format (common for many systems)
  uuid: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,

  // Prefixed IDs with required ID part (e.g., n-123, notif-abc123)
  // Must have a separator and actual ID content after the prefix
  notification_prefixed: /\b(?:n|notif|notification)[-_]([a-zA-Z0-9][-a-zA-Z0-9]*)\b/gi,
  email_prefixed: /\b(?:e|email|msg|message)[-_]([a-zA-Z0-9][-a-zA-Z0-9]*)\b/gi,

  // ID following "notification" or "email" keyword (e.g., "notification abc-123-def")
  notification_following: /\bnotification\s+([a-zA-Z0-9][-a-zA-Z0-9]{2,})\b/gi,
  email_following: /\bemail\s+(?:message\s+)?([a-zA-Z0-9][-a-zA-Z0-9]{2,})\b/gi,

  // Generic alphanumeric IDs with hyphens (at least 5 chars total)
  generic_id: /\b[a-zA-Z0-9]+[-][a-zA-Z0-9]+(?:[-][a-zA-Z0-9]+)*\b/g,

  // Pure alphanumeric (at least 8 chars, mix of letters and numbers)
  alphanumeric_id: /\b(?=[a-zA-Z]*\d)(?=\d*[a-zA-Z])[a-zA-Z0-9]{8,}\b/g
};

/**
 * Keywords that indicate the user is asking about notification failures
 */
const FAILURE_KEYWORDS = [
  'fail', 'failed', 'failure', 'error', 'bounce', 'bounced',
  'not delivered', 'undelivered', 'rejected', 'issue', 'problem',
  'why', 'reason', 'cause', 'what happened', 'didn\'t work',
  'not working', 'broken', 'stuck', 'pending'
];

/**
 * Keywords that indicate timeline/history request
 */
const TIMELINE_KEYWORDS = [
  'timeline', 'history', 'status', 'track', 'tracking',
  'events', 'delivery', 'attempts', 'when', 'what happened'
];

/**
 * Extracts potential IDs from text
 */
function extractIds(text) {
  const ids = {
    uuids: [],
    notification_ids: [],
    email_ids: [],
    generic_ids: []
  };

  // Extract UUIDs first (highest confidence)
  const uuidMatches = text.match(ID_PATTERNS.uuid);
  if (uuidMatches) {
    ids.uuids = [...new Set(uuidMatches.map(m => m.toLowerCase()))];
  }

  // Extract IDs following "notification" keyword (e.g., "notification abc-123")
  let match;
  const notifFollowingRegex = new RegExp(ID_PATTERNS.notification_following.source, 'gi');
  while ((match = notifFollowingRegex.exec(text)) !== null) {
    if (match[1]) ids.notification_ids.push(match[1]);
  }

  // Extract prefixed notification IDs (e.g., "n-123", "notif-abc")
  const notifPrefixedRegex = new RegExp(ID_PATTERNS.notification_prefixed.source, 'gi');
  while ((match = notifPrefixedRegex.exec(text)) !== null) {
    ids.notification_ids.push(match[0]);
  }

  // Extract IDs following "email" keyword
  const emailFollowingRegex = new RegExp(ID_PATTERNS.email_following.source, 'gi');
  while ((match = emailFollowingRegex.exec(text)) !== null) {
    if (match[1]) ids.email_ids.push(match[1]);
  }

  // Extract prefixed email IDs
  const emailPrefixedRegex = new RegExp(ID_PATTERNS.email_prefixed.source, 'gi');
  while ((match = emailPrefixedRegex.exec(text)) !== null) {
    ids.email_ids.push(match[0]);
  }

  // Deduplicate
  ids.notification_ids = [...new Set(ids.notification_ids)];
  ids.email_ids = [...new Set(ids.email_ids)];

  // Extract generic IDs only if no specific IDs found
  if (ids.uuids.length === 0 && ids.notification_ids.length === 0 && ids.email_ids.length === 0) {
    const genericMatches = text.match(ID_PATTERNS.generic_id);
    if (genericMatches) {
      // Filter out common words that might match
      const filtered = genericMatches.filter(m =>
        !['fail', 'failed', 'what-happened'].includes(m.toLowerCase())
      );
      ids.generic_ids = [...new Set(filtered)];
    }

    // Try alphanumeric pattern as fallback
    if (ids.generic_ids.length === 0) {
      const alphaMatches = text.match(ID_PATTERNS.alphanumeric_id);
      if (alphaMatches) {
        ids.generic_ids = [...new Set(alphaMatches)];
      }
    }
  }

  return ids;
}

/**
 * Determines the user's intent from the query
 */
function determineIntent(text) {
  const lowerText = text.toLowerCase();

  const hasFailureKeyword = FAILURE_KEYWORDS.some(kw => lowerText.includes(kw));
  const hasTimelineKeyword = TIMELINE_KEYWORDS.some(kw => lowerText.includes(kw));

  if (hasFailureKeyword) {
    return {
      primary: "INVESTIGATE_FAILURE",
      description: "User wants to understand why a notification failed",
      recommended_actions: ["GetNotificationTimeline", "ClassifyNotificationFailure"]
    };
  }

  if (hasTimelineKeyword) {
    return {
      primary: "GET_TIMELINE",
      description: "User wants to see the delivery history/status",
      recommended_actions: ["GetNotificationTimeline"]
    };
  }

  return {
    primary: "GENERAL_INQUIRY",
    description: "General question about a notification",
    recommended_actions: ["GetNotificationTimeline"]
  };
}

/**
 * Lambda handler for ParseUserQuery
 *
 * Input: { query: string } - Natural language query from user
 * Output: Parsed intent and extracted IDs for downstream Lambda calls
 */
export const handler = async (event) => {
  const query = event.query || event.message || event.text || "";

  if (!query || query.trim().length === 0) {
    return {
      success: false,
      error: "NO_QUERY",
      message: "No query text provided. Please include a question about a notification.",
      example_queries: [
        "Why did notification abc123 fail?",
        "What's the status of email message xyz789?",
        "Show me the delivery timeline for n-456"
      ]
    };
  }

  // Extract IDs from the query
  const extractedIds = extractIds(query);

  // Determine user intent
  const intent = determineIntent(query);

  // Determine the best ID to use
  let primaryId = null;
  let idType = null;

  if (extractedIds.notification_ids.length > 0) {
    primaryId = extractedIds.notification_ids[0];
    idType = "notification_id";
  } else if (extractedIds.email_ids.length > 0) {
    primaryId = extractedIds.email_ids[0];
    idType = "email_message_id";
  } else if (extractedIds.uuids.length > 0) {
    primaryId = extractedIds.uuids[0];
    idType = "email_message_id"; // UUIDs map to emailMessageId — needed for delivery event queries
  } else if (extractedIds.generic_ids.length > 0) {
    primaryId = extractedIds.generic_ids[0];
    idType = "generic";
  }

  // Build response
  const response = {
    success: true,
    original_query: query,
    intent,
    extracted_ids: extractedIds,
    primary_id: primaryId,
    primary_id_type: idType,
    has_actionable_id: primaryId !== null
  };

  // Add suggested next action payload
  if (primaryId) {
    response.suggested_action = {
      action: intent.recommended_actions[0],
      payload: idType === "email_message_id"
        ? { email_message_id: primaryId }
        : { notification_id: primaryId }
    };

    // If investigating failure, suggest full pipeline
    if (intent.primary === "INVESTIGATE_FAILURE") {
      response.full_pipeline = [
        {
          step: 1,
          action: "GetNotificationTimeline",
          description: "Fetch the delivery timeline"
        },
        {
          step: 2,
          action: "ClassifyNotificationFailure",
          description: "Analyze and classify the failure cause"
        }
      ];
    }
  } else {
    response.message = "No notification or email ID found in your query. Please include an ID.";
    response.example_queries = [
      "Why did notification abc123 fail?",
      "What happened to email e-xyz789?",
      "Check status of 550e8400-e29b-41d4-a716-446655440000"
    ];
  }

  return response;
};
