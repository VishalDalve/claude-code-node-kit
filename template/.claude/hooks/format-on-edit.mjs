#!/usr/bin/env node
/**
 * PostToolUse hook for Edit|Write|MultiEdit.
 * Runs the project's own Prettier (and ESLint --fix if present) on the file Claude just changed.
 * - Uses only binaries from ./node_modules/.bin (never downloads anything).
 * - Never fails the session: any error exits 0.
 * - Reports lint errors that remain back to Claude (exit 2 on PostToolUse = feedback, not a block).
 */
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, extname, relative, isAbsolute } from 'node:path';

const FORMAT_EXT = new Set(['.js', '.cjs', '.mjs', '.jsx', '.ts', '.cts', '.mts', '.tsx', '.json', '.md', '.yml', '.yaml', '.css', '.scss', '.html']);
const LINT_EXT = new Set(['.js', '.cjs', '.mjs', '.jsx', '.ts', '.cts', '.mts', '.tsx']);

try {
  const payload = JSON.parse(readFileSync(0, 'utf8') || '{}');
  const file = payload?.tool_input?.file_path;
  const root = process.env.CLAUDE_PROJECT_DIR || payload?.cwd || process.cwd();
  if (typeof file !== 'string' || !existsSync(file)) process.exit(0);

  const rel = isAbsolute(file) ? relative(root, file) : file;
  if (rel.startsWith('..') || rel.includes('node_modules') || rel.startsWith('dist')) process.exit(0);

  const ext = extname(file).toLowerCase();
  const bin = (name) => join(root, 'node_modules', '.bin', name);
  const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 30_000 });

  if (FORMAT_EXT.has(ext) && existsSync(bin('prettier'))) {
    run(bin('prettier'), ['--write', '--log-level', 'warn', '--ignore-unknown', file]);
  }

  if (LINT_EXT.has(ext) && existsSync(bin('eslint'))) {
    // exit 1 = lint errors remain; exit 2 = config/crash (ignored: formatting is best-effort)
    const r = run(bin('eslint'), ['--fix', '--no-warn-ignored', '--no-color', file]);
    if (r.status === 1 && r.stdout.trim()) {
      process.stderr.write(`ESLint still reports problems in ${rel} after --fix. Fix them before moving on:\n${r.stdout.trim().split('\n').slice(0, 30).join('\n')}\n`);
      process.exit(2);
    }
  }
} catch {
  // formatting is best-effort
}
process.exit(0);
