#!/bin/bash
# Dirigo Report Hourly Update Script
# This script runs the live update pipeline
# Intended to be called from cron every hour

set -e

# Change to project directory
cd /Users/michaelhussey/code/dirigo

# Log file with timestamp
LOG_DIR="/Users/michaelhussey/code/dirigo/logs/hourly-updates"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/update-$(date +%Y%m%d-%H%M%S).log"

# Run the update pipeline
echo "=== Dirigo Report Hourly Update ===" | tee -a "$LOG_FILE"
echo "Started: $(date -Iseconds)" | tee -a "$LOG_FILE"

if /opt/homebrew/opt/node@22/bin/npm run update:live >> "$LOG_FILE" 2>&1; then
    echo "SUCCESS: Update completed at $(date -Iseconds)" | tee -a "$LOG_FILE"
    exit 0
else
    echo "FAILED: Update failed at $(date -Iseconds)" | tee -a "$LOG_FILE"
    exit 1
fi
