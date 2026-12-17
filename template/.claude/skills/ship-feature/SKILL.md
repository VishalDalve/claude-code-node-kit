---
name: ship-feature
description: Run the full feature delivery workflow from docs/ai/RULES.md - resume, plan, acceptance, branch, implement task by task, tests, format, review, verify, commit, close - with a gate at every phase. Use only when the user types /ship-feature.
argument-hint: "<feature description | ticket id | 'continue'>"
disable-model-invocation: true
---

# ship-feature

Feature request: **$ARGUMENTS**

Follow `docs/ai/RULES.md` exactly. It is the contract; this skill is the driver.

1. Run `task-status` in **resume** mode.
   - If `$ARGUMENTS` is `continue` (or empty) and a feature is in progress, continue from its recorded phase/next step.
   - If a different feature is in progress, ask: park it or finish it first?
2. Phases 1–2: run `plan-feature` with the request. **Stop and wait for the user's approval.**
3. Phase 3: confirm a clean tree, then `git switch -c feat/<NNN>-<slug>` from an up-to-date `main` (`git fetch` + `git switch main` + `git pull --ff-only` first). Load tasks via `task-status update`.
4. Phase 4–5, for each task in order:
   a. Apply `coding-standards` (read only the reference files relevant to this task).
   b. Write the failing test first where practical (`write-tests`), then the code.
   c. Run the task's tests + `npm run typecheck`. Show output.
   d. `task-status update`. Commit with a Conventional Commit message (ask before the first commit of the session).
   e. If context is above ~60%, tell the user and suggest `/compact` now that STATUS.md is current.
5. Phase 6: `format-code`.
6. Phase 7: `review-changes` against `main`. Fix 🔴 blockers; list 🟠 items for the user to accept or fix.
7. Phase 8: run the full suite; tick ACCEPTANCE.md with evidence; tick the Definition of Done in RULES.md for this feature in chat.
8. Phase 9: draft the PR title/body (summary, linked ticket, test evidence, migration notes, rollback). **Ask before pushing.** Never push to `main`/`master`.
9. Phase 10: `task-status close`.

At each gate, print one line: `✅ Phase N <name> — gate passed: <evidence>` or `⛔ Phase N — waiting on: <what>`.
