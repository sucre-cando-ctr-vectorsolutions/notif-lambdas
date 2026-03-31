# Todo: Support API Production Refactor

## Phase A — Foundation & Configuration
> Dependencies: none (first phase)
> Completion: all tasks checked, `npm test` passes, config module exports validated

- [ ] **A1** — Create `packages/support-common/src/util/config.js` centralized config module
  - Read all env vars in one place with defaults and type coercion
  - Export frozen config object: `{ graphql: {}, auth: {}, guardrails: {}, app: {} }`
  - Validate required vars at load time (throw on missing in production)
  - Depends on: nothing
- [ ] **A2** — Add AUTH_MODE production guard
  - In config.js: if `NODE_ENV=production` and `AUTH_MODE=none`, throw startup error
  - Ensures JWT validation cannot be accidentally bypassed in production
  - Depends on: A1
- [ ] **A3** — Add health check Lambda handler
  - Create `services/support-api/src/lambdas/health.js`
  - Returns `{ status: 'ok', version, timestamp }` — no auth required
  - Add health route to Express routes.js (no auth middleware)
  - Depends on: nothing
- [ ] **A4** — Update handlers to import config from config module instead of raw `process.env`
  - Update `search.js`, `timeline.js`, `rules.js` to use config imports
  - Remove scattered `process.env.X` reads from handler files
  - Depends on: A1
- [ ] **A5** — Add security response headers middleware
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Cache-Control: no-store` (API responses shouldn't be cached)
  - Add to Express server.js and as default headers in Lambda handler responses
  - Depends on: nothing

## Phase B — GraphQL Client Hardening
> Dependencies: Phase A (uses config module)
> Completion: all tasks checked, GraphQL client tests pass, timeout behavior verified

- [ ] **B1** — Add fetch timeout via AbortController
  - Default 10s timeout (configurable via config)
  - Abort hanging requests before Lambda timeout (30s)
  - Throw `UpstreamError` with clear timeout message
  - Depends on: A1 (config module)
- [ ] **B2** — Enable HTTP keep-alive agent
  - Create shared `http.Agent` / `https.Agent` with `keepAlive: true`
  - Pass agent to node-fetch calls for TCP connection reuse across Lambda invocations
  - Depends on: nothing
- [ ] **B3** — Improve GraphQL error classification
  - Distinguish retryable (5xx, timeout, network) from non-retryable (4xx, auth) errors
  - Add `retryable` flag to UpstreamError for future retry logic
  - Log error category for observability
  - Depends on: nothing
- [ ] **B4** — Update GraphQL client to use config module
  - Replace `process.env` reads with config imports
  - Keep Secrets Manager override behavior (secret values take precedence over env)
  - Depends on: A1

## Phase C — Handler Refactoring
> Dependencies: Phase A (uses config module)
> Completion: all tasks checked, all existing API tests pass, rules persist via S3

- [ ] **C1** — Extract shared auth extraction utility
  - Create `packages/support-common/src/auth/extractAuth.js`
  - Single function: `extractTokenPayload(event)` — handles both authorizer context and direct JWT verify
  - Replace duplicated ~15-line blocks in `search.js` and `timeline.js`
  - Depends on: nothing
- [ ] **C2** — Refactor rules handler for S3 persistence
  - Create `packages/support-common/src/util/rulesStore.js`
  - `getRules()`: S3 GetObject → JSON parse → in-memory cache; fall back to filesystem in dev
  - `putRules(rules)`: validate → S3 PutObject; fall back to filesystem in dev
  - Update `rules.js` handler to use rulesStore instead of direct fs access
  - Config: `RULES_BUCKET` + `RULES_KEY` env vars (from config module)
  - Depends on: A1 (config module)
- [ ] **C3** — DRY up handler error response pattern
  - Create helper: `handleError(requestId, err)` → `{ statusCode, body: JSON.stringify(errBody) }`
  - Replace repeated try/catch → toErrorResponse → JSON.stringify blocks
  - Depends on: nothing
- [ ] **C4** — Update support-common index.js exports
  - Add new exports: `config`, `extractTokenPayload`, `rulesStore`
  - Keep all existing exports unchanged
  - Depends on: C1, C2

## Phase D — SAM Template & Deployment Config
> Dependencies: Phase B + Phase C (handlers refactored, client hardened)
> Completion: all tasks checked, `sam validate` passes, template includes all functions

- [ ] **D1** — Add RulesFunction to SAM template
  - GET /rules + PUT /rules routes on API Gateway
  - Same layer, memory, timeout as other functions
  - Depends on: C2 (rules handler refactored)
- [ ] **D2** — Add HealthFunction to SAM template
  - GET /health route — no authorizer
  - Minimal memory (128MB), short timeout (5s)
  - Depends on: A3 (health handler created)
- [ ] **D3** — Update CORS configuration
  - Add PUT to AllowMethods
  - Add `AllowOrigin` as a SAM parameter (no more wildcard)
  - Add `X-Request-Id` to AllowHeaders
  - Depends on: nothing
- [ ] **D4** — Add S3 rules bucket resources and IAM
  - Add S3 bucket resource for rules storage (or accept bucket name as parameter)
  - Add `s3:GetObject` + `s3:PutObject` policy to RulesFunction
  - Add `RULES_BUCKET` and `RULES_KEY` env vars
  - Depends on: C2, D1
- [ ] **D5** — Add X-Ray tracing and CloudWatch config
  - Enable `Tracing: Active` on all functions
  - Add explicit CloudWatch log group resources with retention (14 days)
  - Add `xray:PutTraceSegments` policy
  - Depends on: nothing
- [ ] **D6** — Add SAM parameters for new config values
  - `CorsAllowOrigin` — production UI domain(s)
  - `RulesBucket` — S3 bucket for rules storage
  - `GraphqlTimeoutMs` — fetch timeout
  - Depends on: nothing

## Phase E — Testing & Validation
> Dependencies: Phase B + C + D (all implementation complete)
> Completion: all tasks checked, full `npm test` passes, no regressions

- [ ] **E1** — Update existing API integration tests for refactored handlers
  - Tests should pass with new config module, extracted auth, S3 rules store (mocked)
  - Verify no API contract changes (same request/response shapes)
  - Depends on: C1, C2, C3
- [ ] **E2** — Add config module unit tests
  - Test required var validation (throws in production, allows in dev)
  - Test AUTH_MODE guard
  - Test type coercion and defaults
  - Depends on: A1, A2
- [ ] **E3** — Add health check endpoint test
  - Test GET /health returns 200 with expected shape
  - Test no auth required
  - Depends on: A3
- [ ] **E4** — Add GraphQL client timeout test
  - Mock a slow/hanging response, verify timeout fires
  - Verify UpstreamError with timeout message
  - Depends on: B1
- [ ] **E5** — Add rulesStore unit tests
  - Test S3 get/put (mocked AWS SDK)
  - Test filesystem fallback in dev
  - Test in-memory cache behavior
  - Depends on: C2
- [ ] **E6** — Full regression run and validation
  - Run complete test suite: `cd support-api && npm test`
  - Verify all 64+ classifier tests pass
  - Verify all 13+ API integration tests pass
  - Verify new tests pass
  - Depends on: E1-E5
