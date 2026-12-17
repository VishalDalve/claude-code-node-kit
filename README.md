# claude-code-node-kit

A drop-in setup for every project: rules, planning templates, skills, git/shell guardrails, MCP config, formatting and test standards.
Stack: Node.js · TypeScript/JavaScript · Express/NestJS · PostgreSQL · MongoDB · EJS · Jest · Git · VS Code.

## Install into a project

```bash
./install.sh ~/code/my-api --dry-run
```
```bash
./install.sh ~/code/my-api
```
Never overwrites existing files. `--force` refreshes only kit-owned files (hooks, skills, RULES.md) when you update the kit.
Then follow the 5 "next steps" it prints. Requires Node ≥ 18.

## What gets installed

```
CLAUDE.md                         ← project memory, loaded every session (fill the TODOs)
.mcp.json                         ← Sentry, Linear, Notion, Context7 (remote, OAuth via /mcp — no secrets in the file)
.claude/
  settings.json                   ← permissions allow/ask/deny + hook wiring
  hooks/guard-bash.mjs            ← blocks dangerous git/shell/DB commands (tested, 113 cases)
  hooks/format-on-edit.mjs        ← Prettier + eslint --fix on every file Claude edits
  skills/
    ship-feature/                 ← /ship-feature <desc>: drives the whole RULES.md workflow
    plan-feature/                 ← requirements, FR/NFR, HLD/LLD mermaid, API, data model, tasks
      templates/PLAN.md
      templates/ACCEPTANCE.md
    coding-standards/             ← core rules + references/{typescript,javascript,express,nestjs,postgresql,mongodb,ejs,design,auth,services-and-workers}.md
    write-tests/                  ← Jest unit/integration/e2e + jest.config templates
    review-changes/               ← severity-ranked review checklist (+ CodeRabbit CLI if installed)
    format-code/                  ← Prettier + ESLint flat config + husky/lint-staged + VS Code templates
    task-status/                  ← keeps docs/ai/STATUS.md current; rolls up to HISTORY.md
docs/ai/
  RULES.md                        ← THE single workflow file: phases, gates, Definition of Done
  STATUS.md                       ← ≤80-line working memory, imported into every session
  HISTORY.md                      ← completed features, one block each (not auto-loaded)
  DECISIONS.md                    ← lightweight ADRs (not auto-loaded)
  ARCHITECTURE.md                 ← system map, key flows, env vars, canonical helpers, troubleshooting (read on demand)
docs/features/<NNN>-<slug>/       ← PLAN.md + ACCEPTANCE.md per feature (created by plan-feature)
```

## Daily workflow

| You type | What happens |
|---|---|
| `claude` (new session) | CLAUDE.md + RULES.md + STATUS.md load automatically → Claude knows the current feature and next step |
| `/ship-feature add partial refunds API` | resume → plan (asks questions, writes PLAN + ACCEPTANCE) → **waits for your approval** → branch → task-by-task code+tests → format → review → verify → PR draft → close |
| `/ship-feature continue` | picks up exactly where STATUS.md says |
| `/task-status report` | totals, done/total for the current feature, blockers |
| `/review-changes` | review the branch against `main` |
| `/compact` | do this after STATUS.md is updated (the workflow tells you when) |

Skills also trigger automatically from their descriptions (e.g. "write tests for the refund service" loads `write-tests`). `ship-feature` is manual-only on purpose.

### How context is preserved (1M-token window or not)
1. **STATUS.md** is the memory, not the chat. It's updated after every task and imported into every session, so `/clear` costs nothing.
2. **Progressive disclosure**: skills load only their short `SKILL.md`; reference files (e.g. `mongodb.md`) are read only when the task touches that tech.
3. **Subagents** for wide searches and big reviews keep the main context small.
4. HISTORY.md, DECISIONS.md and ARCHITECTURE.md are read on demand, never auto-loaded. Architecture detail lives there instead of in CLAUDE.md, so it costs no context until a task needs it.

## Guardrails: what the AI cannot do

Enforced in two layers: `permissions.deny` in settings.json (prefix match) **and** `guard-bash.mjs`, which parses the whole command (handles `&&`, `;`, pipes, `$(…)`, `bash -c`, `sudo`, `env X=1`, `git -C dir`, flags in any order). Blocked → Claude is told not to work around it.

