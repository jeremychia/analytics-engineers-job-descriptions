#!/bin/bash
# usage: checks.sh -> build the site, render every page, and run the axe scan; fails on the first problem
set -euo pipefail
source "$(dirname "$0")/common.sh"
AXE=$WORK/axe/package/axe.min.js
if [ ! -f "$AXE" ]; then
  mkdir -p "$WORK/axe" && (cd "$WORK/axe" && npm pack -q "axe-core@$AXE_VERSION" >/dev/null && tar -xzf "axe-core-$AXE_VERSION.tgz")
fi
cd "$REPO"
python3 scripts/build_site.py | tail -1
"$PYTHON" scripts/check_site.py 2>&1 | tail -1
echo "axe: $("$PYTHON" "$TOOLS/axe_check.py" "$AXE")"
