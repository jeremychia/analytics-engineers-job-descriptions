#!/bin/bash
# usage: before_after.sh NAME PAGE SELECTOR [NTH] [BEFORE_SELECTOR] -> .pr-work/shots/NAME-{before,after}-{1280,390}.png
# the before shots come from main, the after shots from the working tree; BEFORE_SELECTOR is for an element main does not have yet
set -euo pipefail
source "$(dirname "$0")/common.sh"
NAME=$1; PAGE=$2; SELECTOR=$3; NTH=${4:-0}; BEFORE_SELECTOR=${5:-$SELECTOR}
MAIN=$WORK/main
[ -d "$MAIN" ] || git -C "$REPO" worktree add -q --detach "$MAIN" main
git -C "$MAIN" checkout -q --detach main
(cd "$MAIN" && python3 scripts/build_site.py >/dev/null)
(cd "$REPO" && python3 scripts/build_site.py >/dev/null)
for width in 1280 390; do
  "$PYTHON" "$TOOLS/shot.py" "$PAGE" "$BEFORE_SELECTOR" "$SHOTS/$NAME-before-$width.png" "$width" "$NTH" --dist "$MAIN/site/dist"
  "$PYTHON" "$TOOLS/shot.py" "$PAGE" "$SELECTOR" "$SHOTS/$NAME-after-$width.png" "$width" "$NTH"
done
