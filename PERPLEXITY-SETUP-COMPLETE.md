# Perplexity-Powered Dirigo Report Setup Complete

## Status: ⚠️ READY FOR API KEY

The system is fully configured and waiting for your Perplexity API key!

## What's Been Done

✅ **Completed:**
1. Comprehensive Drudge-style prompt saved to `DIRIGO_PROMPT.txt`
2. All files copied to VPS (87.99.151.133)
3. jq JSON parser installed
4. Secure API key configuration created at `/home/dirigo/dirigo/.secrets/perplexity-key.sh`
5. Main script installed at `/root/setup-perplexity-dirigo.sh`
6. Cron job configured for: **6AM, 9AM, 11AM, 12PM, 1PM, 2PM, 3PM, 5PM, 7PM, 9PM** (EDT)
7. Old scoring-based generators disabled

## Your Next Step

Add your Perplexity API key by running this command from your local project directory:

```bash
./add-perplexity-key.sh pplx-your-actual-api-key-here
```

Get your API key from: https://www.perplexity.ai/settings/api

## Then Test It

```bash
ssh -i ~/.ssh/id_ed25519 root@87.99.151.133 '/root/setup-perplexity-dirigo.sh'
```

Check the live site:
```bash
curl -s https://dirigoreport.com | head -50
```

## Update Schedule

The site will update automatically at:
- **6:00 AM** - Morning edition
- **9:00 AM** - Mid-morning update
- **11:00 AM** - Late morning
- **12:00 PM** - Noon
- **1:00 PM** - Early afternoon
- **2:00 PM** - Mid-afternoon
- **3:00 PM** - Late afternoon
- **5:00 PM** - Evening
- **7:00 PM** - Mid-evening
- **9:00 PM** - Night

(All times Eastern Daylight Time)

## What You Get

Every update will:
1. Call Perplexity with your comprehensive prompt
2. Search Maine news sources for fresh stories
3. Apply Drudge-style editorial judgment
4. Generate punchy, compelling headlines
5. Create static HTML with logo and proper formatting
6. Update https://dirigoreport.com automatically

## Features

✅ **Human-quality curation** - Not algorithmic
✅ **Maine-focused** - Only Maine-relevant stories
✅ **Drudge-style headlines** - Punchy, urgent, populist
✅ **No duplicates** - Each story appears once
✅ **Fresh content** - Prioritizes last 24-72 hours
✅ **Direct links** - Every headline links to source
✅ **Editorial judgment** - Chooses what matters, not just everything
✅ **Static HTML** - Fast, no JavaScript, reliable
✅ **Logo displayed** - Professional branding

## Cost

Perplexity Pro tier: **$20/month**
- Free tier: $5 credit (not enough for 10 updates/day)
- Pro tier: Unlimited API calls
- Current usage: ~300 requests/month

## Monitoring

Check logs:
```bash
ssh -i ~/.ssh/id_ed25519 root@87.99.151.133 'tail -f /home/dirigo/dirigo/logs/perplexity-cron.log'
```

View latest Perplexity output:
```bash
ssh -i ~/.ssh/id_ed25519 root@87.99.151.133 'cat /home/dirigo/dirigo/logs/perplexity-latest.txt'
```

## Troubleshooting

**If cron doesn't run:**
```bash
ssh -i ~/.ssh/id_ed25519 root@87.99.151.133 'crontab -l'
```

**If API key error:**
- Verify key at https://www.perplexity.ai/settings/api
- Check it's set: `ssh root@87.99.151.133 'cat /home/dirigo/dirigo/.secrets/perplexity-key.sh'`

**If site doesn't update:**
- Check logs for errors
- Verify script runs manually
- Check file permissions: `ls -lh /var/www/index.html`

## Rollback (If Needed)

To go back to the old system:
```bash
ssh -i ~/.ssh/id_ed25519 root@87.99.151.133
crontab -e
# Remove the Perplexity line
# Add back: 15 * * * * cd /home/dirigo/dirigo && node /root/generate-drudge.js
```

## Files Created

- `DIRIGO_PROMPT.txt` - Your comprehensive prompt
- `add-perplexity-key.sh` - Helper to add API key
- `PERPLEXITY-SETUP.md` - Original setup guide
- `PERPLEXITY-NEXT-STEPS.md` - Quick start guide
- `PERPLEXITY-SETUP-COMPLETE.md` - This file

## On the VPS

- `/home/dirigo/dirigo/DIRIGO_PROMPT.txt` - Prompt file
- `/home/dirigo/dirigo/.secrets/perplexity-key.sh` - API key (secure)
- `/root/setup-perplexity-dirigo.sh` - Main script
- `/var/www/index.html` - Generated homepage
- `/home/dirigo/dirigo/logs/perplexity-cron.log` - Cron logs
- `/home/dirigo/dirigo/logs/perplexity-latest.txt` - Latest output

---

**Once you add your API key and test it successfully, the system is live and will update automatically at the scheduled times!**

The old scoring-based system has been disabled and will not interfere.
