#!/bin/bash
# Ralph loop for phase: Phase C - Handlers
# Usage: ./ralph-loop.sh [max_iterations]
set -e

MAX_ITERATIONS=${1:-20}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Starting Ralph loop — Phase C - Handlers"
echo "Max iterations: $MAX_ITERATIONS"

for i in $(seq 1 $MAX_ITERATIONS); do
  echo ""
  echo "========================================"
  echo "  Iteration $i of $MAX_ITERATIONS"
  echo "========================================"

  OUTPUT=$(cd "$SCRIPT_DIR" && claude --dangerously-skip-permissions --print < "$SCRIPT_DIR/CLAUDE.md" 2>&1 | tee /dev/stderr) || true

  if echo "$OUTPUT" | grep -q "PHASE_COMPLETE"; then
    echo ""
    echo "Phase C - Handlers complete at iteration $i!"
    exit 0
  fi

  echo "Iteration $i done. Continuing..."
  sleep 2
done

echo ""
echo "Reached max iterations ($MAX_ITERATIONS) without completing all stories."
echo "Check prd.json and progress.txt for status."
exit 1
