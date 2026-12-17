# PLAN — <NNN>-<slug>: <Feature title>

- **Status:** Draft | Approved (YYYY-MM-DD by <name>) | Superseded
- **Owner:** <name> · **Ticket:** <LINEAR-123 / link> · **Spec:** <Notion/PRD link>
- **Size:** S (≤1 day) | M (≤3 days) | L (split it)

## 1. Problem & goal

- **Problem:** who has what pain today (1–3 lines)
- **Goal:** the measurable outcome (e.g. "merchants can issue partial refunds; p95 < 300 ms")
- **Non-goals:** what this explicitly does NOT do

## 2. Requirement gathering

| # | Question | Answer | Source |
|---|----------|--------|--------|
| Q1 | | | user / code / ticket |

Assumptions (each must be confirmed or turned into a question):
- A1 —

## 3. Functional requirements

| ID | Requirement (system shall…) | Priority |
|----|-----------------------------|----------|
| FR1 | | Must |

## 4. Non-functional requirements

| Area | Requirement | How we verify |
|------|-------------|---------------|
| Performance | p95 latency, throughput, payload limits | load test / benchmark |
| Scalability | expected volume now and in 12 months | |
| Availability | SLO, behaviour when a dependency is down | |
| Security | authn/authz rules, input validation, OWASP risks | tests + review |
| Data integrity | transactions, idempotency keys, concurrency control | tests |
| Privacy/compliance | PII fields, retention, masking in logs | review |
| Observability | logs, metrics, traces, Sentry context, alerts | |
| Backward compat | API/event/DB contract changes, versioning | contract tests |

## 5. High-level design (HLD)

```mermaid
flowchart LR
  client[Client] -->|HTTPS| api[API service]
  api --> svc[Feature service]
  svc --> db[(PostgreSQL / MongoDB)]
  svc --> ext[External provider]
```

- Components touched / added:
- Sync vs async decisions (and why):
- External dependencies, timeouts, retries, circuit breaking:

## 6. Low-level design (LLD)

### 6.1 Sequence (happy path + main failure)

```mermaid
sequenceDiagram
  participant C as Client
  participant Ctl as Controller
  participant S as Service
  participant R as Repository
  C->>Ctl: POST /v1/resource (Idempotency-Key)
  Ctl->>Ctl: validate DTO
  Ctl->>S: execute(cmd)
  S->>R: begin tx; read FOR UPDATE; write
  R-->>S: entity
  S-->>Ctl: result
  Ctl-->>C: 201 Created
```

### 6.2 Types / classes

```mermaid
classDiagram
  class ResourceService {
    +execute(cmd: CreateResourceCommand) Promise~Resource~
  }
  class ResourceRepository {
    <<interface>>
    +findById(id: string) Promise~Resource | null~
    +save(r: Resource) Promise~void~
  }
  ResourceService --> ResourceRepository
```

### 6.3 API contract

| Method | Path | Auth | Request | Responses |
|--------|------|------|---------|-----------|
| POST | /v1/... | role X | `{...}` | 201 `{...}` · 400 validation · 401 · 403 · 404 · 409 conflict · 422 business rule |

Error body shape: `{ "error": { "code": "STRING_CODE", "message": "human text", "details": [] } }` (or RFC 9457 problem+json — pick one per project).

### 6.4 Data model & migrations

```mermaid
erDiagram
  ORDER ||--o{ REFUND : has
  REFUND { uuid id PK  uuid order_id FK  bigint amount_minor  text status  timestamptz created_at }
```

- New tables/collections/fields, types, constraints, defaults:
- Indexes (with the query each one serves):
- Migration plan: expand → backfill → switch → contract. Rollback step for each:

### 6.5 Edge cases & failure modes

| Case | Expected behaviour |
|------|--------------------|
| Duplicate request (same idempotency key) | return original result, no double write |
| Concurrent update | |
| Dependency timeout | |
| Invalid / oversized input | |

## 7. Security review (threat model lite)

- Who can call it? What can they see/change? Tenant isolation?
- Untrusted inputs and where they're validated:
- Secrets used and where they come from:

## 8. Test strategy

- Unit: services, pure functions, validators
- Integration: repository against real DB (Testcontainers / mongodb-memory-server), HTTP via supertest
- What is mocked and why (only process boundaries: HTTP to third parties, clock, randomness)

## 9. Rollout & rollback

- Feature flag? Config? Migration ordering vs deploy:
- Rollback procedure:
- Monitoring after release (what to watch, for how long):

## 10. Task breakdown

Each task ≤ ~half a day, independently testable, ordered by dependency. These rows are copied into STATUS.md.

| ID | Task | Depends on | Done when |
|----|------|-----------|-----------|
| T1 | Migration + repository | — | repo integration tests pass |
| T2 | Service + domain rules | T1 | unit tests for FR1–FRn pass |
| T3 | Controller/DTO/route | T2 | supertest e2e passes |
| T4 | Observability + docs | T3 | logs/metrics visible; README/API docs updated |

## 11. Open questions

- [ ] 
