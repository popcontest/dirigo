# Cron Job Setup Guide

This guide explains how to set up and configure cron jobs for the Dirigo Report automated news pipeline.

## Table of Contents

1. [Overview](#overview)
2. [Cron Configuration](#cron-configuration)
3. [Timezone Setup](#timezone-setup)
4. [Log File Locations](#log-file-locations)
5. [Testing Cron Jobs](#testing-cron-jobs)
6. [Common Issues](#common-issues)
7. [Monitoring](#monitoring)

---

## Overview

The Dirigo Report uses two types of cron jobs:

### Normal Hourly Updates
- **Schedule**: Every hour from 6:00 AM to 10:00 PM (America/New_York)
- **Purpose**: Full pipeline run to update homepage with latest news
- **Script**: `scripts/runHourlyUpdate.ts`
- **Log**: `/var/log/dirigo/hourly.log`

### Emergency Overnight Checks
- **Schedule**: Every 15 minutes from 11:00 PM to 5:00 AM (America/New_York)
- **Purpose**: Check for emergencies (severe weather, evacuations, etc.)
- **Behavior**: Only runs full update if emergency detected
- **Script**: `scripts/emergencyCheck.ts`
- **Log**: `/var/log/dirigo/emergency.log`

---

## Cron Configuration

### Step 1: Install Cron Jobs

1. **Edit the crontab:**
   ```bash
   crontab -e
   ```

2. **Add the cron jobs** (copy from `crontab.txt`):
   ```bash
   # Normal hourly updates: 6:00 AM to 10:00 PM
   0 6-22 * * * cd /path/to/dirigo && npx tsx scripts/runHourlyUpdate.ts >> /var/log/dirigo/hourly.log 2>&1

   # Emergency overnight checks: every 15 minutes from 11 PM to 5 AM
   */15 23-5 * * * cd /path/to/dirigo && npx tsx scripts/emergencyCheck.ts >> /var/log/dirigo/emergency.log 2>&1
   ```

3. **Update paths:**
   - Replace `/path/to/dirigo` with your actual deployment directory
   - Replace `/var/log/dirigo` with your preferred log directory

4. **Save and exit:**
   - Vim: `:wq` then Enter
   - Nano: Ctrl+O then Enter, Ctrl+X

### Step 2: Verify Installation

List installed cron jobs:
```bash
crontab -l
```

Expected output:
```
# Normal hourly updates: 6:00 AM to 10:00 PM
0 6-22 * * * cd /path/to/dirigo && npx tsx scripts/runHourlyUpdate.ts >> /var/log/dirigo/hourly.log 2>&1

# Emergency overnight checks: every 15 minutes from 11 PM to 5 AM
*/15 23-5 * * * cd /path/to/dirigo && npx tsx scripts/emergencyCheck.ts >> /var/log/dirigo/emergency.log 2>&1
```

---

## Timezone Setup

Cron jobs must run in America/New_York timezone to match Maine local time.

### Method 1: System-Wide (Recommended)

Set system timezone:
```bash
sudo timedatectl set-timezone America/New_York
```

Verify:
```bash
timedatectl
```

Expected output:
```
      Local time: Tue 2025-01-14 09:30:00 EST
  Universal time: Tue 2025-01-14 14:30:00 UTC
        Time zone: America/New_York (EST)
```

### Method 2: Crontab-Specific

Add timezone to crontab (if system timezone differs):
```bash
CRON_TZ=America/New_York
```

Place at the top of your crontab file, before any cron jobs.

### Method 3: Per-Job

Specify timezone for individual jobs:
```bash
TZ=America/New_York 0 6-22 * * * cd /path/to/dirigo && npx tsx scripts/runHourlyUpdate.ts
```

---

## Log File Locations

### Create Log Directory

```bash
sudo mkdir -p /var/log/dirigo
sudo chown $USER:$USER /var/log/dirigo
sudo chmod 755 /var/log/dirigo
```

### Log Files

| Log File | Purpose |
|----------|---------|
| `/var/log/dirigo/hourly.log` | Normal hourly update runs |
| `/var/log/dirigo/emergency.log` | Emergency check runs |
| `content/logs/emergency-checks/YYYY-MM-DD/emergency-check-HH-MM.log` | Detailed emergency check results |

### View Logs

**Tail (follow live):**
```bash
tail -f /var/log/dirigo/hourly.log
```

**Last 50 lines:**
```bash
tail -n 50 /var/log/dirigo/hourly.log
```

**Search for errors:**
```bash
grep -i "error" /var/log/dirigo/hourly.log
```

**Emergency check logs:**
```bash
ls -la content/logs/emergency-checks/
cat content/logs/emergency-checks/2025-01-14/emergency-check-0215.log
```

---

## Testing Cron Jobs

### Before Deploying to Production

1. **Create a test crontab** with frequent runs:
   ```bash
   crontab -e
   ```

   Add test jobs (run every 5 minutes):
   ```bash
   # Test: Run every 5 minutes
   */5 * * * * cd /path/to/dirigo && npx tsx scripts/runHourlyUpdate.ts --dry-run >> /var/log/dirigo/test-hourly.log 2>&1

   */5 * * * * cd /path/to/dirigo && npx tsx scripts/emergencyCheck.ts >> /var/log/dirigo/test-emergency.log 2>&1
   ```

2. **Monitor logs:**
   ```bash
   tail -f /var/log/dirigo/test-hourly.log
   tail -f /var/log/dirigo/test-emergency.log
   ```

3. **Verify current.json updates:**
   ```bash
   ls -la content/generated/current.json
   ```

4. **Check for errors:**
   ```bash
   grep -i "error" /var/log/dirigo/test-hourly.log
   ```

5. **Remove test crontab** when satisfied:
   ```bash
   crontab -r
   ```

### Test Emergency Detection

1. **Run emergency check manually:**
   ```bash
   npm run emergency
   ```

2. **Check log output:**
   - Should show "No emergency detected" under normal conditions
   - If emergency detected, should trigger full hourly update

3. **Verify emergency types detected:**
   - Weather warnings (NWS Gray, NWS Caribou)
   - Evacuation notices (Maine.gov)
   - Power outages (not implemented in v1)
   - Police alerts (not implemented in v1)

---

## Common Issues

### Issue 1: Cron Jobs Not Running

**Symptoms:**
- Log files not created
- current.json not updating

**Diagnosis:**
```bash
# Check cron service status
sudo systemctl status cron

# View cron logs
sudo grep CRON /var/log/syslog | tail -20
```

**Solutions:**
1. Ensure cron service is running:
   ```bash
   sudo systemctl start cron
   ```

2. Verify crontab syntax:
   ```bash
   crontab -l
   ```

3. Check file permissions:
   ```bash
   ls -la scripts/runHourlyUpdate.ts
   chmod +x scripts/runHourlyUpdate.ts
   ```

### Issue 2: Wrong Timezone

**Symptoms:**
- Updates running at wrong times
- Emergency checks running during day instead of night

**Diagnosis:**
```bash
date
timedatectl
```

**Solutions:**
1. Set correct timezone:
   ```bash
   sudo timedatectl set-timezone America/New_York
   ```

2. Add CRON_TZ to crontab:
   ```bash
   CRON_TZ=America/New_York
   ```

### Issue 3: Permission Denied

**Symptoms:**
- Cron logs show "Permission denied" errors
- Cannot write to log files

**Diagnosis:**
```bash
ls -la /var/log/dirigo
```

**Solutions:**
1. Create log directory with correct permissions:
   ```bash
   sudo mkdir -p /var/log/dirigo
   sudo chown $USER:$USER /var/log/dirigo
   sudo chmod 755 /var/log/dirigo
   ```

2. Use alternative log location (if no sudo access):
   ```bash
   mkdir -p ~/dirigo-logs
   ```
   Then update crontab:
   ```bash
   0 6-22 * * * cd /path/to/dirigo && npx tsx scripts/runHourlyUpdate.ts >> ~/dirigo-logs/hourly.log 2>&1
   ```

### Issue 4: Node.js or npx Not Found

**Symptoms:**
- Cron logs show "npx: command not found"

**Diagnosis:**
```bash
which node
which npx
echo $PATH
```

**Solutions:**
1. Use full paths in crontab:
   ```bash
   0 6-22 * * * cd /path/to/dirigo && /home/user/.nvm/versions/node/v20.x/bin/npx tsx scripts/runHourlyUpdate.ts >> /var/log/dirigo/hourly.log 2>&1
   ```

2. Or set PATH in crontab:
   ```bash
   PATH=/home/user/.nvm/versions/node/v20.x/bin:/usr/local/bin:/usr/bin:/bin
   ```

### Issue 5: Emergency Check Running Update Unnecessarily

**Symptoms:**
- Emergency check runs full update every time overnight
- High server load during low-traffic hours

**Diagnosis:**
```bash
grep -i "emergency" /var/log/dirigo/emergency.log | tail -20
cat content/logs/emergency-checks/$(date +%Y-%m-%d)/*.log
```

**Solutions:**
1. Check what's triggering emergency detection:
   ```bash
   npm run emergency -- --verbose
   ```

2. Review emergency check logs for false positives:
   - Weather warnings that are actually "watches" or "advisories"
   - Normal news stories with "evacuation" in the text

3. Adjust keyword filters in `scripts/emergencyCheck.ts` if needed

---

## Monitoring

### Manual Monitoring

**Check last hourly update:**
```bash
ls -la content/generated/current.json
stat content/generated/current.json
```

**Check recent emergency checks:**
```bash
ls -lrt content/logs/emergency-checks/
cat content/logs/emergency-checks/$(date +%Y-%m-%d)/*.log
```

**Monitor cron activity:**
```bash
tail -f /var/log/dirigo/hourly.log
tail -f /var/log/dirigo/emergency.log
```

### Automated Monitoring

Consider creating a health check script:

```bash
#!/bin/bash
# scripts/check-cron-health.sh

# Check if current.json was updated in the last 2 hours
CURRENT_FILE="/path/to/dirigo/content/generated/current.json"
MAX_AGE_SECONDS=7200  # 2 hours

if [ -f "$CURRENT_FILE" ]; then
  FILE_AGE=$(($(date +%s) - $(stat -c %Y "$CURRENT_FILE")))

  if [ $FILE_AGE -gt $MAX_AGE_SECONDS ]; then
    echo "WARNING: current.json is $FILE_AGE seconds old (max: $MAX_AGE_SECONDS)"
    exit 1
  else
    echo "OK: current.json is $FILE_AGE seconds old (max: $MAX_AGE_SECONDS)"
    exit 0
  fi
else
  echo "ERROR: current.json not found"
  exit 1
fi
```

Add to crontab to run every 30 minutes:
```bash
*/30 * * * * /path/to/dirigo/scripts/check-cron-health.sh >> /var/log/dirigo/health-check.log 2>&1
```

### Alerting

For production deployments, consider setting up alerts for:
- Cron jobs failing to run
- current.json not updating
- Errors appearing in logs
- High server load from frequent updates

---

## Additional Resources

- [Cron Tutorial](https://crontab.guru/)
- [Cron Troubleshooting](https://stackoverflow.com/questions/tagged/cron)
- [Logrotate Setup](https://linuxconfig.org/logrotate-configuration-linux-tutorial)

---

## Quick Reference

**Edit crontab:**
```bash
crontab -e
```

**List crontab:**
```bash
crontab -l
```

**Delete crontab:**
```bash
crontab -r
```

**View cron service status:**
```bash
sudo systemctl status cron
```

**Restart cron service:**
```bash
sudo systemctl restart cron
```

**View cron logs:**
```bash
sudo grep CRON /var/log/syslog | tail -20
```

**Run manual update:**
```bash
npm run update
```

**Run emergency check:**
```bash
npm run emergency
```

**Dry run (test without publishing):**
```bash
npm run update:dry
```
