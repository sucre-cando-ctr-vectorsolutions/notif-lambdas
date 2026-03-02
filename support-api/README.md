# Support API MVP

HTTP API for email/notification troubleshooting by support engineers.

## Architecture

```
Support Engineer / Tool
        │
        ▼
  API Gateway (v1)
  ┌─────────────────────────────────────┐
  │  POST /search                       │
  │  GET  /timeline/:messageId          │
  └───────────────┬─────────────────────┘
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
# Edit .env — at minimum set GRAPHQL_ENDPOINT
```

Key variables for local dev:

| Variable | Default | Notes |
|---|---|---|
| `AUTH_MODE` | `okta` | Set to `none` to skip JWT validation locally |
| `GRAPHQL_ENDPOINT` | `http://localhost:4000/graphql` | Point to mock or real service |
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
```

### 4. Start the Support API

```bash
npm run dev
# Support API listening on http://localhost:3000/api/v1
```

---

## API Reference

### POST `/api/v1/search`

Search for notifications by time range, recipients, and optional filters.

**Request body (JSON):**

```json
{
  "applicationId": "app-uuid",
  "tenantId":      "tenant-name",
  "from":          "2024-01-01T00:00:00Z",
  "to":            "2024-01-02T00:00:00Z",
  "recipients":    ["alice@example.com"],
  "page":          1,
  "pageSize":      20,
  "filters":       {}
}
```

**Guardrails:**

| Rule | Default |
|---|---|
| `applicationId` required | — |
| `tenantId` required | — |
| `from` + `to` required | — |
| Max time window | 90 days |
| Max recipients per request | 25 |
| Max `pageSize` | 50 |

**Response (200):**

```json
{
  "requestId": "uuid",
  "items": [
    {
      "messageId":         "...",
      "recipient":         "alice@example.com",
      "createdAt":         "2024-01-01T12:00:00Z",
      "lastEventAt":       "2024-01-01T12:05:00Z",
      "lastStatus":        "DELIVERY",
      "providerMessageId": "ses-abc123"
    }
  ],
  "pageInfo": { "page": 1, "pageSize": 20, "hasNext": false, "totalCount": 1 }
}
```

---

### GET `/api/v1/timeline/:messageId`

Fetch the full delivery event timeline for a message and run the deterministic classifier.

**Query parameters (required):**

| Param | Description |
|---|---|
| `applicationId` | Application scope |
| `tenantId` | Tenant scope |

**Response (200):**

```json
{
  "requestId": "uuid",
  "message": {
    "messageId":         "...",
    "recipient":         "bob@example.com",
    "senderAddress":     "noreply@acme.com",
    "subject":           "Your receipt",
    "createdAt":         "2024-01-15T10:00:00Z",
    "applicationId":     "app-1",
    "tenantId":          "acme",
    "providerMessageId": "ses-xyz"
  },
  "timeline": [ /* raw events from GraphQL */ ],
  "classification": {
    "taxonomyVersion":     "v1",
    "terminalCause":       "BOUNCE_HARD",
    "contributingCauses":  [],
    "confidence":          0.75,
    "explanation":         "A permanent delivery failure occurred...",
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
| `PORT` | `3000` | Express listen port (local dev only) |
| `LOG_LEVEL` | `info` | Set to `debug` for verbose output |
| `MAX_TIME_WINDOW_DAYS` | `90` | Max allowed search window |
| `MAX_RECIPIENTS` | `25` | Max recipients per /search request |
| `MAX_PAGE_SIZE` | `50` | Max allowed pageSize |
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
    OktaAudience=api://support-api
```

`sam deploy --guided` will save parameters to `samconfig.toml` for subsequent
deploys.

### 3. Quick curl test (after deploy)

```bash
API=https://xxxxx.execute-api.us-east-1.amazonaws.com/v1

# Search
curl -s -X POST "$API/search" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"applicationId":"app-1","tenantId":"acme","from":"2024-01-01T00:00:00Z","to":"2024-01-02T00:00:00Z"}' \
  | jq .

# Timeline
curl -s "$API/timeline/YOUR_MESSAGE_ID?applicationId=app-1&tenantId=acme" \
  -H "Authorization: Bearer $TOKEN" \
  | jq .classification
```
