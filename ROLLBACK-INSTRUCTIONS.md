# Rollback Instructions

**If the new site has issues, use these steps to revert:**

## Quick Rollback (Git-based)

```bash
# On your local machine
cd /Users/michaelhussey/code/dirigo

# Revert to previous commit
git log --oneline -5  # Find commit before "feat: implement full-width asymmetric..."
git reset --hard HEAD~1  # Revert the layout changes

# Redeploy
./deploy-simple.sh
```

## Alternative: Restore Backup

```bash
# On your local machine
cp content/generated/current.json.pre-deploy.backup content/generated/current.json
npm run build
./deploy-simple.sh
```

## VPS Direct Rollback

```bash
# SSH to VPS
ssh root@87.99.151.133

# Restore previous git commit
cd /home/dirigo/dirigo
sudo -u dirigo git reset --hard HEAD~1
sudo -u dirigo npm run build
pm2 restart dirigo-web
```

## Current Production Status

- **URL:** https://87.99.151.133
- **PM2 Process:** dirigo-web (online)
- **Last Deployed:** $(date)
- **Commit:** $(git log -1 --oneline)
- **Backup:** content/generated/current.json.pre-deploy.backup

## What Changed

This deployment includes:
- ✅ Maine relevance filtering (70+ threshold)
- ✅ Editorial section assignment (16 sections)
- ✅ Full-width asymmetric Drudge-style layout
- ✅ Maine source roll footer
- ✅ Enhanced validation

## Known Issues

- PM2 build process has permission errors (doesn't affect running site)
- Next.js config warnings (cosmetic, not functional)

## Verification

Check the site at: https://87.99.151.133

Expected behavior:
- Full-width layout (not centered)
- Asymmetric columns (30%/45%/25%)
- Maine source roll at bottom
- Only Maine-relevant stories (70+ score)
