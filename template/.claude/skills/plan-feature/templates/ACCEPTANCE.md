# ACCEPTANCE — <NNN>-<slug>: <Feature title>

- **Plan:** ./PLAN.md · **Status:** Draft | Approved | Verified (YYYY-MM-DD)

Rules:
- Every FR in PLAN.md maps to ≥1 criterion. Every criterion maps to ≥1 automated test.
- Criteria are observable behaviour (inputs → outputs/side effects), never implementation details.
- "Evidence" is filled in Phase 8: the test name(s) and/or command output that proves it.

## Functional criteria

| AC | FR | Given | When | Then | Test / Evidence | ✅ |
|----|----|-------|------|------|-----------------|----|
| AC1 | FR1 | an authenticated merchant with a captured order of ₹1000 | they POST a refund of ₹400 | 201 is returned, refund status `pending`, order refundable balance is ₹600 | `refund.service.spec.ts › creates partial refund` | ⬜ |
| AC2 | FR1 | the same request is retried with the same Idempotency-Key | it is processed | the original response is returned and only one refund exists | | ⬜ |
| AC3 | FR2 | a refund larger than the refundable balance | it is requested | 422 `REFUND_EXCEEDS_BALANCE`, nothing is written | | ⬜ |

## Non-functional criteria

| AC | NFR | Criterion | Evidence | ✅ |
|----|-----|-----------|----------|----|
| NF1 | Security | unauthenticated → 401; other tenant's order → 404 (no existence leak) | | ⬜ |
| NF2 | Validation | unknown body fields rejected with 400 | | ⬜ |
| NF3 | Observability | success and failure logged with requestId, no PII | | ⬜ |
| NF4 | Performance | p95 < X ms at Y rps locally (if in PLAN) | | ⬜ |

## Regression

- [ ] Full test suite green: `npm test` (paste summary line)
- [ ] `npm run typecheck && npm run lint` exit 0
- [ ] Migrations run up and down cleanly on a fresh DB

## Sign-off

- Verified by Claude: YYYY-MM-DD (evidence above)
- Accepted by human: <name> YYYY-MM-DD
