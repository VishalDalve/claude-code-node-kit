# CLAUDE.md

> Loaded into every Claude Code session. Keep it short: every line here costs context on every turn.
> Fill in the `TODO` lines once per project, then delete this quote block.

## Project

- **What it is:** TODO one sentence (who uses it, what it does).
- **Language:** TODO `TypeScript (strict)` | `JavaScript (ESM + JSDoc + // @ts-check)`
- **Framework:** TODO `Express 5` | `NestJS 11` | `Fastify`
- **Data:** TODO `PostgreSQL via <pg|Prisma|TypeORM|Knex>` / `MongoDB via Mongoose`
- **Views:** TODO `EJS (server-rendered)` | `none (API only)`
- **Runtime:** Node.js TODO `22 LTS` — package manager TODO `npm` (use only this one; never create another lockfile)
- **Entry points:** TODO `src/main.ts`, `src/app.ts`

## Commands (run these, don't guess)

```bash
npm run dev          # TODO
npm test             # jest
npm run test:cov     # jest --coverage
npm run lint         # eslint .
npm run format       # prettier --write .
npm run typecheck    # tsc --noEmit
npm run build        # TODO
```

## Layout

TODO keep to ~10 lines, e.g.
```
src/modules/<feature>/{controller,service,repository,dto,*.spec.ts}
src/common/      cross-cutting: errors, logger, config, middleware
src/db/          migrations, seeds
test/            integration + e2e
docs/ai/         RULES, STATUS, HISTORY, DECISIONS, ARCHITECTURE (AI working memory)
docs/features/   one folder per feature: PLAN.md + ACCEPTANCE.md
```

## Working rules (always)

1. **New feature or non-trivial change → follow @docs/ai/RULES.md.** No code before the plan is approved.
2. **Current state lives in @docs/ai/STATUS.md.** Read it first; update it with the `task-status` skill after every task.
3. Before touching a flow, service, schema or env var you haven't seen this session, read `docs/ai/ARCHITECTURE.md` and reuse its canonical helpers.
4. Coding standards: the `coding-standards` skill. Tests: `write-tests`. Review: `review-changes`. Formatting: `format-code`.
5. Make the smallest change that fully solves the task. Reuse existing code before writing new code. No speculative abstractions.
6. Never invent APIs, env vars, table/collection names or package versions. Read the code or ask.
7. Ask instead of assuming when a requirement is ambiguous, a migration is destructive, or money/auth/PII is involved.
8. Work on a feature branch (`feat/<id>-<slug>`). Conventional Commits. Never commit to `main`.
9. Never read or print secrets (`.env`, keys). Never put secrets, tokens or PII in code, logs, tests or commits.
10. Before saying "done": typecheck, lint and the relevant tests pass, and you have shown the output.
11. Git history rewriting and destructive commands are blocked by `.claude/hooks/guard-bash.mjs`. If blocked, stop and tell the human. Do not look for a workaround.

## Context hygiene

- Use subagents for wide searches and reviews so the main context stays small.
- Read files in ranges when they are large; don't paste whole files back into chat.
- At ~60% context or when switching features: update STATUS.md, then `/compact` (or `/clear` and resume from STATUS.md).

## Project-specific gotchas

- TODO add things Claude got wrong more than once (one line each).
