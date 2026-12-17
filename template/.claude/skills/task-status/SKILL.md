---
name: task-status
description: Read or update the project's AI working memory in docs/ai/STATUS.md (current feature, task table with done/total counts, last-session summary, next step, blockers) and roll finished features into docs/ai/HISTORY.md. Use at session start to resume, after every completed task, before /compact or /clear, at session end, and whenever the user asks "status", "where are we", "what's next" or "what did we do".
argument-hint: "[resume | update | close | report]"
---

# task-status

`docs/ai/STATUS.md` is the single source of truth for "where are we". It is imported into every session through CLAUDE.md, so it must stay **short (≤80 lines)** and **current**. Chat history is disposable; this file is not.

Mode from `$ARGUMENTS` (default: `update` if a task just finished, else `resume`).

## resume (session start)

1. Read `docs/ai/STATUS.md` (already in context if imported). If the current feature has a folder, read its PLAN §10 task table only — not the whole plan.
2. Check reality matches the file: `git branch --show-current`, `git status --short`, `git log --oneline -5`.
   If they disagree (e.g. task marked doing but no changes on branch), say so and fix STATUS.md.
3. Reply in ≤6 lines: feature, phase, `done/total`, last thing done, next step, blockers. Then continue with the next step unless the user redirects.

## update (after each task / before compact)

Edit STATUS.md in place:
- Task row → ✅ done, with a ≤12-word note (what changed, not how). The next row → 🟦 doing.
- **Progress:** recount `done / total` from the table (don't increment from memory).
- **Next step:** one concrete instruction, e.g. "T3: add `POST /v1/refunds` route in `src/modules/refunds/refunds.controller.ts`, then supertest for AC1–AC3".
- **Last session:** replace with ≤5 bullets: decisions, surprises, anything not obvious from git.
- New scope → Parking lot. New blocker → Open questions.
- Update the `Last updated` line with the current date-time (`date '+%Y-%m-%d %H:%M'`).
- If a design decision was made, append an ADR to `docs/ai/DECISIONS.md` and reference its ID.

## close (feature done — RULES Phase 10)

1. Prepend a ≤6-line block to `docs/ai/HISTORY.md` (template inside the file): what, key files, ADRs, PR, follow-ups.
2. Reset STATUS.md "Now" and "Tasks" to the empty state; keep Parking lot and Open questions that still apply; bump Project totals.
3. If Linear MCP is connected and a ticket is linked, ask before moving it to Done.

## report

Print, without editing: totals (shipped / in progress / parked), current feature with `done/total` and a one-line state per task, blockers. Read HISTORY.md only for this mode.

## Rules

- Never exceed 80 lines: summarize or move the oldest detail to HISTORY.md.
- Write facts, not narration. No code in STATUS.md except file paths.
- Never mark a task ✅ unless its "done when" check passed in this session and the output was shown.
- STATUS.md is committed with the code changes it describes (same commit or a `docs(status):` commit).
