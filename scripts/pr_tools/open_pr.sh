#!/bin/bash
# usage: open_pr.sh [--merge] NUM "TITLE" BODYFILE NAME:LABEL... -> commit site and scripts, push, upload the shots, open the PR with their tables
# NUM names the screenshot folder and should be the number the PR will get; --merge also merges it and returns to main
set -euo pipefail
source "$(dirname "$0")/common.sh"
MERGE=false; [ "${1:-}" = --merge ] && { MERGE=true; shift; }
NUM=$1; TITLE=$2; BODY=$3; shift 3
cd "$REPO"
BRANCH=$(git branch --show-current); [ "$BRANCH" != main ] || { echo "on main: branch first"; exit 1; }
git add -A site scripts .gitignore && git commit -q -m "$TITLE"
git push -q -u origin "$BRANCH"
NAMES=(); for pair in "$@"; do NAMES+=("${pair%%:*}"); done
[ ${#NAMES[@]} -eq 0 ] || bash "$TOOLS/upload_shots.sh" "pr$NUM" "${NAMES[@]}"
{ cat "$BODY"; for pair in "$@"; do echo; bash "$TOOLS/shot_table.sh" "pr$NUM" "${pair%%:*}" "${pair#*:}"; done; } > "$WORK/body$NUM.md"
gh pr create --title "$TITLE" --body-file "$WORK/body$NUM.md" --base main
if $MERGE; then
  gh pr merge --merge --delete-branch >/dev/null
  git checkout -q main && git pull -q && git log --oneline -1
fi
