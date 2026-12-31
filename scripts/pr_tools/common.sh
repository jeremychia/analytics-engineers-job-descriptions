# shared paths for the pr_tools scripts; everything they write goes under .pr-work, which git ignores
REPO=$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)
TOOLS=$REPO/scripts/pr_tools
WORK=$REPO/.pr-work
SHOTS=$WORK/shots
PYTHON=$REPO/.venv/bin/python
AXE_VERSION=4.14.1
mkdir -p "$SHOTS"
