---
name: format-code
description: Format and lint a Node.js TypeScript/JavaScript project with Prettier, ESLint flat config (typescript-eslint), EditorConfig and VS Code format-on-save, plus husky and lint-staged pre-commit hooks; set them up if missing and fix all violations without disabling rules. Use before committing, at RULES Phase 6, when lint or format checks fail, or when asked to set up or fix formatting/linting.
argument-hint: "[check | fix | setup]"
---

# format-code

Formatting is **Prettier's** job; correctness rules are **ESLint's** job. They must not overlap (`eslint-config-prettier` turns off conflicting ESLint rules). A PostToolUse hook already runs Prettier + `eslint --fix` on each file Claude edits, if they are installed.

## check / fix (default)
1. Detect scripts in `package.json`; prefer them. Otherwise:
   - `npx prettier --check .` → `npx prettier --write .` (only on changed files if the repo isn't formatted yet: `git diff --name-only --diff-filter=ACMR <base>... | xargs npx prettier --write --ignore-unknown`)
   - `npx eslint . --max-warnings=0` → `npx eslint . --fix`
   - `npx tsc --noEmit` (TS projects)
2. Fix remaining ESLint errors by changing code, not by adding `eslint-disable`. If a rule is genuinely wrong for a line, put `// eslint-disable-next-line <rule> -- <reason>` on its own line above it and tell the user. Never use trailing `// eslint-disable-line` comments: Prettier can move them onto another line, where they silently stop applying.
3. Never reformat files unrelated to the current change in a feature commit — that belongs in a separate `style:` commit.
4. Show the final clean output of all three commands.

## setup (only when asked or missing; ask before installing packages)
Copy from `templates/` in this skill folder:
| File | Purpose |
|---|---|
| `.prettierrc.json`, `.prettierignore` | formatting |
| `eslint.config.mjs` (TS) or `eslint.config.js-only.mjs` → rename to `eslint.config.mjs` (JS) | linting |
| `.editorconfig` | editor basics |
| `.vscode/settings.json`, `.vscode/extensions.json` | format on save + ESLint fix on save |
| `lint-staged.config.mjs` | pre-commit on staged files |

Dev dependencies (TS): `prettier eslint @eslint/js typescript-eslint eslint-config-prettier globals husky lint-staged`
(JS): `prettier eslint @eslint/js eslint-config-prettier globals husky lint-staged`

Scripts to add:
```json
"lint": "eslint . --max-warnings=0",
"lint:fix": "eslint . --fix",
"format": "prettier --write .",
"format:check": "prettier --check .",
"typecheck": "tsc --noEmit",
"prepare": "husky"
```
Then `npx husky init` and replace `.husky/pre-commit` content with `npx lint-staged`. Commit config changes on their own (`build: add prettier/eslint/husky`).

Type-aware lint rules (`strictTypeChecked`) need a tsconfig that includes every linted file; for config files outside `src`, add them to a `tsconfig.eslint.json` or use `allowDefaultProject`.
