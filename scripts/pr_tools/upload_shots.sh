#!/bin/bash
# usage: upload_shots.sh FOLDER NAME... -> copies .pr-work/shots/NAME-*.png to FOLDER/ on the pr-shots branch and pushes
set -euo pipefail
source "$(dirname "$0")/common.sh"
FOLDER=$1; shift
BRANCH_CHECKOUT=$WORK/pr-shots
[ -d "$BRANCH_CHECKOUT" ] || git -C "$REPO" worktree add -q "$BRANCH_CHECKOUT" pr-shots
cd "$BRANCH_CHECKOUT" && git pull -q && mkdir -p "$FOLDER"
for name in "$@"; do cp "$SHOTS/$name"-*.png "$FOLDER/"; done
git add "$FOLDER" && git commit -q -m "chore: screenshots for $FOLDER" && git push -q