| Category | ⛔ Denied | ❓ Asks you first |
|---|---|---|
| Push | `push --force/-f/--force-with-lease`, `+refspec`, push to `main/master/develop/production/staging/release*`, `--delete`/`:branch`, `--mirror/--all`, `--no-verify` | any other `git push`, `--tags` |
| History rewrite | `rebase` (except `--abort`), `filter-branch`, `filter-repo`, `replace`, `reflog expire`, `gc --prune`, `prune`, `update-ref -d` | `commit --amend`, `cherry-pick`, `revert`, `merge` |
| Lose local work | `reset --hard/--merge/--keep`, `clean -f`, `checkout -- …`/`checkout .`, `restore` (except `--staged`), `switch --discard-changes`, `stash drop/clear`, `worktree remove --force` | `checkout -B`, `switch -C` |
| Branches/tags | `branch -D`, `branch -M`, `tag -d`, `tag -f` | `branch -d` |
| Hooks/config | `commit --no-verify`/`-n`, `config --global/--system`, `core.hooksPath` | repo `git config` writes, `remote add/set-url/remove` |
| GitHub CLI | `gh repo delete/edit/rename/archive`, `gh release delete`, `gh secret`, `gh variable` | `gh pr merge/close`, `gh workflow run`, `gh api -X …` |
| Files/system | `sudo`, `rm -rf` on `/ ~ . .. * .git` or system dirs, `mkfs`, `dd of=/dev/…`, `chmod -R 777`, `curl … \| sh` | other `rm -r` (build dirs like `node_modules dist coverage` are allowed) |
| Secrets | reading `.env*` (not `.env.example`), `*.pem/*.key`, SSH keys; `printenv`, bare `env` | — |
| Databases | `DROP`/`TRUNCATE`/unfiltered `DELETE`, `dropDatabase`, `deleteMany({})`, `dropdb`, `mongorestore --drop`, `pg_restore --clean`, `FLUSHALL`, `prisma migrate reset`, `--accept-data-loss`, TypeORM `schema:drop/sync`, Sequelize `db:drop` | prod-looking connection strings, migration rollbacks |
| Infra/registry | `terraform apply/destroy`, `kubectl delete/apply/…`, `helm install/upgrade/…`, destructive `aws`, `npm publish/unpublish/login` | `docker system/volume prune`, `npm version` |
| Guardrails | editing `.claude/settings.json` or `.claude/hooks/**` (via Edit/Write tools or shell) | — |

**This is a seatbelt, not a sandbox.** Also enable GitHub branch protection (required PR + reviews, no force-push) on `main` — that's the real control.

Run the guard's tests after changing it:
```bash
node --test
```

## MCP servers

Installed in `.mcp.json` (remote HTTP, OAuth — run `/mcp` in Claude Code to sign in):

| Server | URL | Use |
|---|---|---|
| Sentry | `https://mcp.sentry.dev/mcp` | pull issues/stack traces for bug fixes |
| Linear | `https://mcp.linear.app/mcp` (read-only: `/mcp/readonly`) | link/update tickets |
| Notion | `https://mcp.notion.com/mcp` | read specs/PRDs |
| Context7 | `https://mcp.context7.com/mcp` | current library docs → fewer invented APIs |

Installed as plugins (inside Claude Code), per vendor docs:
- Slack: `/plugin install slack` (official Slack MCP + OAuth). The kit's RULES forbid posting without your approval of the exact text.
- CodeRabbit: `/plugin install coderabbit@claude-plugins-official`, plus the `coderabbit` CLI (`coderabbit auth login`). `review-changes` runs `coderabbit review --agent --base main` when it's available. Reviews can take several minutes.

Delete servers you don't use: each connected server's tool list costs context.

## Ready-made skills & rules worth using

Star counts fetched from the GitHub API on **2026-12-17**. Stars measure popularity, not quality — read a skill before installing it (skills and hooks run with your permissions).

