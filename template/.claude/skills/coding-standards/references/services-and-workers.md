# Services, background workers, queues & Docker

## When to split a service
Start as a modular monolith. Split a service out only when a PLAN NFR needs it: independent scaling, failure isolation, a different release cadence, or a different runtime profile (e.g. CPU-heavy jobs). Record the reason as an ADR.

## Service rules
- Each service owns its data. Other services use its API or events, never its tables. No shared-database writes.
- Each deployable has its own `package.json`, Dockerfile, `.env.example`, README and health endpoints. Shared code goes in a versioned internal package or a workspace package, not copy-paste.
- Validate config at startup and fail fast.
- Propagate a correlation ID (`x-request-id` or W3C `traceparent`) on every outbound call and job payload, and log it.
- Outbound HTTP between services: timeout on every call, retries only for idempotent operations (exponential backoff + jitter), and a circuit breaker for flaky dependencies.

## Async work & queues
- Use a durable queue for work that must happen: BullMQ on Redis, or SQS/RabbitMQ/Kafka. (`bull` is in maintenance mode; use `bullmq` for new code.)
- **"Fire-and-forget" over HTTP loses work** when the target is down or restarting. Choose by criticality:
  - Must happen (password-reset email, payment webhook, ledger entry): enqueue durably, or write an outbox row in the same DB transaction and relay it.
  - Best effort (analytics ping): don't block the request, but never leave the promise floating: `void sendPing().catch((err) => log.warn({ err }, 'ping failed'))`.
- Jobs are **idempotent**: deterministic `jobId` / dedupe key, and handlers that are safe to run twice.
- Retries: bounded attempts, exponential backoff. Monitor and alert on failed/dead-letter jobs; don't silently drop them.
- Payloads carry IDs, not PII or secrets. The worker loads current data.
- Scheduled jobs (cleanup, reports): use the queue's repeatable/scheduler feature or a distributed lock so only one instance runs each tick. Plain `setInterval`/`node-cron` runs once per replica.
- BullMQ workers using ioredis need `maxRetriesPerRequest: null` on their connection. On shutdown call `await worker.close()`; it waits for active jobs.

## Health checks
- `GET /health/live`: process is up and the event loop responds. No dependency checks, otherwise a DB blip restarts every pod.
- `GET /health/ready`: dependencies reachable (DB, Redis, queue). Used to take the instance out of load balancing.
- Detailed health (versions, queue depth) only for authenticated ops users or internal networks.

## Graceful shutdown (every service and worker)
On `SIGTERM`: mark not-ready → stop accepting requests/jobs → finish in-flight work with a timeout → close DB/Redis/queue connections → flush logs → exit 0. Exit non-zero if the timeout is hit.

## Docker
- Multi-stage build: the build stage runs `npm ci`, compiles, and runs code generators (`prisma generate`). The runtime stage copies `dist/` and production dependencies only (`npm ci --omit=dev`), plus generated clients.
- Pin the base image to a major LTS version (`node:22-slim` or `-alpine`). Run as a non-root user (`USER node`). Add a `.dockerignore` (node_modules, .env*, .git, coverage).
- `HEALTHCHECK` (or orchestrator probes) hitting `/health/live`.
- Start with `node dist/main.js`, not `npm start`, so signals reach Node directly. Or use `--init`/tini.
- Never bake secrets into images. Pass them as runtime env or mounted secrets.
- One package manager per repo (npm, pnpm or yarn), with its lockfile committed. Never mix lockfiles.

## Versioning & releases
- Default: independent semver per service, released from CI on merge, changelog from Conventional Commits.
- Lockstep versioning (all services share one version) is a valid choice for a small monorepo. If you choose it, automate it with one script and record the decision as an ADR.
