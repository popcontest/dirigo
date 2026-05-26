#!/bin/bash
set -e

VPS_HOST="87.99.151.133"
VPS_USER="root"
VPS_PASSWORD="c5e@HFm*Tr7v3ju%"

echo "🚀 Deploying Dirigo Report to Hetzner VPS..."
echo "Host: $VPS_HOST"
echo ""

# Helper function for SSH commands
ssh_cmd() {
    sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_HOST "$1"
}

echo "📤 Step 1: Uploading code..."
sshpass -p "$VPS_PASSWORD" rsync -avz --delete \
  --exclude 'node_modules' \
  --exclude '.next' \
  --exclude '.git' \
  --exclude 'logs/*' \
  --exclude 'tmp/*' \
  --exclude 'content/inbox/*' \
  . root@$VPS_HOST:/home/dirigo/dirigo/

echo "✓ Code uploaded"

echo "📦 Step 2: Fixing permissions and installing dependencies..."
ssh_cmd "
  cd /home/dirigo/dirigo && \
  chown -R dirigo:dirigo . && \
  chmod -R u+w . && \
  rm -rf node_modules .next package-lock.json && \
  su - dirigo -c 'cd /home/dirigo/dirigo && npm install' && \
  su - dirigo -c 'cd /home/dirigo/dirigo && npm run build'
"

echo "✓ Dependencies installed and build complete"

echo "🔄 Step 3: Restarting PM2..."
ssh_cmd "
  cd /home/dirigo/dirigo && \
  su - dirigo -c 'pm2 restart dirigo-report' || \
  su - dirigo -c 'cd /home/dirigo/dirigo && pm2 start npm --name dirigo-report -- start'
"

echo "✓ PM2 restarted"

echo ""
echo "🎉 Deployment complete!"
echo "🌐 Visit: http://87.99.151.133"
