# Support API MVP

HTTP API for email/notification troubleshooting by support engineers.

## Architecture

```
Support Engineer / Tool
        │
        ▼
  API Gateway (v1)
  ┌──────────────────────────────────────────────┐
  │  Lambda Authorizer (Okta JWT → IAM policy)   │
  │  GET /messages/search                        │
  │  GET /messages/:messageId/timeline           │
  └───────────────┬──────────────────────────────┘
                  │ Lambda proxy
          ┌───────┴───────┐
          │               │
    search.js        timeline.js
          │               │
          └───────┬───────┘
                  │ require('support-common/...')
                  │
         Lambda Layer: support-common
         ┌────────────────────────────┐
         │  graphql/client.js         │  → POST to Notifications GraphQL
         │  classifier/index.js       │
         │  guardrails/validate.js    │
         │  auth/oktaJwt.js           │
         │  taxonomy/v1/*.json        │
         └────────────────────────────┘
                  │
                  ▼
       Notifications GraphQL API
       (postgres; not directly accessible)
```

The Support API is the **stable contract boundary**.  GraphQL is an
implementation detail — never expose it directly.

---

## Prerequisites

- Node.js ≥ 18
- npm ≥ 8 (workspaces support)
- Optional: AWS SAM CLI for deployment

---

## Local Development

### 1. Install dependencies

```bash
cd support-api
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env — at minimum set GRAPHQL_ENDPOINT and APPLICATION_ID
```

Key variables for local dev:

| Variable | Default | Notes |
|---|---|---|
| `AUTH_MODE` | `okta` | Set to `none` to skip JWT validation locally |
| `GRAPHQL_ENDPOINT` | `http://localhost:4000/graphql` | Point to mock or real service |
| `APPLICATION_ID` | `val-support-api` | Forwarded to GraphQL as the application identifier |
| `PORT` | `3000` | Express listen port |

### 3. (Optional) Start the mock GraphQL server

If you have a CSV export of `email_delivery_events`, start the mock server
from the parent project:

```bash
cd ..   # notif-lambdas root
CSV_PATH=./email_delivery_events.csv npm run mock
# → [mock] Loaded 1000 events (450 unique email message IDs). Listening on :4000
```

Update `.env`:
```
GRAPHQL_ENDPOINT=http://localhost:4000/graphql
GRAPHQL_AUTH_HEADER_NAME=x-vtp-principal
GRAPHQL_AUTH_HEADER_VALUE=local-dev-key
AUTH_MODE=none
APPLICATION_ID=val-support-api
```

### 4. Start the Support API

```bash
npm run dev
# Support API listening on http://localhost:3000/api/v1
```

---

## API Reference

### GET `/api/v1/messages/search`

Search for email messages by time partition (year/month), tenant, and optional filters.

**Query parameters:**

| Param | Required | Description |
|---|---|---|
| `externalTenantId` | Yes | Tenant GUID to scope the search |
| `year` | Yes | 4-digit partition year (e.g. `2026`) |
| `month` | Yes | Partition month, 1–12 (e.g. `1`) |
| `dateFrom` | No | ISO datetime — must be within the partition month |
| `dateTo` | No | ISO datetime — must be within the partition month |
| `recipients` | No | Repeatable: `?recipients=a@b.com&recipients=c@d.com` |
| `page` | No | Page number (default: 1) |
| `pageSize` | No | Results per page, max 100 (default: 20) |

**Guardrails:**

| Rule | Value |
|---|---|
| `externalTenantId` required | — |
| `year` + `month` required | Partition key |
| Max recipients per request | 25 |
| Max `pageSize` | 100 |

**Response (200):**

```json
{
  "requestId": "uuid",
  "messages": [
    {
      "emailMessageId":   "...",
      "recipientAddress": "alice@example.com",
      "externalUserId":   "user-001",
      "externalTenantId": "acme",
      "statusDateTime":   "2026-01-01T12:05:00Z",
      "lastEventType":    "DELIVERY"
    }
  ],
  "pagination": { "page": 1, "pageSize": 20, "hasNext": false, "totalCount": 1 }
}
```

---

### GET `/api/v1/messages/:messageId/timeline`

Fetch the full delivery event timeline for a message and run the deterministic classifier.

**Path parameter:**

| Param | Description |
|---|---|
| `messageId` | The email message ID |

**Query parameters (required):**

| Param | Description |
|---|---|
| `year` | 4-digit partition year |
| `month` | Partition month, 1–12 |

**Response (200):**

```json
{
  "requestId": "uuid",
  "emailMessage": {
    "emailMessageId":   "...",
    "recipientAddress": "bob@example.com",
    "senderAddress":    "noreply@acme.com",
    "subject":          "Your receipt",
    "statusDateTime":   "2026-01-15T10:00:00Z",
    "externalTenantId": "acme",
    "externalUserId":   "user-bob"
  },
  "timeline": [
    { "event": { /* raw delivery event */ }, "classification": null }
  ],
  "overallClassification": {
    "taxonomyVersion":     "v1",
    "terminalCause":       "BOUNCE_HARD",
    "contributingCauses":  [],
    "confidence":          0.75,
    "explanation":         "A permanent delivery failure occurred...",
    "rawDiagnostic":       "550 5.1.1 The email account does not exist",
    "classificationBasis": "eventType=BOUNCE, bounceType=Permanent, bounceStatusCode=550",
    "nextSteps": [
      "Verify the recipient email address is correct...",
      "Remove the address from the mailing list..."
    ]
  }
}
```

