# Add Your Perplexity API Key

The system is set up and ready! You just need to add your Perplexity API key.

## Quick Setup (One Command)

Run this command from your local project directory:

```bash
./add-perplexity-key.sh pplx-your-actual-api-key-here
```

Replace `pplx-your-actual-api-key-here` with your real API key from https://www.perplexity.ai/settings/api

## Manual Setup (Alternative)

If the script above doesn't work, do it manually:

```bash
# SSH into VPS
ssh -i ~/.ssh/id_ed25519 root@87.99.151.133

# Edit the API key file
nano /home/dirigo/dirigo/.secrets/perplexity-key.sh

# Replace YOUR-API-KEY-HERE with your actual key
# Save: Ctrl+X, then Y, then Enter
```

## Test It

After adding your API key, test the system:

```bash
# From your local machine
ssh -i ~/.ssh/id_ed25519 root@87.99.151.133 '/root/setup-perplexity-dirigo.sh'
```

This will:
1. Call Perplexity with your comprehensive prompt
2. Get Maine headlines back
3. Generate the homepage
4. Update https://dirigoreport.com

Check the output:
```bash
curl -s https://dirigoreport.com | head -50
```

## What Happens Next

Once you test it successfully, let me know and I'll:
1. Set up the cron job to run every 2 hours
2. Disable the old scoring-based generator
3. Verify the live site is working

## Cost Estimate

Perplexity Pro tier: $20/month
- Free tier: $5 credit (not enough for every-2-hours)
- Pro tier: Unlimited API calls
- Estimated usage: ~360 requests/month (12/day)

## Troubleshooting

If you get an API error:
- Check that your key starts with `pplx-`
- Make sure there are no extra spaces
- Verify the key is active at https://www.perplexity.ai/settings/api

If the script fails:
- Check the logs: `ssh root@87.99.151.133 'tail -50 /home/dirigo/dirigo/logs/perplexity-*.log'`
- Verify jq is installed: `ssh root@87.99.151.133 'which jq'`
- Check the prompt file exists: `ssh root@87.99.151.133 'ls -lh /home/dirigo/dirigo/DIRIGO_PROMPT.txt'`
