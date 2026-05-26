# VPS Cron Setup for Dirigo Report

## Quick Setup

SSH into your VPS and run:

```bash
# SSH to VPS (replace with your VPS IP)
ssh root@your-vps-ip

# Navigate to project
cd /var/www/dirigo

# Create logs directory
mkdir -p logs/hourly-updates

# Install cron job
(crontab -l 2>/dev/null; echo "0 * * * * cd /var/www/dirigo && npm run update:live >> logs/hourly-updates/cron.log 2>&1") | crontab -

# Verify cron job
crontab -l

# Test manually once
npm run update:live
```

## Verify It's Working

```bash
# Check logs
tail -f logs/hourly-updates/cron.log

# Check current.json was updated
stat content/generated/current.json

# Check last update time
cat logs/last-update.txt
```

## Monitor Cron

```bash
# View cron logs
tail -100 /var/log/syslog | grep CRON

# Check if cron daemon is running
systemctl status cron
```

## Troubleshooting

If updates don't run:
1. Check cron is running: `systemctl status cron`
2. Check cron logs: `tail -f /var/log/syslog | grep CRON`
3. Test manually: `cd /var/www/dirigo && npm run update:live`
4. Check npm is installed: `which npm`
5. Check node is installed: `which node`

## Benefits Over Mac Mini

✅ Reliable cron (no launchd issues)
✅ No HTTP timeout problems
✅ Runs 24/7 (no sleep mode)
✅ Isolated from development machine
✅ Easy to monitor and debug
✅ Scalable for more frequent updates

## Disable Mac Mini LaunchAgent

Once VPS cron is working, disable the Mac Mini LaunchAgent:

```bash
launchctl unload ~/Library/LaunchAgents/com.dirigo.report.hourly-update.plist
```

Or remove it entirely:

```bash
rm ~/Library/LaunchAgents/com.dirigo.report.hourly-update.plist
launchctl remove com.dirigo.report.hourly-update
```
