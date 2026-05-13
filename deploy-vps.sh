#!/bin/bash
# Dirigo Report - VPS Deployment Script
# Run this on your Hetzner VPS: curl <script-url> | bash

set -e

echo "🚀 Deploying Dirigo Report to Hetzner VPS..."

# 1. Update system
echo "📦 Updating system packages..."
apt-get update && apt-get upgrade -y

# 2. Install Node.js 20.x
echo "📦 Installing Node.js..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# 3. Install PM2 (process manager)
echo "📦 Installing PM2..."
npm install -g pm2

# 4. Create dirigo user (security best practice)
echo "👤 Creating dirigo user..."
useradd -m -s /bin/bash dirigo || true

# 5. Clone repository (replace with your actual repo)
echo "📥 Cloning repository..."
cd /home/dirigo
# git clone https://github.com/YOUR_USERNAME/dirigo.git
# For now, we'll create the directory structure
mkdir -p dirigo
chown -R dirigo:dirigo /home/dirigo

# 6. Set timezone to America/New_York
echo "🌍 Setting timezone..."
timedatectl set-timezone America/New_York

# 7. Create log directory
echo "📝 Creating log directory..."
mkdir -p /var/log/dirigo
chown dirigo:dirigo /var/log/dirigo

# 8. Install dependencies (from local directory)
echo "📦 Installing Node dependencies..."
# cd /home/dirigo/dirigo && npm install

# 9. Build Next.js app
echo "🔨 Building Next.js app..."
# cd /home/dirigo/dirigo && npm run build

# 10. Setup PM2 ecosystem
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

# 11. Setup cron job
echo "⏰ Setting up cron job..."
cat > /home/dirigo/dirigo/crontab.txt << 'EOF'
# Dirigo Report - Hourly updates (6 AM - 10 PM ET)
0 6-22 * * * cd /home/dirigo/dirigo && npx tsx scripts/runHourlyUpdate.ts >> /var/log/dirigo/hourly.log 2>&1

# Emergency overnight checks (every 15 min, 11 PM - 5 AM ET)
*/15 23-5 * * * cd /home/dirigo/dirigo && npx tsx scripts/emergencyCheck.ts >> /var/log/dirigo/emergency.log 2>&1
EOF

chown dirigo:dirigo /home/dirigo/dirigo/crontab.txt

# 12. Setup nginx reverse proxy (optional but recommended)
echo "🌐 Installing nginx..."
apt-get install -y nginx

cat > /etc/nginx/sites-available/dirigo << 'EOF'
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
EOF

ln -sf /etc/nginx/sites-available/dirigo /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl restart nginx

# 13. Install firewall
echo "🔒 Installing UFW firewall..."
apt-get install -y ufw
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80
ufw allow 443
ufw --force enable

echo ""
echo "✅ VPS setup complete!"
echo ""
echo "📝 Next steps:"
echo "1. Copy your code to /home/dirigo/dirigo"
echo "2. Run: cd /home/dirigo/dirigo && npm install"
echo "3. Run: cd /home/dirigo/dirigo && npm run build"
echo "4. Run: su - dirigo"
echo "5. Run: cd /home/dirigo/dirigo && pm2 start ecosystem.config.js"
echo "6. Run: pm2 save"
echo "7. Run: pm2 startup"
echo "8. Install cron: crontab -u dirigo crontab.txt"
echo ""
echo "🌐 Your site will be available at: http://87.99.151.133"
echo ""
echo "🔧 Useful commands:"
echo "  pm2 logs              # View logs"
echo "  pm2 restart dirigo-web # Restart app"
echo "  tail -f /var/log/dirigo/hourly.log  # View pipeline logs"
