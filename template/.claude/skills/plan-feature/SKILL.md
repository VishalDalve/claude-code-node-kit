---
name: plan-feature
description: Plan a feature before any code is written - requirement gathering, functional and non-functional requirements, HLD and LLD mermaid diagrams, API contract, data model, migrations, test strategy, rollout, task breakdown, and Given/When/Then acceptance criteria. Use when starting a new feature, a multi-file bug fix, a refactor or a schema change, or when the user says "plan", "design", "spec" or "how should we build".
argument-hint: "<feature description or ticket id>"
---

# plan-feature

Produce `docs/features/<NNN>-<slug>/PLAN.md` and `ACCEPTANCE.md` from the templates in this skill folder, and get human approval. **Write no production code in this skill.**

## Steps

1. **Load context cheaply**
   - Read `docs/ai/STATUS.md`. If another feature is in progress, ask whether to park it.
   - Find the next feature number: highest `NNN` under `docs/features/` + 1 (start at `001`). Slug = kebab-case, ≤5 words.
   - If a ticket ID or link is given and Linear/Notion/Sentry MCP is connected, read it.
   - Explore only the code this feature touches (use a subagent for broad searches). Note existing patterns to reuse: error classes, base repository, validation, logger, config.

2. **Requirement gathering — ask before you design**
   Ask the user, in one message, only the questions you cannot answer from code or the ticket (max ~7, numbered, each with your proposed default). Always cover what applies:
   - Actors and permissions; multi-tenancy
   - Inputs, outputs, limits, validation rules
   - Money/time: currency & minor units, rounding, time zones (store UTC)
   - Idempotency, retries, concurrency (two requests at once?)
   - Consistency: what must be atomic? What can be eventual?
   - Expected volume and latency target
   - Failure behaviour when a dependency is down
   - Backward compatibility: who consumes the API/event/table today?
   Record answers in PLAN §2. Unanswered items stay as explicit assumptions.

3. **Write PLAN.md** from `templates/PLAN.md`. Rules:
   - Every FR is testable and starts with "The system shall…".
   - NFRs have a number or a verification method — no "should be fast".
   - Diagrams are valid Mermaid (`flowchart`, `sequenceDiagram`, `classDiagram`, `erDiagram`). Keep them to what changes.
   - LLD names real files/classes that will be created or edited, following the project's existing structure.
   - Design to interfaces at boundaries (repositories, external clients) so they can be faked in tests; keep domain logic free of framework and I/O.
   - Prefer the simplest design that meets the NFRs. Record rejected alternatives in one line each; add an ADR to `docs/ai/DECISIONS.md` for significant ones.
   - Task breakdown: tasks ≤ half a day, each with a "done when" that is a passing test or command.
   - Remove template sections that don't apply instead of leaving them empty; write "N/A — reason" for skipped NFR rows.

4. **Write ACCEPTANCE.md** from `templates/ACCEPTANCE.md`: Given/When/Then per FR, plus security, validation, observability and regression rows. Include at least one negative case per FR.

5. **Self-check before showing the user**
   - [ ] Every FR → ≥1 AC → (planned) test
   - [ ] Auth, validation, idempotency, concurrency and error responses are specified
   - [ ] Migrations are reversible and the deploy order is stated
   - [ ] No invented libraries, env vars or tables — anything new is marked **NEW**
   - [ ] Open questions listed, not silently assumed

6. **Ask for approval** with a ≤10-line summary: goal, key design choice, risks, task count, open questions. Do not proceed until the user approves. On approval set `Status: Approved (date)` in both files.

7. **Hand off** — invoke the `task-status` skill to load the tasks into STATUS.md (Phase → 3 Branch).
