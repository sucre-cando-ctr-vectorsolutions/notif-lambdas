# notif-lambdas

Email/notification delivery troubleshooting system for support engineers.
Deterministic classification of delivery failures (bounce, complaint, suppression, etc.)
using template-based taxonomy rules — no LLM inference.

## Project Structure

Three independent sub-projects in one repo:

| Directory | Runtime | Pkg mgr | Purpose |
|---|---|---|---|
| `/` (root) | Node 20, ESM | yarn | Mock GraphQL server + schema reference |
| `support-api/` | Node 18+, CJS | npm workspaces | REST API (Express + AWS Lambda) |
| `ui/` | Vite + React 18 | npm | Frontend dashboard |

### Root

- `mock-graphql-server.js` — CSV-backed mock GraphQL for local dev
- `schema.gql` — Real federated GraphQL schema (read-only reference)
- `email_delivery_events.csv` — Sample delivery event data

### support-api/ (npm workspaces monorepo)

```
support-api/
├── packages/support-common/       # Shared lib → Lambda Layer
│   ├── src/classifier/            # Deterministic failure classifier
│   │   ├── index.js               # Entry: dispatches v1/v2
│   │   ├── rules.js               # v1 rule engine
│   │   ├── normalizeTimeline.js   # Event normalization
│   │   ├── taxonomyLoader.js      # Loads taxonomy JSON by version
│   │   └── v2/                    # Rule-graph engine (compiler, evaluator, predicates, renderer)
│   ├── src/graphql/               # GraphQL client (node-fetch v2)
│   ├── src/auth/                  # Okta JWT validation
│   ├── src/guardrails/            # Input validation (validate.js)
│   ├── src/util/                  # Logger, errors, requestId
│   └── taxonomy/                  # v1/ and v2/ rule definition JSON files
└── services/support-api/
    ├── src/express/               # Express server, routes, lambdaAdapter
    ├── src/lambdas/               # search, timeline, rules, authorizer
    ├── sam/template.yaml          # AWS SAM deployment
    └── test/api.spec.js           # Integration tests (nock)
```

### ui/ (React + Vite + Tailwind)

```
ui/src/
├── components/                    # NotifLookup, SearchForm, MessagesTable, TimelinePanel
├── components/editor/             # Rule graph editor (React Flow + dagre)
├── pages/RuleEditor.jsx           # Visual rule editor page
├── services/                      # supportApiService, rulesApiService
└── utils/                         # DAG layout, rules parsing/serialization
```

Routes: `/` (NotifLookup), `/editor` (RuleEditor), `/health`

## Key Design Decisions

- **CJS in support-api** — Node 18 Lambda runtime compatibility
- **ESM at root** — mock server + root package use `"type": "module"`
- **node-fetch v2** in graphql/client.js — required for nock to intercept in tests
- **AUTH_MODE=none** skips Okta JWT validation in local dev
- **Taxonomy is deterministic** — JSON template rules, no LLM
- **v2 taxonomy** uses a rule-graph engine with linear priority chain:
  `COMPLAINT → SUPPRESSED → BOUNCE_HARD → REJECT → BOUNCE_SOFT → DELIVERED → THROTTLED → SENDER_CONFIG → TRANSIENT → ERROR_FALLBACK`

## API Endpoints

| Method | Path | Handler | Description |
|---|---|---|---|
| GET | `/api/v1/messages/search` | search.js | Search messages by tenant/partition |
| GET | `/api/v1/messages/:messageId/timeline` | timeline.js | Delivery timeline + classification |
| GET | `/api/v1/rules` | rules.js | Read v2 taxonomy rules |
| PUT | `/api/v1/rules` | rules.js | Update v2 taxonomy rules |

## Local Development

```bash
# Terminal 1 — Mock GraphQL server (from repo root)
CSV_PATH=./email_delivery_events.csv npm run mock

# Terminal 2 — Support API
cd support-api && npm run dev    # http://localhost:3000/api/v1

# Terminal 3 — UI
cd ui && npm run dev             # http://localhost:5173 (proxies /api → :3000)
```

Env setup: `cp support-api/.env.example support-api/.env` (set `AUTH_MODE=none`).

## Testing

```bash
cd support-api && npm test       # All workspaces
```

- `packages/support-common`: 64+ classifier unit tests (v1 + v2)
- `services/support-api`: 13+ API integration tests (nock-mocked GraphQL)

## Package Managers

- **Root**: yarn (`yarn.lock`)
- **support-api/**: npm workspaces (`package-lock.json`)
- **ui/**: npm (`package-lock.json`)

Do not mix — use `yarn` for root deps, `npm` inside `support-api/` and `ui/`.
