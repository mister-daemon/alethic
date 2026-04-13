#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR="${TARGET_DIR:-demo_target}"
FILE_COUNT="${FILE_COUNT:-80}"
DELAY="${DELAY:-0.5}"
CANARY_HIT_INDEX="${CANARY_HIT_INDEX:-7}"
KILL_SWITCH_FLAG="${KILL_SWITCH_FLAG:-.alethic_kill_switch}"
LOG_FILE="${LOG_FILE:-alethic_defense.log}"

echo "== Aletic A/B Demo Runner =="
echo "Target dir      : ${TARGET_DIR}"
echo "Dummy file count: ${FILE_COUNT}"
echo "Delay per file  : ${DELAY}s"
echo

echo "Step 1/5: Preparing baseline dataset..."
python3 prepare_demo_target.py --reset --target-dir "${TARGET_DIR}" --file-count "${FILE_COUNT}"

echo
echo "Step 2/5: Run 1 (WITHOUT agent) starting now..."
python3 fake_ransomware_sim.py \
  --target-dir "${TARGET_DIR}" \
  --delay "${DELAY}" \
  --kill-switch-flag "${KILL_SWITCH_FLAG}" \
  --canary-hit-index "${CANARY_HIT_INDEX}"

echo
read -r -p "Run 1 complete. Press Enter to prepare Run 2 (WITH agent)... " _

echo "Step 3/5: Resetting dataset..."
python3 prepare_demo_target.py --reset --target-dir "${TARGET_DIR}" --file-count "${FILE_COUNT}"
rm -f "${KILL_SWITCH_FLAG}"

echo
echo "Step 4/5: Starting agent in background (safe mode)..."
python3 tarpit_agent.py \
  --safe-mode \
  --honeypot-dir "${TARGET_DIR}" \
  --log-file "${LOG_FILE}" \
  --kill-switch-flag "${KILL_SWITCH_FLAG}" &
AGENT_PID=$!
sleep 1

cleanup() {
  if kill -0 "${AGENT_PID}" 2>/dev/null; then
    kill "${AGENT_PID}" 2>/dev/null || true
  fi
}
trap cleanup EXIT

echo "Step 5/5: Run 2 (WITH agent) starting..."
python3 fake_ransomware_sim.py \
  --target-dir "${TARGET_DIR}" \
  --delay "${DELAY}" \
  --kill-switch-flag "${KILL_SWITCH_FLAG}" \
  --canary-hit-index "${CANARY_HIT_INDEX}"

echo
echo "Demo complete."
echo "- Agent log file   : ${LOG_FILE}"
echo "- Kill switch flag : ${KILL_SWITCH_FLAG}"
