#!/usr/bin/env bash
# Install the Claude Code kit into a project.
#   ./install.sh /path/to/project            # never overwrites existing files
#   ./install.sh /path/to/project --dry-run  # show what would happen
#   ./install.sh /path/to/project --force    # overwrite kit-owned files (.claude/hooks, .claude/skills, docs/ai/RULES.md)
#   ./install.sh --global                    # kit skills into ~/.claude/skills for every project
set -euo pipefail

KIT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="$KIT_DIR/template"

# ./install.sh --global : copy the kit's skills into ~/.claude/skills so they work in every project.
# Replaces only the kit's own skill folders; your other skills are untouched. Re-run after updating the kit.
if [[ "${1:-}" == "--global" ]]; then
  DEST="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills"
  mkdir -p "$DEST"
  for skill in "$SRC/.claude/skills/"*/; do
    name="$(basename "$skill")"
    rm -rf "${DEST:?}/$name"
    cp -R "$skill" "$DEST/$name"
    echo "global  $DEST/$name"
  done
  echo "Done. Kit skills are available in every project. Guardrails, rules and STATUS.md stay per project: run $0 <project>."
  exit 0
fi

TARGET="${1:-}"
MODE="${2:-}"

if [[ -z "$TARGET" || ! -d "$TARGET" ]]; then
  echo "usage: $0 <existing-project-dir> [--dry-run|--force]" >&2
  exit 1
fi
if [[ -n "$MODE" && "$MODE" != "--dry-run" && "$MODE" != "--force" ]]; then
  echo "unknown option: $MODE" >&2
  exit 1
fi
TARGET="$(cd "$TARGET" && pwd)"
if [[ "$TARGET" == "$KIT_DIR"* ]]; then
  echo "refusing to install into the kit itself" >&2
  exit 1
fi
command -v node >/dev/null 2>&1 || { echo "node is required (hooks are Node scripts)" >&2; exit 1; }

# Files the kit owns: safe to refresh with --force. Everything else (CLAUDE.md, STATUS.md, settings.json …) is yours after install.
is_kit_owned() {
  case "$1" in
    .claude/hooks/*|.claude/skills/*|docs/ai/RULES.md) return 0 ;;
    *) return 1 ;;
  esac
}

added=0; skipped=0; updated=0
while IFS= read -r -d '' file; do
  rel="${file#"$SRC"/}"
  dest="$TARGET/$rel"
  if [[ -e "$dest" ]]; then
    if [[ "$MODE" == "--force" ]] && is_kit_owned "$rel"; then
      if ! cmp -s "$file" "$dest"; then
        echo "update  $rel"; updated=$((updated + 1))
        mkdir -p "$(dirname "$dest")"; cp "$file" "$dest"
      fi
    else
      echo "skip    $rel (exists)"; skipped=$((skipped + 1))
    fi
    continue
  fi
  echo "add     $rel"; added=$((added + 1))
  if [[ "$MODE" != "--dry-run" ]]; then
    mkdir -p "$(dirname "$dest")"
    cp "$file" "$dest"
  fi
done < <(find "$SRC" -type f ! -name '.DS_Store' -print0 | sort -z)

if [[ "$MODE" != "--dry-run" ]]; then
  chmod +x "$TARGET/.claude/hooks/"*.mjs 2>/dev/null || true
  mkdir -p "$TARGET/docs/features"

  # Personal/local files must not be committed.
  GI="$TARGET/.gitignore"
  touch "$GI"
  for line in ".claude/settings.local.json" "CLAUDE.local.md" ".env" ".env.*" "!.env.example"; do
    grep -qxF -- "$line" "$GI" || echo "$line" >> "$GI"
  done

  # Sanity-check the guard hook actually runs on this machine (exit 2 = blocked).
  set +e
  echo '{"tool_name":"Bash","tool_input":{"command":"git push --force"}}' | node "$TARGET/.claude/hooks/guard-bash.mjs" >/dev/null 2>&1
  code=$?
  set -e
  if [[ $code -ne 2 ]]; then
    echo "WARNING: guard hook self-test failed (exit $code). Check Node version (>=18)." >&2
  else
    echo "ok      guard hook self-test (git push --force is blocked)"
  fi
fi

echo
echo "Done: $added added, $updated updated, $skipped skipped${MODE:+ ($MODE)}."
cat <<'NEXT'
Next steps (in the project):
  1. Fill in the TODO lines in CLAUDE.md (or run `claude` and ask: "fill the TODOs in CLAUDE.md from this codebase").
  2. Remove from .mcp.json any server you don't use. Then in Claude Code run /mcp and sign in to each.
  3. Optional plugins (inside Claude Code):  /plugin install coderabbit@claude-plugins-official   ·   /plugin install slack
  4. Commit: git add CLAUDE.md .claude docs .mcp.json .gitignore && git commit -m "chore: add Claude Code kit"
  5. Start work with:  /ship-feature <what you want to build>
NEXT