| Repo | ★ | What it gives you | Recommendation |
|---|---|---|---|
| [obra/superpowers](https://github.com/obra/superpowers) | 339k | Skills framework: brainstorm → plan → TDD → subagent-driven development | Great, but it's a **full workflow** that overlaps this kit's RULES. Use one or the other per project, not both. |
| [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | 215k | Makes the agent write the least code that solves the task; review/audit/debt skills | ✅ Recommended. `/plugin marketplace add DietrichGebert/ponytail` then `/plugin install ponytail@ponytail`. Its savings numbers are self-reported. |
| [anthropics/skills](https://github.com/anthropics/skills) | 209k | Official skills incl. `skill-creator` | ✅ Use `skill-creator` to evolve these skills. |
| [anthropics/claude-code](https://github.com/anthropics/claude-code) | 160k | Official repo; example plugins/hooks | Reference |
| [github/spec-kit](https://github.com/github/spec-kit) | 156k | Spec-driven development toolkit | Alternative to `plan-feature` for large greenfield work |
| [thedotmack/claude-mem](https://github.com/thedotmack/claude-mem) | 123k | Persistent memory across sessions (captures + compresses activity) | Optional. Complements STATUS.md; review what it stores (it records tool activity locally). |
| [goldbergyoni/nodebestpractices](https://github.com/goldbergyoni/nodebestpractices) | 106k | Node.js best-practice list | Reference behind `coding-standards` |
| [upstash/context7](https://github.com/upstash/context7) | 67k | Up-to-date library docs via MCP | ✅ Included in `.mcp.json` |
| [hesreallyhim/awesome-claude-code](https://github.com/hesreallyhim/awesome-claude-code) | 60k | Curated list of skills, hooks, commands, tools | Browse for more |
| [bmad-code-org/BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD) | 57k | Agile multi-agent method (PM/architect/dev roles) | Heavy; for big greenfield projects |
| [wshobson/agents](https://github.com/wshobson/agents) | 44k | Plugins, subagents, skills incl. backend/Node/DB | Cherry-pick individual agents |
| [PatrickJS/awesome-cursorrules](https://github.com/PatrickJS/awesome-cursorrules) | 41k | Rule files per stack (Cursor format) | Mine for project-specific rules |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | 36k | Vercel's skills | Frontend-leaning |
| [davila7/claude-code-templates](https://github.com/davila7/claude-code-templates) | 35k | CLI registry of agents, commands, hooks, MCPs | Browse/install individual components |
| [oraios/serena](https://github.com/oraios/serena) | 32k | Semantic code search/edit MCP (symbol-level) | ✅ For large codebases: cuts tokens spent reading files |
| [yamadashy/repomix](https://github.com/yamadashy/repomix) | 30k | Packs a repo into one AI-friendly file | Occasional (onboarding/architecture questions) |
| [eyaltoledano/claude-task-master](https://github.com/eyaltoledano/claude-task-master) | 29k | AI task management from a PRD | Alternative to `task-status` if you want a heavier tracker |
| [VoltAgent/awesome-claude-code-subagents](https://github.com/VoltAgent/awesome-claude-code-subagents) | 27k | 100+ subagent definitions | Cherry-pick |
| [goldbergyoni/javascript-testing-best-practices](https://github.com/goldbergyoni/javascript-testing-best-practices) | 25k | JS/Node testing practices | Reference behind `write-tests` |
| [SuperClaude-Org/SuperClaude_Framework](https://github.com/SuperClaude-Org/SuperClaude_Framework) | 24k | Commands + personas framework | Overlaps; pick one framework |
| [ccusage/ccusage](https://github.com/ccusage/ccusage) | 20k | `npx ccusage` — token/cost usage reports | ✅ Track what each workflow costs |
| [trailofbits/skills](https://github.com/trailofbits/skills) | 9k | Security research / audit skills | ✅ For fintech/security-sensitive changes |
| [kenryu42/cc-safety-net](https://github.com/kenryu42/cc-safety-net) | 2k | Pre-execution guard for destructive commands | Alternative/second opinion to `guard-bash.mjs` |

Also reviewed: [clintgallivan/ai-enabled-nodejs-microservices-starter](https://github.com/clintgallivan/ai-enabled-nodejs-microservices-starter) (18★), an Express + Prisma + Redis microservices starter with CLAUDE.md and Cursor context files. Ideas adapted from it: the auth/session reference, the services & workers reference, the ARCHITECTURE.md "canonical helpers" and "troubleshooting" sections, and the `eslint-disable-next-line` placement rule.

Rule of thumb: **one workflow framework** (this kit, or superpowers, or spec-kit/BMAD) + a few focused tools (ponytail, Context7, Serena, ccusage). Stacking frameworks gives Claude conflicting instructions and burns context.

## Using Cursor, Copilot or Codex too (optional)

Don't keep several copies of the same rules (CLAUDE.md, .cursorrules, a cursor context file…) in sync by hand; they drift. Use one source:
1. Move the shared, tool-neutral rules (project facts, commands, working rules) into `AGENTS.md`, which Codex, Cursor and Copilot can read (check your tool's version).
2. Replace that content in `CLAUDE.md` with one line, `@AGENTS.md`, which Claude Code imports. Keep only Claude-specific notes in CLAUDE.md.

## Use the skills in every project (optional)

```bash
./install.sh --global
```
Copies the kit's skills into `~/.claude/skills/`, so they work in any folder. Re-run it after updating the kit. Keep `settings.json`, hooks, CLAUDE.md and docs per project, so each repo carries its own guardrails and memory in git.

Handy shortcut in `~/.zshrc`: `alias ckit="/path/to/claude-code-node-kit/install.sh"`, then `ckit .` in any project.

## Updating the kit
Edit files under `template/`, run `node --test`, then `./install.sh <project> --force` to refresh hooks/skills/RULES in existing projects (your CLAUDE.md, STATUS.md and settings.json are never overwritten).
