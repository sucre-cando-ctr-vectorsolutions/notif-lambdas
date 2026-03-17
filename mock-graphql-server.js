// mock-graphql-server.js
// Standalone mock GraphQL server for local development.
// Loads email delivery events from a CSV file and serves the same
// queries that timeline.js makes against the real Notifications service.
//
// Usage:
//   CSV_PATH=./email_delivery_events.csv MOCK_PORT=4000 node mock-graphql-server.js
//   npm run mock

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { buildSchema, graphql } from 'graphql';

const CSV_PATH = process.env.CSV_PATH ?? './email_delivery_events.csv';
const PORT = parseInt(process.env.MOCK_PORT ?? '4000', 10);

// event_type integer → EmailStatus (1-indexed, position 0 unused)
const EMAIL_STATUS = [
  '',            // 0 (unused)
  'SUBMITTED',   // 1
  'INTRANSIT',   // 2
  'BOUNCE',      // 3
  'COMPLAINT',   // 4
  'DELIVERY',    // 5
  'DELIVERYDELAY', // 6
  'REJECT',      // 7
  'SUPPRESSED',  // 8
  'ERROR',       // 9
];

// ---------------------------------------------------------------------------
// CSV parsing
// ---------------------------------------------------------------------------

function parseCSVLine(line) {
  const values = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      values.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  values.push(current);
  return values;
}

function parseCSV(content) {
  const lines = content.split('\n');
  const headers = parseCSVLine(lines[0]).map(h => h.trim());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const values = parseCSVLine(line);
    const row = {};
    headers.forEach((h, idx) => { row[h] = values[idx] ?? ''; });
    rows.push(row);
  }
  return rows;
}

function orNull(val) {
  return (val === '' || val == null) ? null : val;
}

// ---------------------------------------------------------------------------
// Load CSV and build in-memory index
// ---------------------------------------------------------------------------

let csvContent;
try {
  csvContent = readFileSync(CSV_PATH, 'utf8');
} catch (err) {
  console.error(`[mock] ERROR: Could not read CSV file at "${CSV_PATH}": ${err.message}`);
  console.error('[mock] Set CSV_PATH env var to the correct path and retry.');
  process.exit(1);
}

const rows = parseCSV(csvContent);

// Map<emailMessageId, EmailDeliveryEvent[]>
const index = new Map();

for (const row of rows) {
  const eventType = EMAIL_STATUS[parseInt(row.event_type, 10)] ?? null;
  const event = {
    emailDeliveryEventId: row.email_delivery_event_id,
    emailMessageId:       orNull(row.email_message_id),
    eventTime:            orNull(row.event_time),
    eventType,
    bounceType:           orNull(row.bounce_type),
    bounceSubType:        orNull(row.bounce_sub_type),
    bounceStatusCode:     orNull(row.bounce_status_code),
    bounceDiagnosticCode: orNull(row.bounce_diagnostic_code),
    complaintType:        orNull(row.complaint_type),
    delayType:            orNull(row.delay_type),
    errorCode:            orNull(row.error_code),
    applicationId:        orNull(row.application_id),
    externalTenantId:     orNull(row.external_tenant_id),
  };

  const key = event.emailMessageId;
  if (key) {
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(event);
  }
}

// ---------------------------------------------------------------------------
// GraphQL schema (standalone — no federation directives)
// Matches the arch-spec field names used by support-api queries.js.
// applicationId is nullable (ID instead of ID!) to handle empty CSV values.
// ---------------------------------------------------------------------------

const schema = buildSchema(`
  scalar DateTime

  enum EmailStatus {
    SUBMITTED
    INTRANSIT
    BOUNCE
    COMPLAINT
    DELIVERY
    DELIVERYDELAY
    REJECT
    SUPPRESSED
    ERROR
  }

  type EmailDeliveryEvent {
    emailDeliveryEventId: ID!
    emailMessageId: ID
    eventTime: DateTime
    statusDateTime: DateTime
    eventType: EmailStatus
    bounceType: String
    bounceSubType: String
    bounceStatusCode: String
    bounceDiagnosticCode: String
    complaintType: String
    delayType: String
    errorCode: String
    applicationId: ID
    externalTenantId: String
  }

  type EmailMessage {
    emailMessageId: ID!
    recipientAddress: String
    fromAddress: String
    subject: String
    statusDateTime: DateTime
    externalTenantId: String
    externalUserId: String
  }

  type EmailMessageResult {
    emailMessageId: ID!
    recipientAddress: String
    externalUserId: String
    externalTenantId: String
    statusDateTime: DateTime
    lastEventType: EmailStatus
  }

  type Pagination {
    page: Int!
    pageSize: Int!
    hasNext: Boolean!
    totalCount: Int
  }

  type SearchEmailMessagesResult {
    emailMessages: [EmailMessageResult!]!
    pagination: Pagination!
  }

  type EmailMessageTimelineResult {
    emailMessage: EmailMessage
    events: [EmailDeliveryEvent!]!
  }

  input SearchEmailMessagesInput {
    applicationId: ID
    externalTenantId: String!
    year: Int!
    month: Int!
    dateFrom: DateTime
    dateTo: DateTime
    recipients: [String]
    page: Int
    pageSize: Int
  }

  input EmailMessageTimelineInput {
    emailMessageId: ID!
    year: Int!
    month: Int!
  }

  type Query {
    searchEmailMessages(input: SearchEmailMessagesInput!): SearchEmailMessagesResult!
    emailMessageTimeline(input: EmailMessageTimelineInput!): EmailMessageTimelineResult!
  }
`);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function sortedEvents(events) {
  return [...events].sort((a, b) => {
    if (!a.eventTime) return 1;
    if (!b.eventTime) return -1;
    return new Date(a.eventTime) - new Date(b.eventTime);
  });
}

