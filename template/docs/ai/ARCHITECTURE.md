# ARCHITECTURE — how this system works

> Not auto-loaded, so it costs no context until it's needed. Claude reads it when a task touches flows, services, data or config it hasn't seen yet.
> Keep it current: RULES.md Definition of Done requires updating it when architecture, flows, schema or env vars change.
> Describe what *is*, not plans; plans live in docs/features/.

## System map

```mermaid
flowchart LR
  client[Client] --> api[Main API]
  api --> db[(PostgreSQL)]
  api --> q[[Queue / Redis]]
  q --> worker[Worker service]
```

| Deployable | Path | Responsibility | Talks to |
|---|---|---|---|
| Main API | `src/` | TODO | DB, queue |

## Key flows
One short numbered list per flow that matters (auth, payment, onboarding…). Name the files that implement each step.

### TODO flow name
1. `src/modules/x/x.controller.ts`: validates …
2. …

## Data model
Main tables/collections, ownership, and non-obvious constraints (link to the schema file rather than copying it).

## Configuration
| Env var | Required | Purpose | Example |
|---|---|---|---|
| `DATABASE_URL` | yes | primary DB | `postgresql://user:pass@localhost:5432/app` |

## Canonical helpers: use these, don't re-invent
| Need | Use | Example |
|---|---|---|
| Typed errors | `src/common/errors.ts` | `throw new NotFoundError('Order', id)` |
| Logging | `src/common/logger.ts` | `log.info({ orderId }, 'order created')` |
| TODO | | |

## Troubleshooting
Problems that cost someone more than 30 minutes, one line each: symptom → cause → fix.
- TODO
