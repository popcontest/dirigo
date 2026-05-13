# Dirigo Report Deployment Guide

This guide covers deploying the Dirigo Report automated news pipeline to production.

## Table of Contents

1. [Environment Setup](#environment-setup)
2. [Directory Structure](#directory-structure)
3. [Installation](#installation)
4. [Cron Installation](#cron-installation)
5. [Monitoring](#monitoring)
6. [Rollback](#rollback)
7. [Troubleshooting](#troubleshooting)

---

## Environment Setup

### System Requirements

- **Operating System**: Linux (Ubuntu 20.04+ recommended) or macOS
- **Node.js**: Version 18.x or 20.x
- **Memory**: Minimum 2GB RAM (4GB recommended)
- **Disk Space**: Minimum 10GB free space
- **Network**: Stable internet connection for RSS feeds

### Install Node.js

**Ubuntu/Debian:**
```bash
# Install Node.js 20.x via NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version
npm --version
```

**macOS:**
```bash
# Install via Homebrew
brew install node@20

# Verify installation
node --version
npm --version
```

### Install Dependencies

```bash
# Navigate to project directory
cd /path/to/dirigo

# Install npm dependencies
npm install

# Verify TypeScript compiles
npx tsc --noEmit
```

### Environment Variables

No sensitive environment variables required for v1. All configuration is in `content/config/` files.

If using API keys in future versions (e.g., for AI services), create `.env`:
```bash
# Example for future use
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-...
```

---

## Directory Structure

### Production Deployment Layout

```
/path/to/dirigo/
├── content/
│   ├── config/           # Configuration files (read-only)
│   ├── generated/        # Generated output (write)
│   ├── inbox/            # Pipeline staging (write)
│   ├── logs/             # Application logs (write)
│   └── sources/          # Source definitions (read-only)
├── scripts/              # Pipeline scripts
├── lib/                  # Library code
├── deployment/           # Deployment documentation
└── package.json          # Dependencies and scripts

/var/log/dirigo/          # System-level logs (optional)
└── hourly.log
└── emergency.log

/backups/                 # Daily backups (optional)
└── dirigo-20250114.tar.gz
```

### Directory Permissions

```bash
# Ensure write permissions for content subdirectories
chmod -R 755 content/
chmod -R 755 content/generated/
chmod -R 755 content/inbox/
chmod -R 755 content/logs/

# Ensure scripts are executable
chmod +x scripts/*.ts

# Create system log directory (optional)
sudo mkdir -p /var/log/dirigo
sudo chown $USER:$USER /var/log/dirigo
sudo chmod 755 /var/log/dirigo

# Create backup directory (optional)
sudo mkdir -p /backups
sudo chown $USER:$USER /backups
sudo chmod 755 /backups
```

---

## Installation

### Step 1: Deploy Code

**Option A: Git Clone (Recommended)**
```bash
# Clone repository
git clone https://github.com/yourusername/dirigo.git /path/to/dirigo
cd /path/to/dirigo

# Install dependencies
npm install
```

**Option B: Manual Deploy**
```bash
# Copy files from development to production
rsync -avz --exclude='node_modules' \
  /local/dirigo/ user@server:/path/to/dirigo/

# Install dependencies on server
ssh user@server
cd /path/to/dirigo
npm install
```

### Step 2: Verify Configuration

```bash
# Check sources configuration
cat content/config/sources.json

# Check sections configuration
cat content/config/sections.json

# Verify all config files exist
ls -la content/config/
```

### Step 3: Test Pipeline (Dry Run)

```bash
# Run full pipeline in dry-run mode
npm run update:dry

# Check for errors
echo $?

# Verify output files created
ls -la content/inbox/
ls -la content/generated/
```

### Step 4: Test Pipeline (Production)

```bash
# Run full pipeline (writes to current.json)
npm run update

# Verify current.json updated
ls -la content/generated/current.json
cat content/generated/current.json | jq '.editionTime'
```

### Step 5: Test Emergency Check

```bash
# Run emergency check
npm run emergency

# Should output: "No emergency detected. Skipping update."
# Or "EMERGENCY DETECTED" if weather warnings active

# Check detailed logs
ls -la content/logs/emergency-checks/
cat content/logs/emergency-checks/$(date +%Y-%m-%d)/emergency-check-*.log
```

---

## Cron Installation

### Step 1: Configure Timezone

```bash
# Set system timezone to America/New_York
sudo timedatectl set-timezone America/New_York

# Verify
timedatectl
date
```

### Step 2: Create Crontab

```bash
# Open crontab editor
crontab -e
```

### Step 3: Add Cron Jobs

Copy from `crontab.txt` and update paths:

```bash
# Dirigo Report Cron Jobs
# America/New_York timezone

# Normal hourly updates: 6:00 AM to 10:00 PM
0 6-22 * * * cd /path/to/dirigo && npx tsx scripts/runHourlyUpdate.ts >> /var/log/dirigo/hourly.log 2>&1

# Emergency overnight checks: every 15 minutes from 11 PM to 5 AM
*/15 23-5 * * * cd /path/to/dirigo && npx tsx scripts/emergencyCheck.ts >> /var/log/dirigo/emergency.log 2>&1
```

### Step 4: Verify Crontab

```bash
# List installed cron jobs
crontab -l

# Verify cron service is running
sudo systemctl status cron
```

### Step 5: Monitor First Run

```bash
# Watch hourly log
tail -f /var/log/dirigo/hourly.log

# Watch emergency log
tail -f /var/log/dirigo/emergency.log

# Check current.json timestamp
watch -n 60 'ls -la content/generated/current.json'
```

---

## Monitoring

### Health Checks

**Check current.json age:**
```bash
# Should be less than 2 hours old during 6 AM - 10 PM
stat content/generated/current.json
```

**Check last successful update:**
```bash
# View last 20 lines of hourly log
tail -n 20 /var/log/dirigo/hourly.log

# Look for "PIPELINE COMPLETE" or "Edition published"
```

**Check emergency checks:**
```bash
# View today's emergency checks
ls -la content/logs/emergency-checks/$(date +%Y-%m-%d)/
cat content/logs/emergency-checks/$(date +%Y-%m-%d)/*.log
```

**Check cron activity:**
```bash
# View cron service logs
sudo grep CRON /var/log/syslog | tail -20

# Or on macOS
log show --predicate 'process == "cron"' --last 1h
```

### Log Monitoring

**Real-time monitoring:**
```bash
# Hourly updates
tail -f /var/log/dirigo/hourly.log

# Emergency checks
tail -f /var/log/dirigo/emergency.log

# Both at once
tail -f /var/log/dirigo/hourly.log /var/log/dirigo/emergency.log
```

**Error detection:**
```bash
# Search for errors in logs
grep -i "error" /var/log/dirigo/hourly.log
grep -i "error" /var/log/dirigo/emergency.log

# Search for warnings
grep -i "warning" /var/log/dirigo/hourly.log

# Count errors in last 24 hours
grep -c "ERROR" /var/log/dirigo/hourly.log
```

### Performance Monitoring

**Check disk usage:**
```bash
# Content directory size
du -sh content/

# Inbox directory (should be cleaned up regularly)
du -sh content/inbox/

# Log directory size
du -sh content/logs/

# System logs
du -sh /var/log/dirigo/
```

**Check memory usage:**
```bash
# Node.js process memory
ps aux | grep node

# Free memory
free -h
```

### Automated Monitoring Script

Create `deployment/monitor.sh`:

```bash
#!/bin/bash
# Basic health check script

CURRENT_FILE="/path/to/dirigo/content/generated/current.json"
MAX_AGE_SECONDS=7200  # 2 hours
LOG_FILE="/var/log/dirigo/health-check.log"

function log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$LOG_FILE"
}

# Check if current.json exists
if [ ! -f "$CURRENT_FILE" ]; then
  log "ERROR: current.json not found"
  exit 1
fi

# Check file age
FILE_AGE=$(($(date +%s) - $(stat -c %Y "$CURRENT_FILE")))

if [ $FILE_AGE -gt $MAX_AGE_SECONDS ]; then
  log "WARNING: current.json is $FILE_AGE seconds old (max: $MAX_AGE_SECONDS)"
  exit 1
fi

# Check file size
FILE_SIZE=$(stat -c %s "$CURRENT_FILE")
if [ $FILE_SIZE -lt 1000 ]; then
  log "WARNING: current.json is too small ($FILE_SIZE bytes)"
  exit 1
fi

log "OK: current.json is healthy ($FILE_AGE seconds old, $FILE_SIZE bytes)"
exit 0
```

Add to crontab:
```bash
*/30 * * * * /path/to/dirigo/deployment/monitor.sh >> /var/log/dirigo/monitor.log 2>&1
```

---

## Rollback

### Backup Strategy

**Daily automated backups** (via cron):
```bash
# Backup to /backups dir
0 3 * * * cd /path/to/dirigo && tar -czf /backups/dirigo-$(date +\%Y\%m\%d).tar.gz content/
```

**Manual backup:**
```bash
# Create backup before major changes
tar -czf dirigo-backup-$(date +%Y%m%d-%H%M).tar.gz content/

# Backup only config
tar -czf dirigo-config-backup.tar.gz content/config/
```

### Restore from Backup

**Restore full content directory:**
```bash
# Stop cron jobs
crontab -r

# Backup current state (just in case)
mv content content.broken

# Restore from backup
tar -xzf /backups/dirigo-20250114.tar.gz

# Restart cron jobs
crontab -e  # re-add cron jobs
```

**Restore specific files:**
```bash
# Restore only config files
tar -xzf dirigo-config-backup.tar.gz content/config/

# Restore only current.json
tar -xzf /backups/dirigo-20250114.tar.gz content/generated/current.json
```

### Git Rollback

**Roll to previous commit:**
```bash
# View recent commits
git log --oneline -10

# Reset to specific commit
git reset --hard <commit-hash>

# Reinstall dependencies (if needed)
npm install
```

**Roll to specific tag:**
```bash
# View tags
git tag -l

# Checkout tag
git checkout v1.0.0
```

### Emergency Rollback Procedure

If deployment fails catastrophically:

1. **Stop all automated processes:**
   ```bash
   crontab -r  # Remove all cron jobs
   pkill -f "tsx scripts"  # Kill running scripts
   ```

2. **Preserve current state for analysis:**
   ```bash
   mv content content.crashed.$(date +%Y%m%d-%H%M)
   ```

3. **Restore from last known good backup:**
   ```bash
   tar -xzf /backups/dirigo-YYYYMMDD.tar.gz
   ```

4. **Verify restoration:**
   ```bash
   npm run update:dry
   cat content/generated/current.json | jq '.editionTime'
   ```

5. **Restart cron jobs:**
   ```bash
   crontab -e  # Re-add cron jobs from crontab.txt
   ```

6. **Investigate crash:**
   ```bash
   # Check logs
   cat /var/log/dirigo/hourly.log
   cat content/logs/emergency-checks/*/*.log

   # Check git diff
   cd content.crashed.*
   git diff HEAD~1
   ```

---

## Troubleshooting

### Issue: Pipeline Fails to Run

**Symptoms:**
- Cron logs show errors
- current.json not updating

**Diagnosis:**
```bash
# Run manually to see errors
npm run update

# Check TypeScript compilation
npx tsc --noEmit

# Check dependencies
npm list
```

**Solutions:**
1. Reinstall dependencies: `npm install`
2. Update Node.js version
3. Check file permissions
4. Review error logs in `/var/log/dirigo/`

### Issue: Cron Jobs Not Running

**Symptoms:**
- No log files created
- current.json not updating

**Diagnosis:**
```bash
# Check cron service
sudo systemctl status cron

# Verify crontab
crontab -l

# Check cron logs
sudo grep CRON /var/log/syslog | tail -20
```

**Solutions:**
1. Restart cron service: `sudo systemctl restart cron`
2. Verify crontab syntax
3. Check timezone configuration
4. Verify file paths in crontab

### Issue: High Memory Usage

**Symptoms:**
- Node.js process using excessive memory
- System becomes unresponsive

**Diagnosis:**
```bash
# Check memory usage
ps aux | grep node
free -h

# Profile memory usage
node --inspect scripts/runHourlyUpdate.ts
```

**Solutions:**
1. Reduce pipeline frequency
2. Optimize RSS feed fetching
3. Add memory limits to Node.js: `node --max-old-space-size=512`
4. Upgrade server memory

### Issue: Disk Space Running Out

**Symptoms:**
- Disk usage at 100%
- Files not writing

**Diagnosis:**
```bash
# Check disk usage
df -h

# Find large files
du -sh content/* | sort -h
```

**Solutions:**
1. Clean up old inbox files:
   ```bash
   find content/inbox/ -mtime +7 -delete
   ```

2. Clean up old logs:
   ```bash
   find content/logs/ -mtime +30 -delete
   ```

3. Clean up old archives:
   ```bash
   find content/generated/archive/ -mtime +90 -delete
   ```

4. Set up logrotate (see `README_CRON.md`)

---

## Additional Resources

- [Cron Setup Guide](../scripts/README_CRON.md)
- [Pipeline Architecture](../docs/ARCHITECTURE.md)
- [Emergency Detection](../scripts/emergencyCheck.ts)

---

## Quick Reference

**Deploy code:**
```bash
git clone <repo-url> /path/to/dirigo
cd /path/to/dirigo
npm install
```

**Test pipeline:**
```bash
npm run update:dry
npm run update
```

**Install cron:**
```bash
sudo timedatectl set-timezone America/New_York
crontab -e  # Add jobs from crontab.txt
```

**Monitor:**
```bash
tail -f /var/log/dirigo/hourly.log
tail -f /var/log/dirigo/emergency.log
ls -la content/generated/current.json
```

**Backup:**
```bash
tar -czf dirigo-backup.tar.gz content/
```

**Restore:**
```bash
tar -xzf dirigo-backup.tar.gz
```
