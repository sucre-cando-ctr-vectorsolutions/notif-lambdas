# AWS Lambda Deployment

## Summary

You have 2 Lambdas to deploy:
1. **mock-graphql-lambda**: Mock GraphQL service (replaces the local mock server)
2. **support-api**: Search and timeline API

Both are ready for Lambda. You just need to package and deploy.

---

## 1. Mock GraphQL Lambda (`mock-graphql-lambda.js`)

### Requirements
- Node.js 18+ in Lambda
- The `email_delivery_events.csv` file must be included in the bundle

### Deployment Steps

#### 1.1 Prepare the bundle
```bash
# From the project root
cd /Users/macdesarrollo/WebstormProjects/notif-lambdas

# Install dependencies (graphql must be in dependencies, already moved)
npm install

# Create the zip
zip -r lambda-mock-graphql.zip \
  mock-graphql-lambda.js \
  email_delivery_events.csv \
  node_modules/graphql \
  node_modules/dotenv \
  package.json
```

#### 1.2 In AWS Console
1. Create Lambda function:
   - **Name**: `notif-mock-graphql`
   - **Runtime**: Node.js 18.x or higher
   - **Handler**: `mock-graphql-lambda.handler`

2. Upload the created zip

3. **Environment variables**: (optional)
   ```
   CSV_PATH=/var/task/email_delivery_events.csv
   ```

4. **Lambda Function URL** (recommended) or **API Gateway**:
   - Enable Lambda Function URL for simpler setup
   - Or create API Gateway REST API with `/graphql` resource

#### 1.3 Test
```bash
curl -X POST https://YOUR_LAMBDA_URL/graphql \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query { searchEmailMessages(input: { externalTenantId: \"acme-corp\", year: 2026, month: 6 }) { emailMessages { emailMessageId } } }"
  }'
```

**Mock Lambda Endpoint**: Save the Lambda URL to configure in support-api

---

## 2. Support API Lambda

### Structure
- **Router handler**: Routes requests to appropriate handlers
- **Handler search.js**: GET `/messages/search?externalTenantId=...&year=...&month=...`
- **Handler timeline.js**: GET `/messages/{messageId}/timeline?year=...&month=...`
- **Handler rules.js**: GET/PUT `/rules`
- Depends on `support-common` (local workspace)

### Prerequisites
1. Mock GraphQL Lambda deployed (we need its URL)
2. AUTH_MODE=none for development

### Deployment Steps

#### 2.1 Build and prepare bundle
```bash
# From the project root
cd /Users/macdesarrollo/WebstormProjects/notif-lambdas

# Install dependencies in the workspace
cd support-api
npm install

# Run the prepare script (handles workspace symlinks)
cd ..
bash prepare-lambda.sh
```

The script creates `lambda-support-api.zip` with all dependencies properly bundled.

#### 2.2 In AWS Console (Single Lambda with Router)

**Lambda: Support API**
- **Name**: `notif-support-api`
- **Runtime**: Node.js 18.x or higher
- **Handler**: `support-api-lambda/src/lambdas/router.handler`
- **Timeout**: 30s
- **Memory**: 512 MB
- **Environment variables**:
  ```
  GRAPHQL_ENDPOINT=https://YOUR_MOCK_GRAPHQL_URL/graphql
  GRAPHQL_AUTH_HEADER_NAME=x-vtp-principal
  GRAPHQL_AUTH_HEADER_VALUE=local-dev-key
  AUTH_MODE=none
  APPLICATION_ID=val-support-api
  MAX_RECIPIENTS=25
  MAX_PAGE_SIZE=100
  DEFAULT_PAGE_SIZE=20
  LOG_LEVEL=info
  NODE_ENV=production
  ```

#### 2.3 Lambda Function URL
Enable Lambda Function URL for direct access. The router handles all paths:
- `GET /api/v1/messages/search` → search handler
- `GET /api/v1/messages/{messageId}/timeline` → timeline handler
- `GET /api/v1/rules` → rules handler
- `PUT /api/v1/rules` → rules handler

