# Plan: Support API Production Refactor

## Objective

Refactor `support-api/` to be production-ready as AWS Lambda functions behind API Gateway, with robust GraphQL endpoint consumption, proper secrets management, and hardened security/configuration.

## Scope

| In scope | Out of scope |
|---|---|
| Production-harden support-api handlers + shared library | UI changes (ui/) |
| GraphQL client: secrets, timeouts, connection reuse | New API endpoints beyond existing 4 |
| SAM template: complete Lambda definitions, monitoring | Infrastructure provisioning (VPC, DNS, WAF) |
| Centralized configuration with env validation | CI/CD pipeline creation |
| Handler refactoring (DRY auth, Lambda-safe rules) | GraphQL schema changes |
| Security hardening (AUTH_MODE guard, CORS, headers) | Migration scripts or data changes |
| Test updates for refactored code | Root mock server changes |

## Current State Analysis

### What works well
- Lambda adapter pattern (same handlers for Express + Lambda) is solid
- Structured JSON logging with requestId propagation
- Secrets Manager integration in GraphQL client (recently added)
- Input validation (guardrails/validate.js) is comprehensive
- Okta JWT auth with tenant scoping
- Deterministic classifier (v1 + v2) is well-tested (64+ tests)

### Critical Production Blockers

1. **Rules handler writes to filesystem** — `rules.js` uses `fs.writeFileSync()` to persist v2 taxonomy rules. Lambda has a read-only filesystem (except `/tmp` which is ephemeral). This will fail in production. Must be refactored to use S3 or DynamoDB.

2. **Rules Lambda missing from SAM template** — Only Search and Timeline functions are defined. The rules GET/PUT endpoints have no Lambda function or API Gateway route.

3. **CORS allows all origins** — SAM template has `AllowOrigin: "'*'"`. Must be restricted to known UI domains in production.

4. **No AUTH_MODE production guard** — Nothing prevents `AUTH_MODE=none` from being set in a production Lambda, which would bypass all JWT validation. Need a startup guard.

5. **No health check endpoint** — No way for monitoring/load balancers to verify the service is running.

6. **API Gateway CORS only allows GET** — `AllowMethods: "'GET,OPTIONS'"` but rules endpoint needs PUT. Missing from CORS and API Gateway routes.

### Production Hardening Gaps

7. **GraphQL client has no request timeout** — A hanging upstream call will consume the full Lambda timeout (30s). Need explicit fetch timeout.

8. **No connection reuse** — Each GraphQL call creates a new TCP connection. Lambda benefits from keep-alive across invocations.

9. **Duplicated auth extraction** — Both `search.js` and `timeline.js` have identical ~15-line auth extraction blocks. Should be a shared utility.

10. **No response security headers** — Missing `X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`.

11. **Configuration scattered across process.env reads** — No centralized config validation; missing env vars cause cryptic runtime errors instead of clear startup failures.

## Assumptions

- Target platform is AWS Lambda behind API Gateway (per existing SAM template)
- The real GraphQL endpoint is a federated service accessible via HTTPS with auth headers
- Secrets Manager secret already exists (or will be created separately) with shape: `{ "graphqlEndpoint": "...", "vtpPrincipal": "..." }`
- Okta OAuth2 is the production auth provider
- Rules persistence in production should use S3 (simple, fits the read-heavy/write-rare pattern)
- The existing test suite (Jest + nock + supertest) is the validation baseline

## Constraints

- Must remain CJS (`require`) — Node 18+ Lambda runtime compatibility
- Must not break the Express local dev server (dual-runtime pattern preserved)
- Must not change API contract (request/response shapes) — UI depends on current format
- `node-fetch v2` must stay for nock compatibility in tests
- npm workspaces structure must be preserved

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| S3 rules storage adds cold-start latency | Medium | Cache rules in-memory after first load (same pattern as secrets) |
| Secrets Manager calls add cold-start time | Low | Already cached per cold start; Lambda SnapStart not needed for Node |
| Auth middleware refactor breaks existing tests | Medium | Run full test suite after each change; tests use AUTH_MODE=none |
| SAM template changes affect existing deployment | High | Keep existing functions unchanged; add new resources only |

## Architecture Strategy

### Refactoring Approach
- **Extract, don't rewrite** — Pull duplicated code into shared utilities without changing behavior
- **Configuration-first** — Centralize config before other changes so all phases use the new module
- **Additive SAM changes** — Add RulesFunction and health check; don't modify existing function definitions beyond env vars

### GraphQL Consumption
- Keep the existing `executeQuery()` pattern (it's clean and well-structured)
- Add fetch timeout via `AbortController` (Node 18+ native)
- Enable HTTP keep-alive via a shared `node-fetch` agent
- Secrets Manager integration is already in place — just verify it works end-to-end

### Lambda / Cloud Function Readiness
- Each handler remains a standalone Lambda function (search, timeline, rules, authorizer)
- Rules handler refactored to use S3 for persistence (read: S3 → memory cache, write: S3)
- Lambda Layer packaging for support-common is already set up
- Express server remains for local dev only (not deployed)

## Execution Phases

### Phase A — Foundation & Configuration (independent, no deps)
Create centralized config module, environment validation, health check, and AUTH_MODE production guard. This is the foundation that all other phases depend on.

**Produces:** `packages/support-common/src/util/config.js`, health check handler, updated server.js

### Phase B — GraphQL Client Hardening (depends on A: uses config module)
Add fetch timeout, HTTP keep-alive agent, and improve error classification. Verify Secrets Manager integration path.

**Produces:** Updated `graphql/client.js`

### Phase C — Handler Refactoring (depends on A: uses config module)
Extract shared auth utility, refactor rules handler for S3 persistence, DRY up error patterns.

**Produces:** Updated handlers, new `auth/extractAuth.js`, new S3-based rules storage

### Phase D — SAM Template & Deployment Config (depends on B + C)
Add RulesFunction, health check function, production CORS, X-Ray tracing, CloudWatch config. Update API Gateway routes for PUT.

**Produces:** Updated `sam/template.yaml`

### Phase E — Testing & Validation (depends on B + C + D)
Update existing tests, add new tests for config validation and health check, full regression.

**Produces:** Updated + new test files, passing test suite

## Dependency Graph

```
Phase A (Foundation)
  ├──→ Phase B (GraphQL)  ──┐
  └──→ Phase C (Handlers) ──┼──→ Phase D (SAM) ──→ Phase E (Testing)
                             │
                       (both must complete)
```

**Parallel Group 1:** Phase A (independent)
**Parallel Group 2:** Phase B + Phase C (both depend on A, independent of each other)
**Sequential:** Phase D (after B + C), Phase E (after D)

## Blockers

None identified. All dependencies are internal to the codebase.
