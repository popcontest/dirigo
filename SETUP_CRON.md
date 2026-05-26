# Dirigo Report - Hourly Update Cron Job Setup

## Quick Setup Instructions

The automated cron installation is having persistence issues on your system. Please set up the cron job manually:

### Option 1: Using crontab -e (Recommended)

1. Run: `crontab -e`
2. Add this line at the bottom:
   ```
   0 * * * * /opt/homebrew/opt/node@22/bin/npm run update:live >> /Users/michaelhussey/code/dirigo/logs/hourly-updates/cron.log 2>&1
   ```
3. Save and exit

### Option 2: Using the hourly-update.sh script

1. Run: `crontab -e`
2. Add this line at the bottom:
   ```
   0 * * * * /Users/michaelhussey/code/dirigo/scripts/hourly-update.sh
   ```
3. Save and exit

## Verify Cron Job is Running

Check if cron is working:
```bash
# View current crontab
crontab -l

# Check cron logs
tail -f /Users/michaelhussey/code/dirigo/logs/hourly-updates/cron.log

# Check if cron process is running
ps aux | grep cron
```

## Manual Testing

Test the update pipeline manually:
```bash
cd /Users/michaelhussey/code/dirigo
npm run update:live
```

## Troubleshooting

If cron doesn't run:
1. Check cron is enabled: `sudo launchctl list | grep cron`
2. Check system logs: `log show --predicate 'process == "cron"' --last 1h`
3. Verify npm path: `which npm`
4. Test script manually first

## What This Does

- Runs `npm run update:live` every hour at minute 0
- Fetches 500+ stories from Maine sources
- Filters for Maine relevance (now 50+ score threshold)
- Excludes stories older than 30 days
- Publishes to current.json
- Logs output to hourly-updates/cron.log
