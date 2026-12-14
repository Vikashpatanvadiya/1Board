#!/usr/bin/env bash
# Runs the collectors on a loop. Useful on a laptop or a small VPS when you are
# not deploying the Vercel crons.
#
#   ./scripts/collect-loop.sh            # every 15 minutes
#   INTERVAL=600 ./scripts/collect-loop.sh survival
#
# The survival study is longitudinal: 7d and 30d survival can only be reported
# for pools that were already being watched 7 and 30 days earlier. Start it early.
set -euo pipefail
cd "$(dirname "$0")/.."

INTERVAL="${INTERVAL:-900}"
JOBS=("$@")

echo "collector loop: every ${INTERVAL}s, jobs: ${JOBS[*]:-all}"
while true; do
  printf '\n[%s] collecting\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  npm run --silent collect -- "${JOBS[@]:-}" || echo "run failed, continuing"
  sleep "$INTERVAL"
done
