# VPS Cron Setup Instructions

## Quick Start

**Choose one of these methods:**

### Method 1: Copy-Paste Commands (Fastest)

SSH into your VPS and paste this entire block:

```bash
cd /var/www/dirigo && \
mkdir -p logs/hourly-updates && \
(crontab -l 2>/dev/null; echo "0 * * * * /usr/bin/npm run update:live >> logs/hourly-updates/cron.log 2>&1") | crontab - && \
echo "✓ Cron installed" && \
crontab -l
```

### Method 2: Run Setup Script

```bash
# Copy setup script to VPS
scp setup-vps-cron.sh root@your-vps-ip:/root/

# SSH to VPS and run it
ssh root@your-vps-ip
bash /root/setup-vps-cron.sh
```

## Verify It's Working

```bash
# Check cron is installed
crontab -l

# Test manually
npm run update:live

# Check logs after next hour
tail -f logs/hourly-updates/cron.log

# Monitor syslog for cron runs
tail -f /var/log/syslog | grep CRON
```

## Troubleshooting

### npm not found
```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs
```

### Cron not running
```bash
# Check cron service
systemctl status cron

# Start cron if needed
systemctl start cron
```

### Permission errors
```bash
# Make sure project is writable
cd /var/www/dirigo
chown -R www-data:www-data .
```

## Check It's Live

```bash
# Check last update time
cat content/generated/current.json | grep editionTime

# Should show recent timestamp (within last hour)
```

## Mac Mini Cleanup

Once VPS cron is confirmed working:

```bash
# On Mac Mini, remove LaunchAgent
launchctl remove com.dirigo.report.hourly-update 2>/dev/null
rm ~/Library/LaunchAgents/com.dirigo.report.hourly-update.plist 2>/dev/null
echo "✓ Mac Mini LaunchAgent removed"
```
