#!/usr/bin/env bash
set -euo pipefail

BASE_DIR="/Users/squarebowl/Code/VIBE_CODING/new-project-11-feb"
PY="$BASE_DIR/.venv/bin/python"

# If SSL verification fails on this machine, keep ASNB_INSECURE=1.
# Remove it once your certificates are fixed.
export ASNB_INSECURE=1

"$PY" "$BASE_DIR/scrape_asnb_nav.py"
