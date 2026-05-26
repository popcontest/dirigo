#!/bin/bash
# Simplified VPS deployment script
set -e

VPS_HOST="87.99.151.133"
VPS_USER="root"
VPS_PASSWORD="c5e@HFm*Tr7v3ju%"
PROJECT_DIR="/Users/michaelhussey/code/dirigo"

echo "🚀 Deploying Dirigo Report to Hetzner VPS..."
echo "Host: $VPS_HOST"
echo ""

# Helper function for SSH commands
ssh_cmd() {
    sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_HOST "$1"
}

echo "📦 Step 1: Installing system dependencies..."
ssh_cmd "
apt-get update && apt-get upgrade -y
apt-get install -y curl git nginx ufw
"

echo "📦 Step 2: Installing Node.js 20.x..."
ssh_cmd "
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
fi
node --version
npm --version
"

echo "📦 Step 3: Installing PM2..."
ssh_cmd "
npm install -g pm2
pm2 --version
"

echo "👤 Step 4: Creating dirigo user..."
ssh_cmd "
if ! id 'dirigo' &>/dev/null; then
    useradd -m -s /bin/bash dirigo
fi
mkdir -p /home/dirigo/dirigo
chown -R dirigo:dirigo /home/dirigo
mkdir -p /var/log/dirigo
chown dirigo:dirigo /var/log/dirigo
"

echo "🌍 Step 5: Setting timezone..."
ssh_cmd "timedatectl set-timezone America/New_York"

echo "📤 Step 6: Uploading code..."
rsync -avz --exclude='node_modules' \
    --exclude='.next' \
    --exclude='.git' \
    --exclude='*.log' \
    -e "ssh -o StrictHostKeyChecking=no" \
    "$PROJECT_DIR/" \
    $VPS_USER@$VPS_HOST:/home/dirigo/dirigo/

echo "📦 Step 7: Installing dependencies..."
ssh_cmd "
cd /home/dirigo/dirigo
su - dirigo -c 'cd /home/dirigo/dirigo && npm install'
"

echo "🔨 Step 8: Building application..."
ssh_cmd "
cd /home/dirigo/dirigo
su - dirigo -c 'cd /home/dirigo/dirigo && npm run build'
"

echo "⚙️ Step 9: Creating PM2 config..."
ssh_cmd "
cat > /home/dirigo/dirigo/ecosystem.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'dirigo-web',
      script: 'node_modules/.bin/next',
      args: 'start',
      cwd: '/home/dirigo/dirigo',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '1G',
      error_file: '/var/log/dirigo/pm2-error.log',
      out_file: '/var/log/dirigo/pm2-out.log',
      log_file: '/var/log/dirigo/pm2-combined.log',
      time: true
    }
  ]
};
EOF
chown dirigo:dirigo /home/dirigo/dirigo/ecosystem.config.js
"

echo "🚀 Step 10: Starting application with PM2..."
ssh_cmd "
su - dirigo -c 'cd /home/dirigo/dirigo && pm2 start ecosystem.config.js'
su - dirigo -c 'cd /home/dirigo/dirigo && pm2 save'
pm2 startup | tail -1 > /tmp/pm2-startup.sh
chmod +x /tmp/pm2-startup.sh
bash /tmp/pm2-startup.sh
"

echo "⏰ Step 11: Setting up cron jobs..."
ssh_cmd "
cat > /home/dirigo/dirigo/crontab.txt << 'EOF'
# Dirigo Report - Hourly updates (6 AM - 10 PM ET)
0 6-22 * * * cd /home/dirigo/dirigo && npx tsx scripts/runHourlyUpdate.ts >> /var/log/dirigo/hourly.log 2>&1

# Emergency overnight checks (every 15 min, 11 PM - 5 AM ET)
*/15 23-5 * * * cd /home/dirigo/dirigo && npx tsx scripts/emergencyCheck.ts >> /var/log/dirigo/emergency.log 2>&1
EOF
chown dirigo:dirigo /home/dirigo/dirigo/crontab.txt
crontab -u dirigo /home/dirigo/dirigo/crontab.txt
"

echo "🌐 Step 12: Configuring nginx..."
ssh_cmd "
cat > /etc/nginx/sites-available/dirigo << 'EOF'
server {
    listen 80;
    server_name 87.99.151.133;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF
ln -sf /etc/nginx/sites-available/dirigo /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl restart nginx
"

echo "🔒 Step 13: Configuring firewall..."
ssh_cmd "
ufw default deny incoming
ufw default allow outgoing
ufw --force enable
ufw allow ssh
ufw allow 80
ufw allow 443
"

echo ""
echo "🔍 Step 14: Verifying deployment..."
echo ""
echo "PM2 status:"
ssh_cmd "su - dirigo -c 'pm2 status'"
echo ""
echo "Nginx status:"
ssh_cmd "systemctl status nginx --no-pager | head -5"
echo ""

echo "✅ Deployment complete!"
echo ""
echo "🌐 Your site is now available at: http://87.99.151.133"
echo ""
echo "🔧 Useful commands:"
echo "  SSH to VPS: ssh root@87.99.151.133"
echo "  View logs: ssh root@87.99.151.133 'tail -f /var/log/dirigo/pm2-out.log'"
echo "  PM2 status: ssh root@87.99.151.133 'su - dirigo -c \"pm2 status\"'"
echo "  Restart app: ssh root@87.99.151.133 'su - dirigo -c \"pm2 restart dirigo-web\"'"
echo ""
