#!/bin/bash
# One-command deploy to Hetzner VPS
# Run this from your Mac in the dirigo project directory

set -e

VPS_HOST="87.99.151.133"
VPS_USER="root"
VPS_PASSWORD="c5e@HFm*Tr7v3ju%"  # Root password
PROJECT_DIR="/Users/michaelhussey/code/dirigo"

echo "🚀 Deploying Dirigo Report to Hetzner VPS..."
echo "Host: $VPS_HOST"
echo ""

# Step 1: Create deployment script on VPS
echo "📝 Step 1: Creating deployment script on VPS..."
sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_HOST 'cat > /root/deploy-dirigo.sh' << 'DEPLOY_SCRIPT'
#!/bin/bash
set -e

echo "🔧 Setting up VPS environment..."

# Update system
apt-get update && apt-get upgrade -y

# Install Node.js 20.x
if ! command -v node &> /dev/null; then
    echo "📦 Installing Node.js 20.x..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
else
    echo "✓ Node.js already installed: $(node --version)"
fi

# Install PM2
if ! command -v pm2 &> /dev/null; then
    echo "📦 Installing PM2..."
    npm install -g pm2
else
    echo "✓ PM2 already installed: $(pm2 --version)"
fi

# Create dirigo user
if ! id "dirigo" &>/dev/null; then
    echo "👤 Creating dirigo user..."
    useradd -m -s /bin/bash dirigo
else
    echo "✓ dirigo user exists"
fi

# Create directory
mkdir -p /home/dirigo/dirigo
chown -R dirigo:dirigo /home/dirigo

# Set timezone
echo "🌍 Setting timezone to America/New_York..."
timedatectl set-timezone America/New_York

# Create log directory
mkdir -p /var/log/dirigo
chown dirigo:dirigo /var/log/dirigo

# Create PM2 ecosystem config
echo "⚙️ Configuring PM2..."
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

# Create cron job
echo "⏰ Setting up cron job..."
cat > /home/dirigo/dirigo/crontab.txt << 'EOF'
# Dirigo Report - Hourly updates (6 AM - 10 PM ET)
0 6-22 * * * cd /home/dirigo/dirigo && npx tsx scripts/runHourlyUpdate.ts >> /var/log/dirigo/hourly.log 2>&1

# Emergency overnight checks (every 15 min, 11 PM - 5 AM ET)
*/15 23-5 * * * cd /home/dirigo/dirigo && npx tsx scripts/emergencyCheck.ts >> /var/log/dirigo/emergency.log 2>&1
EOF

chown dirigo:dirigo /home/dirigo/dirigo/crontab.txt

# Install nginx
if ! command -v nginx &> /dev/null; then
    echo "🌐 Installing nginx..."
    apt-get install -y nginx

    # Configure nginx
    cat > /etc/nginx/sites-available/dirigo << 'NGINX_CONFIG'
server {
    listen 80;
    server_name 87.99.151.133;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
NGINX_CONFIG

    ln -sf /etc/nginx/sites-available/dirigo /etc/nginx/sites-enabled/
    rm -f /etc/nginx/sites-enabled/default
    nginx -t && systemctl restart nginx
else
    echo "✓ nginx already installed"
fi

# Setup firewall
if ! command -v ufw &> /dev/null; then
    echo "🔒 Installing UFW firewall..."
    apt-get install -y ufw
    ufw default deny incoming
    ufw default allow outgoing
    ufw --force enable
    ufw allow ssh
    ufw allow 80
    ufw allow 443
else
    echo "✓ UFW already installed"
fi

echo "✅ VPS setup complete!"
DEPLOY_SCRIPT

chmod +x /root/deploy-dirigo.sh

# Step 2: Run deployment script on VPS
echo ""
echo "🔨 Step 2: Running deployment script on VPS..."
sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_HOST "bash /root/deploy-dirigo.sh"

# Step 3: Upload code to VPS
echo ""
echo "📤 Step 3: Uploading code to VPS..."
rsync -avz --exclude='node_modules' \
    --exclude='.next' \
    --exclude='.git' \
    --exclude='*.log' \
    -e "ssh -o StrictHostKeyChecking=no" \
    "$PROJECT_DIR/" \
    $VPS_USER@$VPS_HOST:/home/dirigo/dirigo/

# Step 4: Install dependencies and build
echo ""
echo "📦 Step 4: Installing dependencies on VPS..."
sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_HOST << 'INSTALL_COMMANDS'
cd /home/dirigo/dirigo
su - dirigo -c "cd /home/dirigo/dirigo && npm install"
INSTALL_COMMANDS

echo ""
echo "🔨 Step 5: Building Next.js app on VPS..."
sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_HOST << 'BUILD_COMMANDS'
cd /home/dirigo/dirigo
su - dirigo -c "cd /home/dirigo/dirigo && npm run build"
BUILD_COMMANDS

# Step 5: Start app with PM2
echo ""
echo "🚀 Step 6: Starting app with PM2..."
sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_HOST << 'PM2_COMMANDS'
su - dirigo -c "cd /home/dirigo/dirigo && pm2 start ecosystem.config.js"
su - dirigo -c "cd /home/dirigo/dirigo && pm2 save"
pm2 startup | tail -1 > /tmp/pm2-startup.sh
chmod +x /tmp/pm2-startup.sh
bash /tmp/pm2-startup.sh
PM2_COMMANDS

# Step 6: Install cron job
echo ""
echo "⏰ Step 7: Installing cron job..."
sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_HOST "crontab -u dirigo /home/dirigo/dirigo/crontab.txt"

# Step 7: Verify deployment
echo ""
echo "🔍 Step 8: Verifying deployment..."
echo ""
echo "PM2 status:"
sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_HOST "su - dirigo -c 'pm2 status'"
echo ""
echo "Nginx status:"
sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_HOST "systemctl status nginx --no-pager | head -5"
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
