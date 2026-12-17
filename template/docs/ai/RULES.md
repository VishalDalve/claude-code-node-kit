# RULES — the feature delivery workflow

Every new feature, bug fix that touches more than one file, refactor, or schema change goes through these phases **in order**.
Each phase has a gate. Do not start the next phase until the gate passes. Start the whole flow with `/ship-feature <short description>`.

| # | Phase | Skill | Output | Gate (must be true to continue) |
|---|-------|-------|--------|-------------------------------|
| 0 | Resume | `task-status` | STATUS.md read | You know the current feature, open tasks, last decision |
| 1 | Plan | `plan-feature` | `docs/features/<NNN>-<slug>/PLAN.md` | **Human approved the plan in chat** |
| 2 | Acceptance | `plan-feature` | `docs/features/<NNN>-<slug>/ACCEPTANCE.md` | Every FR has ≥1 testable criterion; human approved |
| 3 | Branch | — | `feat/<NNN>-<slug>` from up-to-date `main` | Clean working tree |
| 4 | Implement (per task) | `coding-standards` | code + tests, one task at a time | Task's tests pass; typecheck passes |
| 5 | Tests | `write-tests` | unit + integration tests | All ACCEPTANCE criteria covered; coverage gate met |
| 6 | Format & lint | `format-code` | clean diff | `lint`, `format:check`, `typecheck` exit 0 |
| 7 | Review | `review-changes` | review report | Zero 🔴 blockers open; 🟠 either fixed or accepted by human |
| 8 | Verify | — | evidence in chat | Full test suite green; acceptance checklist ticked with evidence |
| 9 | Commit / PR | — | Conventional Commits; PR description | Human approved push |
| 10 | Close | `task-status` | STATUS.md + HISTORY.md updated | Next session can resume with zero chat history |

## Hard rules

1. **Plan before code.** No production code before Phase 1 is approved. Spikes are allowed only in a throwaway branch and are deleted afterwards.
2. **One task at a time.** Implement → test → mark done in STATUS.md → next task. Never leave a task half-finished across a `/compact`.
3. **Tests are part of the task**, not a later phase. Phase 5 only fills gaps against ACCEPTANCE.md.
4. **Never weaken a test to make it pass.** If a test is wrong, say why and ask.
5. **Never disable lint/type rules inline** (`eslint-disable`, `@ts-ignore`, `as any`) without a one-line justification comment and human approval. Prefer `@ts-expect-error` with a reason over `@ts-ignore`.
6. **Schema changes** ship as versioned, reversible migrations, reviewed in Phase 7. Expand → migrate → contract for anything that breaks running code.
7. **Scope creep goes to STATUS.md "Parking lot"**, not into the current diff.
8. **Evidence, not claims.** "Tests pass" means the command output is in the chat.
9. **Stop and ask** when: requirements conflict, a destructive migration is needed, a dependency must be added, an external contract (API, event, DB) changes, or you've failed the same fix twice.
10. **Update STATUS.md** after each task, before `/compact`, and at the end of every session.

## Definition of Done (feature)

- [ ] All ACCEPTANCE.md criteria ticked, each with evidence (test name or command output)
- [ ] `npm run typecheck && npm run lint && npm test` green
- [ ] Coverage on changed files ≥ project threshold (default 80% lines/branches)
- [ ] New env vars documented in `.env.example` and validated at startup
- [ ] Migrations reversible and tested locally up + down
- [ ] Errors handled, logged with context, no PII/secrets in logs
- [ ] Observability added as planned (logs/metrics/Sentry context)
- [ ] API/docs/README updated if behaviour changed
- [ ] `docs/ai/ARCHITECTURE.md` updated if flows, services, schema, env vars or canonical helpers changed
- [ ] Review report has zero open blockers
- [ ] STATUS.md and HISTORY.md updated; DECISIONS.md has any new ADR

## Optional MCP steps (use only if configured in `.mcp.json`)

- **Linear:** at Phase 1, link/create the issue; at Phase 10, move it to Done with the PR link.
- **Sentry:** at Phase 1 for bug fixes, pull the issue + stack trace; at Phase 8, confirm no new errors in staging.
- **Notion:** at Phase 1, read the linked spec/PRD; at Phase 10, add a one-paragraph changelog if the team keeps one.
- **Slack:** never post without explicit human approval of the exact text.
- **CodeRabbit:** at Phase 7, run `coderabbit review --agent --base main` in addition to `review-changes`, and fix what is valid.

## Commit message format

```
<type>(<scope>): <imperative summary, ≤72 chars>

<why, not what — wrap at 72>

Refs: <LINEAR-123 | #issue>
```
Types: feat, fix, refactor, perf, test, docs, build, ci, chore. Breaking change: `feat!:` + `BREAKING CHANGE:` footer.
