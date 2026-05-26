#!/bin/bash
# Setup cron job on VPS for hourly Dirigo Report updates
# Run this script ON THE VPS (not on Mac Mini)

set -e

echo "=== Dirigo Report VPS Cron Setup ==="
echo ""

# Navigate to project
cd /var/www/dirigo 2>/dev/null || { echo "✗ Dirigo not found at /var/www/dirigo"; exit 1; }

echo "✓ Found Dirigo project at /var/www/dirigo"

# Create logs directory
mkdir -p logs/hourly-updates
echo "✓ Created logs directory"

# Install cron job
(crontab -l 2>/dev/null; echo "0 * * * * cd /var/www/dirigo && /usr/bin/npm run update:live >> logs/hourly-updates/cron.log 2>&1") | crontab -
echo "✓ Installed cron job (runs every hour at minute 0)"

# Show current crontab
echo ""
echo "Current crontab:"
crontab -l

# Test npm command
echo ""
echo "Testing npm..."
if command -v npm >/dev/null 2>&1; then
    echo "✓ npm found at: $(which npm)"
    npm --version
else
    echo "✗ npm not found!"
    echo "Install Node.js: curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs"
fi

# Test node command
if command -v node >/dev/null 2>&1; then
    echo "✓ node found at: $(which node)"
    node --version
else
    echo "✗ node not found!"
fi

echo ""
echo "=== Setup Complete ==="
echo ""
echo "Next steps:"
echo "1. Test manually: npm run update:live"
echo "2. Monitor logs: tail -f logs/hourly-updates/cron.log"
echo "3. Check cron runs: tail -f /var/log/syslog | grep CRON"
echo ""
echo "Cron will run at the next hour (minute 0)"
