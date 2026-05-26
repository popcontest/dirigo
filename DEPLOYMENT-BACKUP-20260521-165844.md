# Pre-Deployment Backup

**Date:** $(date)
**Commit:** $(git log -1 --oneline)
**Branch:** $(git branch --show-current)

## Rollback Instructions

If deployment fails, rollback with:

```bash
# Option 1: Git rollback
git reset --hard HEAD~1  # Revert last commit
./deploy-simple.sh

# Option 2: Restore from backup
cp content/generated/current.json.backup content/generated/current.json
npm run build
./deploy-simple.sh
```

## Changes Being Deployed

- Maine relevance filter with 70+ threshold
- Editorial section assignment (16 sections)
- Full-width asymmetric Drudge-style layout
- Maine source roll footer
- Enhanced validation

## Pre-Deployment State

- Current edition: $(ls -lh content/generated/current.json | awk '{print $9, $6, $7, $8}')
- Dev server: Running on localhost:3000
- Pipeline: $(ps aux | grep "npm run update:live" | grep -v grep | wc -l) processes running
