#!/bin/bash
# Pilot runs: installed models first, then each missing model is pulled and run in turn.
# Rerunning resumes: finished emails are skipped, failed ones retried.
# Usage (from the repo root): .local/research/run-pilot.sh
cd "$(dirname "$0")/../.." || exit 1
LOG=.local/research/runs/laundering/pilot-run.log
mkdir -p "$(dirname "$LOG")"
./dev ollama start >>"$LOG" 2>&1
sleep 2

run() {
  echo "== run $1 $(date)" >>"$LOG"
  ./dev run node --import tsx eval/laundering.ts --corpus .local/research/data/pilot-labelled.jsonl --model "$1" >>"$LOG" 2>&1
}

installed() {
  ./dev ollama list 2>/dev/null | grep -q "^$1"
}

for model in qwen3:4b-instruct-2507-q4_K_M qwen2.5:3b gemma3n:e4b; do
  installed "$model" && run "$model"
done
failed=0
for model in qwen3:1.7b llama3.2:3b qwen3:8b; do
  ./dev ollama start >>"$LOG" 2>&1
  if ! installed "$model"; then
    echo "== pull $model $(date)" >>"$LOG"
    if ! ./dev ollama pull "$model" >>"$LOG" 2>&1; then
      echo "PULL FAILED $model" >>"$LOG"
      failed=1
      continue
    fi
  fi
  run "$model" || { echo "RUN FAILED $model" >>"$LOG"; failed=1; }
done
if [ "$failed" -eq 0 ]; then
  echo "== all done $(date)" >>"$LOG"
else
  echo "== finished with failures $(date)" >>"$LOG"
  exit 1
fi
