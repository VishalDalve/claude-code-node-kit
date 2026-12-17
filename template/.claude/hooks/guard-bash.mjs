#!/usr/bin/env node
/**
 * PreToolUse guard for the Bash tool.
 *
 * Reads the hook payload from stdin and decides, per shell segment:
 *   - DENY  -> exit 2 with a reason on stderr (Claude sees the reason and must not retry)
 *   - ASK   -> JSON permissionDecision "ask" (you get a confirmation prompt)
 *   - ALLOW -> exit 0 silently (normal permission rules still apply)
 *
 * This is a guardrail, not a sandbox. Real protection for shared branches
 * must also live on the server: branch protection + required reviews.
 *
 * Zero dependencies. Node >= 18.
 */

import { readFileSync } from 'node:fs';

// ---------------------------------------------------------------------------
// Shell parsing: split a command line into simple-command segments, quote-aware.
// ---------------------------------------------------------------------------

/** Split on ; && || | & and newlines that are outside quotes. Also extracts $(...) and `...` bodies. */
export function splitSegments(input) {
  const segments = [];
  const nested = [];
  let cur = '';
  let quote = null; // "'" | '"' | null
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    const n = input[i + 1];
    if (quote) {
      if (c === '\\' && quote === '"' && n !== undefined) { cur += c + n; i++; continue; }
      if (c === quote) quote = null;
      // command substitution still executes inside double quotes
      if (quote === '"' && c === '$' && n === '(') {
        const end = findClosingParen(input, i + 1);
        nested.push(input.slice(i + 2, end));
      }
      if (quote === '"' && c === '`') {
        const end = input.indexOf('`', i + 1);
        if (end > i) nested.push(input.slice(i + 1, end));
      }
      cur += c;
      continue;
    }
    if (c === '\\' && n !== undefined) { cur += c + n; i++; continue; }
    if (c === "'" || c === '"') { quote = c; cur += c; continue; }
    if (c === '$' && n === '(') {
      const end = findClosingParen(input, i + 1);
      nested.push(input.slice(i + 2, end));
      cur += input.slice(i, end + 1);
      i = end;
      continue;
    }
    if (c === '`') {
      const end = input.indexOf('`', i + 1);
      if (end > i) { nested.push(input.slice(i + 1, end)); cur += input.slice(i, end + 1); i = end; continue; }
    }
    if (c === ';' || c === '\n' || c === '|' || c === '&' || c === '(' || c === ')') {
      // keep redirections like 2>&1 and >& intact
      if (c === '&' && (cur.endsWith('>') || n === '>')) { cur += c; continue; }
      if (cur.trim()) segments.push(cur.trim());
      cur = '';
      continue;
    }
    cur += c;
  }
  if (cur.trim()) segments.push(cur.trim());
  for (const body of nested) segments.push(...splitSegments(body));
  return segments;
}

function findClosingParen(s, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') { depth--; if (depth === 0) return i; }
  }
  return s.length - 1;
}

/** Tokenize one segment into words, removing quotes. */
export function tokenize(segment) {
  const out = [];
  let cur = '';
  let quote = null;
  let has = false;
  for (let i = 0; i < segment.length; i++) {
    const c = segment[i];
    if (quote) {
      if (c === quote) { quote = null; continue; }
      if (c === '\\' && quote === '"' && i + 1 < segment.length) { cur += segment[++i]; continue; }
      cur += c;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; has = true; continue; }
    if (c === '\\' && i + 1 < segment.length) { cur += segment[++i]; has = true; continue; }
    if (/\s/.test(c)) { if (has || cur) out.push(cur); cur = ''; has = false; continue; }
    cur += c;
    has = true;
  }
  if (has || cur) out.push(cur);
  return out;
}

// Wrappers that just run the next word as a command.
const PASSTHROUGH = new Set(['sudo', 'command', 'builtin', 'exec', 'nohup', 'time', 'nice', 'env', 'xargs', 'doas', 'caffeinate']);
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish']);

/** Strip env assignments and wrapper commands; returns { cmd, args, sudo } */
export function unwrap(words) {
  let i = 0;
  let sudo = false;
  while (i < words.length) {
    const w = words[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) { i++; continue; }
    const base = w.split('/').pop();
    if (PASSTHROUGH.has(base)) {
      if (base === 'sudo' || base === 'doas') sudo = true;
      i++;
      // skip wrapper flags (e.g. `env -i`, `nice -n 10`, `xargs -0`)
      while (i < words.length && words[i].startsWith('-')) {
        if (['-n', '-u', '-g', '-I'].includes(words[i])) i++;
        i++;
      }
      continue;
    }
    break;
  }
  const cmd = (words[i] ?? '').split('/').pop();
  return { cmd, args: words.slice(i + 1), sudo };
}

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

