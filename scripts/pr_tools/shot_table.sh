#!/bin/bash
# usage: shot_table.sh FOLDER NAME [LABEL] -> markdown before/after table of NAME's shots in FOLDER on the pr-shots branch
set -euo pipefail
source "$(dirname "$0")/common.sh"
SLUG=$(gh repo view --json nameWithOwner -q .nameWithOwner)
BASE=https://raw.githubusercontent.com/$SLUG/pr-shots/$1; NAME=$2; LABEL=${3:+$3, }
echo "| | 1280px | 390px |"; echo "|---|---|---|"
for state in before after; do
  echo "| $LABEL$state | <img src=\"$BASE/$NAME-$state-1280.png\" width=\"480\"> | <img src=\"$BASE/$NAME-$state-390.png\" width=\"200\"> |"
done
