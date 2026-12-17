---
name: review-changes
description: Senior-level code review of the current branch diff (or given files/PR) for a Node.js TypeScript/JavaScript backend - correctness, security (OWASP), data integrity, concurrency, performance, error handling, tests, design and conventions - with severity-ranked findings and fix suggestions. Use before committing or opening a PR, at RULES Phase 7, or when asked to "review", "check my code" or "is this ready".
argument-hint: "[base branch | files | PR number]"
---

# review-changes

Note: Claude Code also has a built-in `/code-review` command and `/security-review`. This skill is the project-standard checklist; use the built-ins in addition when useful.

## 1. Scope
- Base = `$ARGUMENTS` if it's a branch, else `main`. Diff: `git diff --stat <base>...HEAD` then `git diff <base>...HEAD` (plus `git diff` for uncommitted work).
- Read the feature's PLAN.md §3–6 and ACCEPTANCE.md so you review against intent, not just style.
- For large diffs (> ~800 lines) review file by file, or delegate per-area reviews to subagents and merge the findings — keeps main context small.
- If the `coderabbit` CLI is installed and authenticated, also run `coderabbit review --agent --base <base>` and fold valid findings in (dedupe; verify each — don't accept blindly).

## 2. Checklist (only report real issues, with file:line)

**Correctness**: logic matches FRs/ACs · edge cases (empty, null, zero, max, duplicates) · off-by-one · async errors awaited · no floating promises · correct status codes · time zones/money units.

**Security**: input validated at boundary with schema, unknown fields rejected · authZ on every resource (ownership/tenant) · parameterized SQL / no raw objects in Mongo filters · no secrets/PII in code, logs, errors, tests · `<%-` in EJS only for trusted HTML · `res.render` never gets `req.*` objects · SSRF (user-supplied URLs fetched?) · mass assignment · rate limits on auth/expensive routes · dependency added? (maintained, license, needed).

**Data integrity & concurrency**: transactions where invariants span writes · no external calls inside transactions · idempotency for retryable writes · race conditions on read-modify-write · migrations reversible, zero-downtime safe, indexes for new queries · unique constraints back business uniqueness.

**Performance**: N+1 queries · missing indexes · unbounded queries (no LIMIT/pagination) · large payloads in memory · sync/CPU-heavy work on the event loop · missing timeouts on outbound calls.

**Errors & observability**: typed errors · no swallowed catches · errors carry `cause` · logs structured with requestId, right level · Sentry/metrics as planned.

**Tests**: every AC has a test · negative paths covered · tests deterministic and isolated · mocks only at boundaries · no `.only`/`.skip` · assertions meaningful.

**Design & readability**: layering respected (no logic in controllers, no `req` in services) · SOLID violations that hurt changeability (see coding-standards `references/design.md`) · duplication of existing helpers · naming · dead code · unnecessary abstraction.

**Hygiene**: no stray `console.log`, debug code, commented-out code, TODO without ticket · `.env.example` updated · docs/README/API spec updated · STATUS.md updated.

## 3. Report format
```
## Review: <branch> vs <base> — <N files, +A/−D>
Verdict: ✅ Ready | 🟠 Ready after fixes | 🔴 Not ready

🔴 Blockers (must fix: bugs, security, data loss, broken AC)
1. src/x.ts:42 — <problem>. Why it matters: <impact>. Fix: <concrete change>.
🟠 Should fix (risk, maintainability, missing test)
🟡 Nits (style; optional)
✅ Good: <1–3 things done well — keeps signal honest>
AC coverage: AC1 ✅ test-name · AC2 ❌ no test
```
- Be specific and verifiable; every finding has a file:line and a fix. No generic advice.
- Don't report style that Prettier/ESLint already enforce.
- If unsure whether something is a bug, say so and state how to verify.

## 4. After the report
Ask whether to fix blockers now. When fixing, re-run tests and re-review only the changed hunks.