// ---------------------------------------------------------------------------
// Resolvers
// ---------------------------------------------------------------------------

const rootValue = {
  searchEmailMessages({ input }) {
    const {
      externalTenantId,
      year, month,
      dateFrom, dateTo,
      page = 1, pageSize = 20,
    } = input;

    const partitionStart = new Date(year, month - 1, 1);
    const partitionEnd   = new Date(year, month,     1);
    const from = dateFrom ? new Date(dateFrom) : partitionStart;
    const to   = dateTo   ? new Date(dateTo)   : partitionEnd;

    const matched = [];

    for (const [messageId, events] of index.entries()) {
      const tenantMatch = events.some(e => e.externalTenantId === externalTenantId);
      if (!tenantMatch) continue;

      const timeMatch = events.some(e => {
        if (!e.eventTime) return false;
        const t = new Date(e.eventTime);
        return t >= from && t < to;
      });
      if (!timeMatch) continue;

      const sorted    = sortedEvents(events);
      const lastEvent = sorted[sorted.length - 1];

      matched.push({
        emailMessageId:   messageId,
        recipientAddress: null,
        externalUserId:   null,
        externalTenantId,
        statusDateTime:   lastEvent?.eventTime || null,
        lastEventType:    lastEvent?.eventType || null,
      });
    }

    const total  = matched.length;
    const offset = (page - 1) * pageSize;
    const paged  = matched.slice(offset, offset + pageSize);

    console.log(`[mock] searchEmailMessages(tenant=${externalTenantId}, ${year}-${month}) → ${total} message(s), page ${page}`);

    return {
      emailMessages: paged,
      pagination: { page, pageSize, hasNextPage: offset + pageSize < total, totalCount: total },
    };
  },

  emailMessageTimeline({ input }) {
    const { emailMessageId, year, month } = input;
    const events = index.get(emailMessageId) ?? [];

    console.log(`[mock] emailMessageTimeline(id=${emailMessageId}, ${year}-${month}) → ${events.length} event(s)`);

    if (events.length === 0) {
      return { emailMessage: null, emailDeliveryEvents: [] };
    }

    const sorted           = sortedEvents(events);
    const externalTenantId = sorted[0]?.externalTenantId || null;
    const statusDateTime   = sorted[sorted.length - 1]?.eventTime || null;

    return {
      emailMessage: {
        emailMessageId,
        recipientAddress: null,
        fromAddress:      null,
        subject:          null,
        statusDateTime,
        externalTenantId,
        externalUserId:   null,
      },
      events: sorted,
    };
  },
};

// ---------------------------------------------------------------------------
// HTTP server
// ---------------------------------------------------------------------------

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, x-vtp-principal',
};

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.writeHead(405, { 'Content-Type': 'application/json', ...CORS_HEADERS });
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const principal = req.headers['x-vtp-principal'];
  if (principal) console.log(`[mock] x-vtp-principal: ${principal}`);

  let body = '';
  for await (const chunk of req) body += chunk;

  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json', ...CORS_HEADERS });
    res.end(JSON.stringify({ error: 'Invalid JSON body' }));
    return;
  }

  const result = await graphql({
    schema,
    source: parsed.query,
    rootValue,
    variableValues: parsed.variables,
  });

  res.writeHead(200, { 'Content-Type': 'application/json', ...CORS_HEADERS });
  res.end(JSON.stringify(result));
});

server.listen(PORT, () => {
  console.log(`[mock] Loaded ${rows.length} events (${index.size} unique email message IDs). Listening on :${PORT}`);
  console.log(`[mock] GraphQL endpoint: http://localhost:${PORT}/graphql`);
});
