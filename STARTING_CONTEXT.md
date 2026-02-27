# Notification Failure Analysis – Starting Context

## Purpose

This project provides an **AWS-native, zero-database-change** system to explain **why a notification failed** using:
- GraphQL (read-only)
- AWS Lambda
- Deterministic classification
- Amazon Q for explanation (not inference)

The goal is **auditability, correctness, and trust**.

---

## Problem Statement

End users ask questions like:

> *Why did my notification fail?*

Constraints:
- ❌ Database schema cannot be changed
- ❌ No raw logs available
- ✅ Data exists as normalized relational events
- ☁️ Must run fully on AWS

---

## Core Insight

> **The database already contains logs — they are just normalized.**

Notification delivery is a **sequence of attempts**, each with:
- provider
- timestamp
- status
- error codes

Failures must be interpreted as **event timelines**, not single rows.

---

## Architecture Overview

```
User / Support Agent
        ↓
    Amazon Q (Agent)
        ↓
 Action: GetNotificationTimeline
        ↓
 AWS Lambda (GraphQL, read-only)
        ↓
 Normalized Timeline JSON
        ↓
 Action: ClassifyNotificationFailure
        ↓
 AWS Lambda (rules + taxonomy)
        ↓
 Root Cause + Contributing Causes
        ↓
 Amazon Q (explanation only)
```

Key rule:
> **Amazon Q never infers causes. It only explains classified facts.**

---

## Lambdas in This Project

### 1. GetNotificationTimeline

**Responsibility**
- Call GraphQL endpoint
- Fetch notification + attempts + provider responses
- Normalize into chronological timeline

**Input**
```json
{ "notification_id": "n-123" }
```

**Output**
```json
{
  "notification_id": "n-123",
  "final_status": "FAILED",
  "attempts": [
    {
      "attempt": 1,
      "provider": "twilio",
      "status": "FAILED",
      "error_code": "TIMEOUT"
    }
  ]
}
```

This Lambda is:
- Read-only
- Deterministic
- Safe for Amazon Q tool calls

---

### 2. ClassifyNotificationFailure

**Responsibility**
- Classify each attempt
- Detect contributing vs terminal causes
- Produce remediation hints

**Key rule**
> A notification has **many contributing causes**, but **one terminal cause**.

**Output**
```json
{
  "terminal_cause": "USER_INPUT",
  "contributing_causes": ["PROVIDER_OUTAGE", "RATE_LIMIT"],
  "confidence": "HIGH"
}
```

---

## Failure Taxonomy

All provider-specific errors are normalized into stable categories:

| Category | Recoverable | Meaning |
|-------|------------|--------|
| USER_INPUT | ❌ | Invalid email/phone |
| RATE_LIMIT | ✅ | Provider throttling |
| PROVIDER_OUTAGE | ✅ | Network/provider down |
| AUTH | ❌ | Credentials/config issue |
| PAYLOAD_INVALID | ❌ | Bad template or payload |
| RETRY_EXHAUSTED | ❌ | Retries completed |
| UNKNOWN | ⚠️ | Needs investigation |

Taxonomy is:
- Versioned
- Provider-agnostic
- Deterministic

---

## Multi-Cause Failure Logic

Example timeline:

```
Attempt 1 → TIMEOUT
Attempt 2 → 429 RATE LIMIT
Attempt 3 → INVALID_PHONE
```

Interpretation:
- Contributing causes: PROVIDER_OUTAGE, RATE_LIMIT
- **Terminal cause**: USER_INPUT

The **last non-recoverable error wins**.

---

## Why Amazon Q Fits

Amazon Q is used as an **agent**, not a database reader.

Amazon Q:
- Calls Lambdas as tools
- Receives structured facts
- Produces human explanations
- Never guesses or invents causes

This ensures:
- No hallucinations
- Full audit trail
- Enterprise safety

---

## What This System Does NOT Do

❌ No schema changes  
❌ No raw SQL from LLMs  
❌ No inference-based diagnosis  
❌ No numeric hallucinations  

---

## Starting Point Checklist

To begin:

1. Deploy both Lambdas from `notif-lambdas.zip`
2. Configure GraphQL endpoint access
3. Verify timeline output for real notifications
4. Validate taxonomy matches provider error codes
5. Register Lambdas as Amazon Q Agent actions

---

## Recommended Next Steps

- Add provider documentation to Q knowledge base
- Add dashboards for terminal causes
- Add remediation suggestions per cause
- Add confidence scoring to UI

---

## Mental Model to Keep

> **Detection is deterministic. Explanation is semantic.**

Never invert this.

---

## Ownership

This design is:
- Production-safe
- Explainable
- Extensible
- AWS-native

It is the correct foundation for notification failure analysis at scale.