#### 2.4 Test
```bash
SUPPORT_URL="https://YOUR_LAMBDA_URL"

# Search
curl "$SUPPORT_URL/api/v1/messages/search?externalTenantId=acme-corp&year=2026&month=6"

# Timeline
curl "$SUPPORT_URL/api/v1/messages/msg-delivered-001/timeline?year=2026&month=6"

# Rules
curl "$SUPPORT_URL/api/v1/rules"
```

---

## 3. Critical Environment Variables

### Mock GraphQL Lambda
| Variable | Value | Notes |
|----------|-------|-------|
| `CSV_PATH` | `/var/task/email_delivery_events.csv` | Path to CSV inside Lambda (optional, uses default) |

### Support API Lambda
| Variable | Value | Notes |
|----------|-------|-------|
| `GRAPHQL_ENDPOINT` | Mock GraphQL Lambda URL | **CRITICAL**: Must be the Lambda URL of the mock |
| `GRAPHQL_AUTH_HEADER_NAME` | `x-vtp-principal` | Auth header name for GraphQL |
| `GRAPHQL_AUTH_HEADER_VALUE` | `local-dev-key` | Header value (dev; use real token in prod) |
| `AUTH_MODE` | `none` | For development (change to `okta` in prod) |
| `APPLICATION_ID` | `val-support-api` | App ID sent to GraphQL |
| `LOG_LEVEL` | `info` | `debug` for more details |
| `NODE_ENV` | `production` | For Lambda |

---

## 4. Deployment Checklist

- [ ] Mock GraphQL Lambda created and deployed
- [ ] Mock GraphQL Lambda URL obtained
- [ ] Support API Lambda created with correct GRAPHQL_ENDPOINT
- [ ] Lambda Function URLs enabled
- [ ] Basic tests passed
- [ ] Logs reviewed in CloudWatch

---

## 5. Troubleshooting

### "Cannot find module 'support-common'"
```
Solution: Use the prepare-lambda.sh script which properly copies
support-common to node_modules/ in the bundle.
```

### "GRAPHQL_ENDPOINT is not reachable"
```
Solution: Verify that:
1. The Mock GraphQL URL is correct
2. The Mock GraphQL Lambda is deployed
3. CORS is enabled (already in the code)
4. The x-vtp-principal header matches
```

### "ENOENT: no such file or directory, open '.../rules.json'"
```
Solution: The prepare-lambda.sh script now copies taxonomy/ to
node_modules/support-common/taxonomy/. Rebuild the zip.
```

### "Method Not Allowed (405)" on /rules endpoint
```
Solution: The rules.js handler now supports both Lambda URL format
(event.requestContext.http.method) and API Gateway format (event.httpMethod).
Rebuild the zip with the updated code.
```

### Lambda timeout (>30s)
```
Solution: Increase timeout to 60s in Lambda Config
```

---

## 6. Recent Changes (March 2026)

### Router Implementation
- **New file**: `support-api/services/support-api/src/lambdas/router.js`
- Single Lambda handles all endpoints instead of separate Lambdas
- Routes based on `event.rawPath` for Lambda Function URLs
- Supports both `/api/v1/...` and `/...` path formats

### Lambda URL Support
- **Modified**: `timeline.js` - Added support for extracting `messageId` from `rawPath`
- **Modified**: `rules.js` - Added support for `event.requestContext.http.method`
- Lambda URLs don't populate `pathParameters` like API Gateway does

### Bundle Preparation
- **Modified**: `prepare-lambda.sh` - Now copies `taxonomy/` folder for rules.json
- Includes `support-common/taxonomy/v2/rules.json` in the bundle
- Uses conditional path resolution in `rules.js` for Lambda vs local development

### Test Data
- **Modified**: `email_delivery_events.csv`
- Changed tenant from `acme` to `acme-corp`
- Events distributed across years 2025, 2026, 2027 (month 6)
- 8 unique message IDs with various event types

---

## 7. Next Steps (Production)

In production you should:
1. Use environment variables in AWS Secrets Manager
2. Change `AUTH_MODE=okta` with real credentials
3. Use Lambda Layers for `support-common` (reusable)
4. Configure WAF on API Gateway
5. Enable X-Ray tracing
6. Configure alarms in CloudWatch
