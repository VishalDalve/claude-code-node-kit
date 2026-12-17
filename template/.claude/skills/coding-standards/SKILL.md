---
name: coding-standards
description: Production coding standards for Node.js backends in TypeScript or JavaScript with Express or NestJS, PostgreSQL, MongoDB and EJS - SOLID, layering, class/interface/type hierarchy, error handling, validation, security, logging, configuration. Use whenever writing or modifying application code, designing classes or modules, or when the user asks about best practices or code structure.
---

# coding-standards

Apply the **core rules** below always. Then read only the reference files that match the task (progressive disclosure — don't load all of them):

| If the task touches… | Read |
|---|---|
| `.ts` files | `references/typescript.md` |
| `.js` files (no TS) | `references/javascript.md` |
| Express app/routes/middleware | `references/express.md` |
| NestJS modules/controllers/providers | `references/nestjs.md` |
| PostgreSQL / SQL / migrations / ORM | `references/postgresql.md` |
| MongoDB / Mongoose | `references/mongodb.md` |
| `.ejs` views | `references/ejs.md` |
| New classes, interfaces, module boundaries | `references/design.md` |
| Login, passwords, JWT, sessions, reset/verify tokens, roles | `references/auth.md` |
| Microservices, queues/workers, cron jobs, health checks, Docker | `references/services-and-workers.md` |

Detect the stack from `package.json` and `CLAUDE.md`. Match existing project conventions over these defaults when they conflict, unless the convention is a security or correctness bug — then flag it.

## Core rules

**Architecture**
- Layers: `route/controller → service (use cases, domain rules) → repository/client (I/O)`. Dependencies point inward. Controllers hold no business logic; services never touch `req`/`res`.
- Depend on interfaces at I/O boundaries (DB, HTTP clients, queues, clock) and inject them. Construct them in one composition root (Nest DI or a `container.ts`).
- One module per feature (`src/modules/<feature>`). Shared code in `src/common` only when ≥2 features use it.

**Correctness**
- Validate every external input at the boundary (HTTP body/query/params, env, messages, third-party responses) with a schema (zod / class-validator). Inside the boundary, trust the types.
- Money: integer minor units (`bigint`/`number` safe-integer) or a decimal library — never binary floating point. Store currency with the amount.
- Time: store and compute in UTC (`timestamptz` / `Date`); convert only at presentation.
- Writes that must be atomic go in one DB transaction. External side effects (payments, emails) use idempotency keys and are not done inside a DB transaction you might roll back — use an outbox or do them after commit.
- Concurrency: protect read-modify-write with row locks (`SELECT … FOR UPDATE`), optimistic versioning, or atomic update operators (`$inc`, `UPDATE … SET x = x + 1`).
- Every `await` is awaited or deliberately handled; no floating promises. Use `Promise.all` only for independent work; bound concurrency for large fan-outs.

**Errors**
- Throw typed errors (`AppError` subclasses with `code`, `httpStatus`, `isOperational`) from services; map to HTTP in one place (Express error middleware / Nest exception filter).
- Never swallow errors. `catch` only to add context (`{ cause: err }`), translate, or recover.
- Client responses never contain stack traces, SQL, or internal messages. 5xx → generic message + request ID.
- `process.on('unhandledRejection')` / `uncaughtException`: log and exit non-zero; let the orchestrator restart. Handle `SIGTERM` with graceful shutdown (stop accepting, drain, close pools, exit).

**Security**
- Parameterized queries only. No string-built SQL or Mongo filters from user input.
- AuthZ checked in the service for every resource access (ownership/tenant), not just at the route.
- Secrets only from env/secret manager, validated at startup; never logged, never committed. Add new vars to `.env.example` with a fake value.
- Set security headers (helmet), CORS allow-list, body size limits, rate limiting on auth and expensive endpoints.
- Don't add a dependency without checking it is maintained and needed; ask first.

**Logging & observability**
- Structured JSON logs (pino) with `requestId`/`traceId`; levels used consistently. No PII, tokens, card data or full request bodies.
- Report unexpected errors to Sentry (if configured) with context tags, not PII.

**Style**
- Small functions with one reason to change; early returns over nesting; no boolean flag parameters that switch behaviour — split the function.
- Names say intent: `findActiveSubscriptionsByCustomer`, not `getData`. Booleans: `is/has/can/should`.
- No magic numbers/strings: named constants or enums-as-const.
- Comments explain *why*, not *what*. No commented-out code. No TODO without a ticket ID.
- Public functions/classes get a one-line JSDoc/TSDoc when the name isn't enough.

**Done means:** typecheck + lint + tests pass, and you showed the output.
