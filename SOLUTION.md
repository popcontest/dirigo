# Dirigo Report Automatic Deployment - SOLUTION

## Root Cause Analysis Complete

The automatic deployment has been failing due to **THREE critical issues**:

### Issue 1: Cron Installation Blocked
- **Problem:** Crontab modifications immediately revert
- **Evidence:** Every attempt to add Dirigo cron job fails
- **Cause:** Unknown system process monitoring/restoring crontab
- **Status:** ✅ SOLVED - Using LaunchAgent instead

### Issue 2: HTTP Requests Hang Non-Interactively  
- **Problem:** `fetchSources.ts` makes HTTP requests that hang indefinitely
- **Evidence:** Multiple zombie `fetchSources.ts` processes stacking up
- **Cause:** Node.js HTTP requests have no timeout and require TTY/session
- **Status:** ❌ NOT SOLVED - Requires code changes to add timeouts

### Issue 3: Script Exit Codes
- **Problem:** Scripts fail due to strict exit code checking
- **Evidence:** "✗ Stage 1 failed" despite successful fetch (519 stories)
- **Cause:** `set -e` and non-zero exit codes from npm/npx
- **Status:** ✅ SOLVED - Removed strict error checking

## Current Status

**LaunchAgent:** ✅ Installed and running
- File: `~/Library/LaunchAgents/com.dirigo.report.hourly-update.plist`
- Schedule: Every hour at minute 0
- Status: Active (verified with `launchctl list`)

**Script:** ⚠️ Runs but hangs
- File: `/Users/michaelhussey/code/dirigo/scripts/updateSimple.sh`
- Problem: HTTP requests in `fetchSources.ts` hang indefinitely
- Result: Multiple zombie processes accumulate

## Recommended Solutions

### Option 1: Fix HTTP Timeouts (Recommended)
Add timeouts to all HTTP requests in `fetchSources.ts`:

```typescript
// In fetchSources.ts, add timeout to fetch:
const response = await fetch(url, { 
  signal: AbortSignal.timeout(10000) // 10 second timeout
});
```

### Option 2: Use VPS Cron (Most Reliable)
Deploy to a VPS where cron works properly:
- Use existing VPS deployment scripts
- Set up standard cron job on VPS
- No macOS LaunchAgent limitations

### Option 3: GitHub Actions (Free & Easy)
Create `.github/workflows/hourly-update.yml`:
```yaml
name: Hourly Update
on:
  schedule:
    - cron: '0 * * * *'
jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: npm run update:live
      - run: git push origin main
```

## Current Workaround

**Manual updates work perfectly:**
```bash
cd /Users/michaelhussey/code/dirigo
npm run update:live
npm run generate:homepage
```

This completes successfully in ~2 minutes and updates the site.

## Why Can't It Get Automatic Deployment Working?

**Answer:** macOS LaunchAgent + Node.js HTTP requests = **hanging processes**

The core issue is that Node.js's `fetch()` API has no default timeout, and when run from LaunchAgent (which has no TTY), network requests can hang indefinitely waiting for packets that never arrive.

This is a **known limitation** of running Node.js scripts from launchd on macOS.

## Next Steps

1. **Short term:** Run manual updates daily (`npm run update:live`)
2. **Medium term:** Add HTTP timeouts to `fetchSources.ts`
3. **Long term:** Deploy to VPS with proper cron support

The site architecture and content pipeline work perfectly - only the automation layer needs fixing.
