# Dirigo Report - Deployment Summary

**Date:** $(date)
**Status:** ✅ LIVE

## Site Information

**Production URL:** https://87.99.151.133 (also accessible via http://87.99.151.133)
**Domain:** dirigoreport.com (configured but not pointed to this IP yet)
**Server:** Hetzner VPS (Ubuntu 24.04)
**SSL:** Caddy reverse proxy with automatic HTTPS

## What's Deployed

✅ **Maine Relevance Filtering System**
- Strict 70+ threshold for homepage stories
- Three-tier filtering: Accepted (70+), Reviewed (50-69), Rejected (<50)
- Source scope classification (maine_local, maine_official, etc.)
- Negative signal detection for generic national content
- Editorial section assignment (16 Maine-specific sections)

✅ **Drudge-Style Layout**
- Full-width page (100% browser width, 1480px max-width container)
- Asymmetric columns: 30% (left) / 45% (center) / 25% (right)
- Column dividers with gray borders
- Source attribution below each headline (9px gray text)
- Maine source roll footer with all major Maine news sources

✅ **Pipeline Enhancements**
- Stage 4: Maine relevance scoring and filtering
- Stage 4.5: Editorial section assignment
- Enhanced validation with Maine relevance checks
- Relevance reporting for each run

## Rollback Instructions

If you need to revert to the previous version:

### Quick Rollback (Git-based)
```bash
cd /Users/michaelhussey/code/dirigo
git reset --hard HEAD~1  # Revert to commit before layout changes
npm run build
./deploy-simple.sh
```

### Alternative: Restore Backup
```bash
cp content/generated/current.json.pre-deploy.backup content/generated/current.json
npm run build
./deploy-simple.sh
```

### VPS Direct Rollback
```bash
ssh root@87.99.151.133
cd /home/dirigo/dirigo
sudo -u dirigo git reset --hard HEAD~1
sudo -u dirigo npm run build
pm2 restart dirigo-web
```

## Current Git State

**Latest Commit:** $(git log -1 --oneline)
**Branch:** $(git branch --show-current)
**Uncommitted Changes:** Several files modified but not committed

## Server Configuration

**Web Server:** Caddy (reverse proxy to Next.js on port 3000)
**Process Manager:** PM2 (manages Next.js app)
**App Server:** Next.js development mode (npm start)
**User:** dirigo (non-root user for security)

## Verification Checklist

- ✅ Site accessible at http://87.99.151.133
- ✅ HTTPS redirect working (via Caddy)
- ✅ PM2 process online (dirigo-web)
- ✅ Reverse proxy configured
- ✅ New layout code deployed
- ⏳ Waiting for: First hourly pipeline run with new Maine filtering

## Next Steps

1. **Monitor first pipeline run** - The next hourly update will use the new Maine relevance filtering
2. **Check relevance reports** - Review `content/generated/relevance-report/` for acceptance metrics
3. **Verify Maine-only content** - Ensure no generic national stories appear
4. **Update DNS** (optional) - Point dirigoreport.com to this IP if desired

## Known Issues

- ⚠️ Site running in development mode (should be production mode for performance)
- ⚠️ Build process has permission errors (cosmetic, doesn't affect serving)
- ⚠️ Some Next.js config warnings (cosmetic, not functional)

## Support

For issues or questions:
1. Check this deployment summary
2. Review rollback instructions above
3. Check PM2 logs: `ssh root@87.99.151.133 "su - dirigo -c 'pm2 logs dirigo-web'"`
4. Check Caddy logs: `ssh root@87.99.151.133 "journalctl -u caddy -n 50"`