const PROTECTED_BRANCH = /^(main|master|develop|development|production|prod|staging|release([/-].*)?|hotfix\/.*)$/;
const GIT_GLOBAL_OPTS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path']);

function gitSubcommand(args) {
  let i = 0;
  while (i < args.length && args[i].startsWith('-')) {
    const a = args[i];
    if (GIT_GLOBAL_OPTS_WITH_VALUE.has(a)) i += 2;
    else i += 1;
  }
  return { sub: args[i] ?? '', rest: args.slice(i + 1) };
}

const has = (rest, ...flags) => rest.some((a) => flags.includes(a) || flags.some((f) => f.startsWith('--') && a.startsWith(f + '=')));
/** short-flag cluster check: has short flag letter in e.g. -fd, -xdf */
const hasShort = (rest, letter) => rest.some((a) => /^-[A-Za-z]+$/.test(a) && a.slice(1).includes(letter));

function checkGit(rest0) {
  const { sub, rest } = gitSubcommand(rest0);
  const positional = rest.filter((a) => !a.startsWith('-'));

  switch (sub) {
    case 'push': {
      if (has(rest, '--force', '--force-with-lease', '--force-if-includes') || hasShort(rest, 'f'))
        return deny('Force push rewrites remote history. Push normally, or let a human force-push.');
      if (positional.some((p) => p.startsWith('+')))
        return deny('"+refspec" is a force push.');
      if (has(rest, '--delete', '--prune') || hasShort(rest, 'd') || positional.some((p) => p.startsWith(':')))
        return deny('Deleting remote branches/tags is not allowed for the AI.');
      if (has(rest, '--mirror', '--all'))
        return deny('git push --mirror/--all can overwrite every remote ref.');
      if (has(rest, '--no-verify')) return deny('--no-verify skips the pre-push hooks.');
      // refspecs after the remote name: e.g. `origin main`, `origin HEAD:main`
      const targets = positional.slice(1).map((p) => p.split(':').pop().replace(/^refs\/heads\//, ''));
      if (targets.some((t) => PROTECTED_BRANCH.test(t)))
        return deny('Direct push to a protected branch. Push a feature branch and open a PR.');
      if (has(rest, '--tags')) return ask('Pushing all tags can trigger releases.');
      return ask('git push publishes code to the remote.');
    }
    case 'reset':
      if (has(rest, '--hard', '--merge', '--keep')) return deny('git reset --hard discards uncommitted work irreversibly. Use git stash.');
      return ok();
    case 'clean':
      if (has(rest, '--force') || hasShort(rest, 'f')) return deny('git clean -f permanently deletes untracked files.');
      return ok();
    case 'checkout':
      if (rest.includes('--') || positional.includes('.') || has(rest, '--force') || hasShort(rest, 'f'))
        return deny('This checkout form discards local changes. Use git stash, or ask the human.');
      if (hasShort(rest, 'B')) return ask('checkout -B resets an existing branch.');
      return ok();
    case 'switch':
      if (has(rest, '--discard-changes', '--force') || hasShort(rest, 'f')) return deny('switch --discard-changes/--force loses local work.');
      if (hasShort(rest, 'C') || has(rest, '--force-create')) return ask('switch -C resets an existing branch.');
      return ok();
    case 'restore':
      if (has(rest, '--staged') && !has(rest, '--worktree') && !hasShort(rest, 'W')) return ok(); // unstage only: safe
      return deny('git restore discards working-tree changes. Use git stash, or ask the human.');
    case 'branch':
      if (hasShort(rest, 'D') || (has(rest, '--delete') && has(rest, '--force')) || (hasShort(rest, 'd') && hasShort(rest, 'f')))
        return deny('Force-deleting a branch can lose unmerged commits.');
      if (has(rest, '--delete') || hasShort(rest, 'd')) return ask('Deleting a branch.');
      if (hasShort(rest, 'M') || has(rest, '--force') || hasShort(rest, 'f')) return deny('Forced branch rename/reset can overwrite a branch.');
      return ok();
    case 'rebase':
      if (has(rest, '--abort', '--quit')) return ok();
      return deny('Rebase rewrites history. A human should run rebases.');
    case 'commit':
      if (has(rest, '--no-verify') || hasShort(rest, 'n')) return deny('--no-verify skips pre-commit hooks (lint, tests, secret scan). Fix the failure instead.');
      if (has(rest, '--amend')) return ask('--amend rewrites the last commit (dangerous if it is already pushed).');
      return ok();
    case 'merge':
      if (has(rest, '--abort')) return ok();
      return ask('Merging branches.');
    case 'stash':
      if (['drop', 'clear'].includes(positional[0])) return deny('Dropping stashes loses work permanently.');
      return ok();
    case 'tag':
      if (has(rest, '--delete') || hasShort(rest, 'd')) return deny('Deleting tags is not allowed for the AI.');
      if (has(rest, '--force') || hasShort(rest, 'f')) return deny('Force-moving a tag rewrites a release pointer.');
      return ok();
    case 'filter-branch':
    case 'filter-repo':
    case 'replace':
      return deny(`git ${sub} rewrites history.`);
    case 'update-ref':
      if (has(rest, '--stdin') || hasShort(rest, 'd')) return deny('Low-level ref deletion/rewrite.');
      return ask('git update-ref moves refs directly.');
    case 'reflog':
      if (['expire', 'delete'].includes(positional[0])) return deny('Expiring the reflog removes your recovery net.');
      return ok();
    case 'gc':
      if (rest.some((a) => a.startsWith('--prune'))) return deny('git gc --prune can permanently drop unreachable commits.');
      return ok();
    case 'prune':
      return deny('git prune permanently drops unreachable objects.');
    case 'worktree':
      if (positional[0] === 'remove' && (has(rest, '--force') || hasShort(rest, 'f'))) return deny('Force-removing a worktree deletes its uncommitted changes.');
      return ok();
    case 'submodule':
      if (positional[0] === 'deinit' && (has(rest, '--force', '--all') || hasShort(rest, 'f'))) return deny('Forced submodule deinit discards local changes.');
      return ok();
    case 'config':
      if (has(rest, '--global', '--system')) return deny('Changing global/system git config is not allowed for the AI.');
      if (positional.some((p) => /^core\.hookspath$/i.test(p))) return deny('Changing core.hooksPath disables repo hooks.');
      if (positional.length >= 2 || has(rest, '--unset', '--unset-all', '--add', '--replace-all')) return ask('Changing repo git config.');
      return ok();
    case 'remote':
      if (['add', 'remove', 'rm', 'set-url', 'rename', 'prune'].includes(positional[0])) return ask(`git remote ${positional[0]} changes where code goes.`);
      return ok();
    case 'cherry-pick':
    case 'revert':
    case 'am':
      return ask(`git ${sub} creates commits from other history.`);
    default:
      return ok();
  }
}

function checkGh(rest) {
  const [area, action] = rest.filter((a) => !a.startsWith('-'));
  if (['repo', 'release'].includes(area) && action === 'delete') return deny(`gh ${area} delete is irreversible.`);
  if (area === 'repo' && ['edit', 'rename', 'archive'].includes(action)) return deny('Changing repository settings is not allowed for the AI.');
  if (area === 'secret' || area === 'variable') return deny('Managing GitHub secrets/variables is not allowed for the AI.');
  if (area === 'api' && rest.some((a) => /^(-X|--method)$/.test(a) || /^--method=/.test(a) || /^-X(DELETE|PUT|PATCH|POST)$/i.test(a)))
    return ask('gh api with a write method.');
  if (area === 'pr' && ['merge', 'close'].includes(action)) return ask(`gh pr ${action}.`);
  if (area === 'workflow' && action === 'run') return ask('Triggering a CI workflow.');
  return ok();
}

const ENV_FILE = /(^|\/)\.env(\.[\w.-]+)?$/;
const ENV_SAFE = /\.(example|sample|template|dist|defaults)$/;
const READERS = new Set(['cat', 'less', 'more', 'head', 'tail', 'bat', 'grep', 'rg', 'egrep', 'awk', 'sed', 'strings', 'xxd', 'od', 'hexdump', 'source', '.', 'cp', 'scp', 'curl', 'base64', 'openssl', 'diff', 'nl', 'sort', 'uniq', 'cut', 'tr', 'jq', 'yq', 'node', 'python', 'python3']);

function checkGeneric(cmd, args, sudo, segment) {
  if (sudo) return deny('sudo is not allowed for the AI.');

  // secrets
  const secretArg = args.find((a) => (ENV_FILE.test(a) && !ENV_SAFE.test(a)) || /\.(pem|key|p12|pfx)$/.test(a) || /(^|\/)id_(rsa|ed25519|ecdsa)$/.test(a));
  if (secretArg && READERS.has(cmd)) return deny(`Reading secret file "${secretArg}" is blocked. Ask the human for the specific non-secret value you need.`);
  if (/<\s*\S*\.env(\.[\w.-]+)?\b/.test(segment) && !ENV_SAFE.test(segment)) return deny('Reading .env via redirection is blocked.');
  if (cmd === 'printenv' || (cmd === 'env' && args.length === 0) || (cmd === 'export' && (args.length === 0 || args.includes('-p'))))
    return deny('Dumping environment variables can leak secrets.');

  // guardrail self-protection
  if (/\.claude\/(settings(\.local)?\.json|hooks\/)/.test(segment) &&
      (/(^|\s)(rm|mv|cp|tee|chmod|chown|truncate|ln|dd|install)\s/.test(' ' + segment) || /\s-i(\s|$|\.)/.test(segment) || /[^2&]>\s*\S*\.claude\//.test(segment)))
    return deny('Modifying the Claude guardrails (.claude/settings, .claude/hooks) is reserved for the human.');

  // filesystem destruction
  if (cmd === 'rm') {
    const recursive = has(args, '--recursive') || hasShort(args, 'r') || hasShort(args, 'R');
    const targets = args.filter((a) => !a.startsWith('-'));
    const dangerous = targets.some((t) => /^(\/|\/\*|~|~\/|~\/\*|\$HOME\/?|\.|\.\/|\.\.|\.\.\/|\*|\.git\/?|\/(etc|usr|var|bin|sbin|lib|opt|System|Users|home)(\/.*)?)$/.test(t));
    if (recursive && dangerous) return deny(`rm -r on "${targets.join(' ')}" is catastrophic.`);
    if (has(args, '--no-preserve-root')) return deny('rm --no-preserve-root.');
    const BUILD_DIRS = /^(\.\/)?(node_modules|dist|build|coverage|out|tmp|\.next|\.turbo|\.cache|\.nyc_output)\/?$/;
    if (recursive && targets.length > 0 && targets.every((t) => BUILD_DIRS.test(t))) return ok();
    if (recursive) return ask(`Recursive delete: ${targets.join(' ')}`);
    return ok();
  }
  if (['mkfs', 'fdisk', 'diskutil', 'shred', 'wipefs'].includes(cmd) || cmd.startsWith('mkfs.')) return deny(`${cmd} can destroy disks/data.`);
  if (cmd === 'dd' && args.some((a) => /^of=\/dev\//.test(a))) return deny('dd to a device.');
  if (cmd === 'chmod' && (hasShort(args, 'R') || has(args, '--recursive')) && args.some((a) => /^(0?777|a\+rwx)$/.test(a))) return deny('chmod -R 777.');
  if (cmd === 'find' && args.includes('-delete')) return ask('find -delete removes files.');

  // remote code execution: curl|sh is detected at command level (see below)
  if (['npm', 'pnpm', 'yarn', 'bun'].includes(cmd) && ['publish', 'unpublish', 'deprecate', 'owner', 'token', 'adduser', 'login'].includes(args[0]))
    return deny(`${cmd} ${args[0]} affects the public registry/account.`);
  if (cmd === 'npm' && args[0] === 'version') return ask('npm version creates a commit + tag.');

  // databases
  const lowerSeg = segment.toLowerCase();
  const isDbCli = ['psql', 'mongosh', 'mongo', 'mysql', 'pg_dump', 'pg_restore', 'dropdb', 'redis-cli', 'mongorestore'].includes(cmd);
  if (cmd === 'dropdb') return deny('dropdb deletes a database.');
  if (cmd === 'mongorestore' && args.includes('--drop')) return deny('mongorestore --drop overwrites collections.');
  if (cmd === 'pg_restore' && (args.includes('--clean') || hasShort(args, 'c'))) return deny('pg_restore --clean drops objects first.');
  if (cmd === 'redis-cli' && /\bflush(all|db)\b/.test(lowerSeg)) return deny('Redis FLUSHALL/FLUSHDB.');
  if (isDbCli && /\b(drop\s+(database|schema|table|index|collection)|truncate\b|delete\s+from\s+\w+\s*(;|$|"|')|alter\s+table\s+\S+\s+drop\b)/.test(lowerSeg))
    return deny('Destructive SQL from the shell. Write a reviewed migration instead.');
  if (isDbCli && /(dropdatabase\s*\(|\.drop\s*\(|deletemany\s*\(\s*\{\s*\}\s*\)|remove\s*\(\s*\{\s*\}\s*\))/.test(lowerSeg))
    return deny('Destructive MongoDB command from the shell.');
  if (isDbCli && /(prod|production|live)/.test(lowerSeg)) return ask('This looks like a production database connection.');

  // ORM / migration tools: destructive resets
  const full = [cmd, ...args].join(' ');
  if (/\bprisma\s+migrate\s+reset\b/.test(full) || /\bprisma\s+db\s+push\b.*--force-reset/.test(full) || /--accept-data-loss/.test(full))
    return deny('Prisma reset/data-loss command.');
  if (/\b(typeorm|typeorm-ts-node-commonjs|typeorm-ts-node-esm)\s+(schema:drop|schema:sync)\b/.test(full)) return deny('TypeORM schema drop/sync.');
  if (/\bsequelize(-cli)?\s+db:(drop|migrate:undo:all|seed:undo:all)\b/.test(full)) return deny('Sequelize destructive command.');
  if (/\bknex\s+migrate:(rollback\s+.*--all|down)\b/.test(full)) return ask('Knex rollback.');
  if (/\bmigrate(:|\s)(rollback|down|undo|reset|fresh)\b/.test(full)) return ask('Migration rollback.');

  // infra
  if (cmd === 'terraform' && ['destroy', 'apply', 'import', 'state'].includes(args[0])) return deny(`terraform ${args[0]} changes real infrastructure.`);
  if (cmd === 'kubectl' && ['delete', 'apply', 'replace', 'patch', 'scale', 'drain', 'cordon', 'rollout', 'edit', 'set'].includes(args[0])) return deny(`kubectl ${args[0]} changes a live cluster.`);
  if (cmd === 'helm' && ['install', 'upgrade', 'uninstall', 'delete', 'rollback'].includes(args[0])) return deny(`helm ${args[0]} changes a live cluster.`);
  if (cmd === 'docker' && (args[0] === 'system' || args[0] === 'volume') && args[1] === 'prune') return ask(`docker ${args[0]} prune deletes data.`);
  if (cmd === 'aws' && args.some((a) => /^(delete|terminate|remove|rb|rm|put-bucket-policy)/.test(a))) return deny('Destructive AWS CLI call.');

  return ok();
}

function ok() { return { decision: 'allow' }; }
function ask(reason) { return { decision: 'ask', reason }; }
function deny(reason) { return { decision: 'deny', reason }; }

/** Evaluate a full command line. Most restrictive decision wins. */
export function evaluate(command, depth = 0) {
  const results = [];

  // curl/wget piped into a shell or interpreter
  if (/\b(curl|wget|fetch)\b[^|]*\|\s*(sudo\s+)?(sh|bash|zsh|node|python3?|perl|ruby)\b/.test(command))
    results.push(deny('Piping a downloaded script into an interpreter. Download, review, then run.'));

  for (const segment of splitSegments(command)) {
    const words = tokenize(segment);
    const { cmd, args, sudo } = unwrap(words);
    if (!cmd) continue;

    if ((SHELLS.has(cmd) && args.includes('-c')) || cmd === 'eval') {
      const body = cmd === 'eval' ? args.join(' ') : args[args.indexOf('-c') + 1] ?? '';
      if (depth < 3) results.push(evaluate(body, depth + 1));
      continue;
    }
    if (cmd === 'git') results.push(checkGit(args));
    else if (cmd === 'gh') results.push(checkGh(args));
    results.push(checkGeneric(cmd, args, sudo, segment));
  }

  return results.find((r) => r.decision === 'deny') ?? results.find((r) => r.decision === 'ask') ?? ok();
}

// ---------------------------------------------------------------------------
// Hook entry point
// ---------------------------------------------------------------------------

function main() {
  let payload;
  try {
    payload = JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    process.exit(0); // never break the session on malformed input
  }
  const command = payload?.tool_input?.command;
  if (payload?.tool_name !== 'Bash' || typeof command !== 'string') process.exit(0);

  const result = evaluate(command);
  if (result.decision === 'deny') {
    process.stderr.write(`BLOCKED by .claude/hooks/guard-bash.mjs: ${result.reason}\nDo not try to work around this block. Explain to the user what you wanted to do and let them run it.\n`);
    process.exit(2);
  }
  if (result.decision === 'ask') {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `guard-bash: ${result.reason}`,
      },
    }));
  }
  process.exit(0);
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('guard-bash.mjs')) main();
