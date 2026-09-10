#!/usr/bin/env bash
# schedule-cron.sh — set up a daily crontab entry for AI Job Scout
# =================================================================
# Usage:
#   bash scripts/schedule-cron.sh
#
# What it does:
#   1. Reads the desired daily time from config.yaml (schedule.daily_time)
#   2. Adds (or refreshes) a crontab entry that runs the scraper daily
#   3. Logs go to data/job_scrape.log
#
# To REMOVE the scheduled task later:
#   crontab -e
#   # delete the line that mentions "run.py"
# =================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$SCRIPT_DIR"

# --- Read time from config.yaml ---
DAILY_TIME=$(python3 -c "
import yaml
with open('config.yaml') as f:
    c = yaml.safe_load(f)
print(c.get('schedule', {}).get('daily_time', '08:00'))
")

# Parse HH:MM (24h)
HOUR=$(echo "$DAILY_TIME" | cut -d: -f1)
MINUTE=$(echo "$DAILY_TIME" | cut -d: -f2)

if ! [[ "$HOUR" =~ ^[0-9]+$ ]] || ! [[ "$MINUTE" =~ ^[0-9]+$ ]]; then
    echo "❌ Invalid time '$DAILY_TIME' in config.yaml. Use 24h HH:MM format (e.g. 08:00)."
    exit 1
fi

# --- Detect venv python ---
if [ -f ".venv/bin/python" ]; then
    PYTHON_BIN="$SCRIPT_DIR/.venv/bin/python"
else
    PYTHON_BIN="$(which python3)"
    echo "⚠ No .venv found. Using system python3: $PYTHON_BIN"
    echo "  Run install.sh first to create the virtualenv."
fi

CRON_CMD="$PYTHON_BIN $SCRIPT_DIR/run.py >> $SCRIPT_DIR/data/job_scrape.log 2>&1"
CRON_LINE="$MINUTE $HOUR * * * $CRON_CMD"

echo "=== AI Job Scout — crontab scheduler ==="
echo ""
echo "Configured daily time: $DAILY_TIME (your local timezone)"
echo "Cron expression:       $MINUTE $HOUR * * *"
echo "Working dir:           $SCRIPT_DIR"
echo "Python:                $PYTHON_BIN"
echo ""
echo "Cron entry to add:"
echo "  $CRON_LINE"
echo ""

# --- Remove any existing entries for this project ---
MARKER="# ai-job-scout"
EXISTING=$(crontab -l 2>/dev/null | grep -v "$MARKER" || true)

# --- Add the new entry ---
(echo "$EXISTING"; echo "$MARKER — daily $DAILY_TIME local time"; echo "$CRON_LINE # $MARKER") | crontab -

echo "✅ Crontab updated. The scraper will run daily at $DAILY_TIME."
echo ""
echo "To verify:        crontab -l | grep ai-job-scout"
echo "To edit later:    crontab -e"
echo "To run now:       python run.py"
echo "Logs at:          $SCRIPT_DIR/data/job_scrape.log"
echo ""
echo "First scheduled run: tomorrow at $DAILY_TIME."