**Taxonomy causes:**

| Cause | Meaning |
|---|---|
| `DELIVERED` | Successfully delivered |
| `SUPPRESSED` | Address on suppression list |
| `BOUNCE_HARD` | Permanent bounce (bad address) |
| `BOUNCE_SOFT` | Temporary bounce (retry may work) |
| `COMPLAINT` | Recipient marked as spam |
| `REJECT_POLICY` | Policy / content rejection |
| `THROTTLED` | Rate limit exceeded |
| `TRANSIENT_NETWORK` | Temporary infrastructure error |
| `SENDER_CONFIG` | Sender identity / DNS misconfiguration |
| `UNKNOWN` | Cannot be determined |

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `GRAPHQL_ENDPOINT` | `http://localhost:4000/graphql` | Notifications GraphQL URL |
| `GRAPHQL_AUTH_HEADER_NAME` | `x-api-key` | Auth header name for GraphQL requests |
| `GRAPHQL_AUTH_HEADER_VALUE` | _(empty)_ | Auth header value |
| `GRAPHQL_EXTRA_HEADERS` | _(empty)_ | Extra headers as JSON string |
| `AUTH_MODE` | `okta` | `okta` for Okta JWT; `none` for local dev |
| `OKTA_ISSUER` | _(empty)_ | Okta issuer URL |
| `OKTA_AUDIENCE` | `api://support-api` | Expected JWT audience |
| `APPLICATION_ID` | `val-support-api` | Application identifier forwarded to GraphQL |
| `PORT` | `3000` | Express listen port (local dev only) |
| `LOG_LEVEL` | `info` | Set to `debug` for verbose output |
| `MAX_RECIPIENTS` | `25` | Max recipients per /messages/search request |
| `MAX_PAGE_SIZE` | `100` | Max allowed pageSize |
| `TAXONOMY_VERSION` | `v1` | Taxonomy version to load |

---

## Running Tests

```bash
# All workspaces
npm test

# Classifier unit tests only
npm test --workspace=packages/support-common

# API integration tests only
npm test --workspace=services/support-api
```

The integration tests use **nock** to intercept HTTP calls to the GraphQL
endpoint — no live service needed.

---

## Adding New Taxonomy Rules

Taxonomy files live in `packages/support-common/taxonomy/v1/`.

| File | Purpose |
|---|---|
| `error_code_map.json` | Maps `errorCode` values to canonical causes |
| `pattern_map.json` | Maps `delayType` / `bounceSubType` patterns to canonical causes |
| `explanations.json` | One explanation string per canonical cause |
| `next_steps.json` | List of action items per canonical cause |

Rules are **template-based** — no free-form text.  To add a new mapping:

1. Add an entry to `error_code_map.json` or `pattern_map.json`.
2. If introducing a new canonical cause, add entries to `explanations.json`
   and `next_steps.json`, and update `rules.js` `PRECEDENCE` array.
3. Add a classifier unit test in `packages/support-common/test/classifier.spec.js`.
4. Bump `taxonomy/v2/` and set `TAXONOMY_VERSION=v2` when making breaking changes.

---

## Deploying with SAM

### Prerequisites

```bash
npm install -g aws-sam-cli
```

### 1. Build the Lambda Layer

```bash
npm run build:layer
# → packages/support-common/layer/nodejs/node_modules/support-common/
```

### 2. Build and deploy

```bash
cd services/support-api

sam build --template sam/template.yaml

sam deploy \
  --guided \
  --template sam/template.yaml \
  --parameter-overrides \
    GraphqlEndpoint=https://your-graphql-service/graphql \
    GraphqlAuthHeaderName=x-vtp-principal \
    GraphqlAuthHeaderValue=YOUR_SECRET_KEY \
    OktaIssuer=https://your-org.okta.com/oauth2/default \
    OktaAudience=api://support-api \
    ApplicationId=val-support-api
```

`sam deploy --guided` will save parameters to `samconfig.toml` for subsequent
deploys.

### 3. Quick curl test (after deploy)

```bash
API=https://xxxxx.execute-api.us-east-1.amazonaws.com/v1

# Search (by year/month partition)
curl -s "$API/messages/search?externalTenantId=DIST-GUID-ACME&year=2026&month=1" \
  -H "Authorization: Bearer $TOKEN" \
  | jq .

# Timeline
curl -s "$API/messages/YOUR_MESSAGE_ID/timeline?year=2026&month=1" \
  -H "Authorization: Bearer $TOKEN" \
  | jq .overallClassification
```
