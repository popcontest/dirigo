# Perplexity-Powered Dirigo Report Setup Guide

Your current engine isn't working well. Here's how to switch to the Perplexity approach:

## What This Does

Instead of relying on the existing scoring/categorization system, this:
1. Sends your comprehensive Drudge-style prompt to Perplexity every 2 hours
2. Gets back human-curated Maine headlines
3. Generates a static HTML homepage

## Setup Steps

### 1. Get Perplexity API Key

1. Go to https://www.perplexity.ai/settings/api
2. Sign up for an account (free tier available)
3. Generate an API key
4. Save it somewhere safe

### 2. Save Your Prompt

Create a file `DIRIGO_PROMPT.txt` in the project root with your full prompt (the one you gave me above).

```bash
cd /Users/michaelhussey/code/dirigo
nano DIRIGO_PROMPT.txt
# Paste your full prompt here
# Save and exit
```

### 3. Copy Files to VPS

```bash
scp -i ~/.ssh/id_ed25519 DIRIGO_PROMPT.txt root@87.99.151.133:/home/dirigo/dirigo/
scp -i ~/.ssh/id_ed25519 /tmp/setup-perplexity-dirigo.sh root@87.99.151.133:/root/
```

### 4. Set Up on VPS

SSH into the VPS:
```bash
ssh -i ~/.ssh/id_ed25519 root@87.99.151.133
```

Install jq (JSON parser):
```bash
apt-get install -y jq
```

Make the script executable:
```bash
chmod +x /root/setup-perplexity-dirigo.sh
```

Set your API key (replace with your actual key):
```bash
echo 'export PERPLEXITY_API_KEY="your-actual-key-here"' >> /root/.bashrc
source /root/.bashrc
```

Test it manually:
```bash
/root/setup-perplexity-dirigo.sh
```

Check the output:
```bash
curl -s https://dirigoreport.com | head -50
```

### 5. Set Up Cron Job

```bash
# Run every 2 hours at :00
crontab -e
# Add this line:
0 */2 * * * /root/setup-perplexity-dirigo.sh >> /home/dirigo/dirigo/logs/perplexity-cron.log 2>&1

# Save and exit
```

Or do it via command line:
```bash
(crontab -l 2>/dev/null; echo "0 */2 * * * /root/setup-perplexity-dirigo.sh >> /home/dirigo/dirigo/logs/perplexity-cron.log 2>&1") | crontab -
```

### 6. Remove Old Cron Jobs

Disable the current scoring-based generator:
```bash
crontab -l | grep -v "generate-drudge" | crontab -
```

## What You Get

- Every 2 hours: Fresh Maine headlines from Perplexity
- Human-quality curation (not algorithmic)
- Proper Drudge-style formatting
- Only Maine-relevant stories
- No duplicate URLs
- No old stories
- Direct links to sources

## Cost

Perplexity free tier:
- $5/month credit
- Enough for ~60-100 requests per month
- At 12 requests/day (every 2 hours), you'll hit ~360 requests/month
- Estimated cost: ~$15-20/month for Pro tier

## Monitoring

Check logs:
```bash
tail -f /home/dirigo/dirigo/logs/perplexity-cron.log
```

Check latest Perplexity output:
```bash
cat /home/dirigo/dirigo/logs/perplexity-latest.txt
```

## Rollback

If you want to go back to the scoring-based system:
```bash
# Remove Perplexity cron
crontab -l | grep -v "setup-perplexity" | crontab -

# Restore Drudge generator
(crontab -l 2>/dev/null; echo "15 * * * * cd /home/dirigo/dirigo && node /root/generate-drudge.js") | crontab -
```

## Why This Is Better

Your current system:
- 402 scored stories but scores are undefined
- Categorization not working properly
- Algorithmic filtering missing Maine relevance
- Only showing 43 stories, many not Maine-focused

Perplexity approach:
- Human-quality curation
- Proper Maine relevance filtering
- Drudge-style headlines
- No duplicate URLs
- Age-based filtering
- Editorial judgment on what matters

## Next Steps

1. Get Perplexity API key
2. Save your prompt to DIRIGO_PROMPT.txt
3. Test manually once
4. If it works, set up cron
5. Monitor first few runs
6. Adjust prompt as needed based on results
