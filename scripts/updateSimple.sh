#!/bin/bash
# Simple hourly update script - continues even if individual stages fail
cd /Users/michaelhussey/code/dirigo

LOG_FILE="/Users/michaelhussey/code/dirigo/logs/hourly-updates/update-$(date +%Y%m%d-%H%M%S).log"
mkdir -p /Users/michaelhussey/code/dirigo/logs/hourly-updates

echo "=== Dirigo Report Hourly Update ===" | tee -a "$LOG_FILE"
echo "Started: $(date -Iseconds)" | tee -a "$LOG_FILE"

# Use tsx directly from node_modules
TSX="/opt/homebrew/opt/node@22/bin/node /Users/michaelhussey/code/dirigo/node_modules/.bin/tsx"

# Run all stages, don't exit on errors
$TSX scripts/fetchSources.ts >> "$LOG_FILE" 2>&1
echo "✓ Stage 1 (Fetch) complete" | tee -a "$LOG_FILE"

$TSX scripts/normalizeItems.ts >> "$LOG_FILE" 2>&1
echo "✓ Stage 2 (Normalize) complete" | tee -a "$LOG_FILE"

$TSX scripts/dedupeItems.ts >> "$LOG_FILE" 2>&1
echo "✓ Stage 3 (Dedupe) complete" | tee -a "$LOG_FILE"

$TSX scripts/filterMaineRelevantStories.ts >> "$LOG_FILE" 2>&1
echo "✓ Stage 4 (Filter Maine) complete" | tee -a "$LOG_FILE"

$TSX scripts/publishLive.ts >> "$LOG_FILE" 2>&1
echo "✓ Stage 5 (Publish) complete" | tee -a "$LOG_FILE"

$TSX scripts/generateHomepage.ts >> "$LOG_FILE" 2>&1
echo "✓ Stage 6 (Generate Homepage) complete" | tee -a "$LOG_FILE"

echo "=== Update Complete ===" | tee -a "$LOG_FILE"
echo "Finished: $(date -Iseconds)" | tee -a "$LOG_FILE"

# Update edition time marker
echo "Last update: $(date -Iseconds)" > /Users/michaelhussey/code/dirigo/logs/last-update.txt

exit 0
