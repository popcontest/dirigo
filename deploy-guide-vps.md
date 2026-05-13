# Dirigo Report - Hetzner VPS Deployment Guide

**Server:** ubuntu-4gb-ash-1 (Hetzner)
**IP:** 87.99.151.133
**User:** root
**Date:** 2026-05-13

## Quick Deploy (10 minutes)

### Step 1: SSH into your VPS

```bash
ssh root@87.99.151.133
# Enter password: C4N74cjFqhsPgfmm9pKE
```

### Step 2: Run deployment script

```bash
# Create the script
nano /root/deploy-dirigo.sh
# Paste contents of deploy-vps.sh
# Save: Ctrl+X, Y, Enter

# Make executable
chmod +x /root/deploy-dirigo.sh

# Run it
bash /root/deploy-dirigo.sh
```

### Step 3: Upload your code

**From your local machine:**

```bash
# Option A: Using rsync (recommended)
rsync -av --exclude='node_modules' \
  --exclude='.next' \
  --exclude='.git' \
  /Users/michaelhussey/code/dirigo/ \
  root@87.99.151.133:/home/dirigo/dirigo/

# Option B: Using git (if repo is public)
ssh root@87.99.151.133
cd /home/dirigo/dirigo
git clone https://github.com/YOUR_USERNAME/dirigo.git .
```

### Step 4: Install and build

```bash
# SSH into VPS
ssh root@87.99.151.133

# Switch to dirigo user
su - dirigo

# Install dependencies
cd /home/dirigo/dirigo
npm install

# Build the app
npm run build

# Start with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
# Copy and run the command it outputs
```

### Step 5: Install cron job

```bash
# As dirigo user
crontab /home/dirigo/dirigo/crontab.txt

# Verify
crontab -l
```

### Step 6: Test it

```bash
# Check if site is running
curl http://localhost:3000

# Check from your local machine
curl http://87.99.151.133
```

Visit **http://87.99.151.133** in your browser!

## Management Commands

### View logs

```bash
# Application logs
pm2 logs dirigo-web

# Pipeline logs
tail -f /var/log/dirigo/hourly.log

# Emergency check logs
tail -f /var/log/dirigo/emergency.log

# System logs
journalctl -u nginx -f
```

### Restart application

```bash
pm2 restart dirigo-web
```

### Run manual update

```bash
ssh root@87.99.151.133
su - dirigo
cd /home/dirigo/dirigo
npx tsx scripts/runHourlyUpdate.ts
```

### View current edition

```bash
cat /home/dirigo/dirigo/content/generated/current.json
```

## Security Hardening

### 1. Disable root SSH

```bash
# Create SSH key for dirigo user
ssh-keygen -t ed25519 -C "dirigo@hertzner"

# Copy to local machine
cat /home/dirigo/.ssh/id_ed25519.pub
# Add this to your local ~/.ssh/authorized_keys

# Disable password login
nano /etc/ssh/sshd_config
# Set: PasswordAuthentication no
# Set: PermitRootLogin no

# Restart SSH
systemctl restart sshd
```

### 2. Setup SSL certificate (HTTPS)

```bash
# Install certbot
apt-get install -y certbot python3-certbot-nginx

# Get certificate
certbot --nginx -d dirigo.report
# Or use IP: certbot --nginx -d 87.99.151.133

# Auto-renewal is already configured
certbot renew --dry-run
```

### 3. Firewall rules

```bash
# View current rules
ufw status verbose

# Allow your IP only (optional)
ufw allow from YOUR_IP_ADDRESS to any port 22
```

## Monitoring

### Health check script

```bash
# Create /home/dirigo/health-check.sh
cat > /home/dirigo/health-check.sh << 'EOF'
#!/bin/bash
# Check if site is responding
if ! curl -f http://localhost:3000 > /dev/null 2>&1; then
  echo "Site is down! Restarting..."
  pm2 restart dirigo-web
  echo "Restarted at $(date)" >> /var/log/dirigo/restarts.log
fi
EOF

chmod +x /home/dirigo/health-check.sh

# Add to crontab (every 5 minutes)
crontab -e
# Add: */5 * * * * /home/dirigo/health-check.sh
```

### View resource usage

```bash
# CPU, memory
htop

# Disk usage
df -h

# PM2 monitoring
pm2 monit
```

## Backup Strategy

### Manual backup

```bash
# Backup everything
tar -czf dirigo-backup-$(date +%Y%m%d).tar.gz /home/dirigo/dirigo

# Copy to local machine
scp root@87.99.151.133:/root/dirigo-backup-*.tar.gz ~/backups/
```

### Automated backup (cron)

```bash
# Add to crontab
0 3 * * * tar -czf /backups/dirigo-$(date +\%Y\%m\%d).tar.gz /home/dirigo/dirigo
```

## Troubleshooting

### Site not loading

```bash
# Check if PM2 is running
pm2 status

# Check if nginx is running
systemctl status nginx

# Check port 3000
netstat -tlnp | grep 3000

# Restart everything
pm2 restart dirigo-web
systemctl restart nginx
```

### Pipeline not running

```bash
# Check cron is running
systemctl status cron

# Check cron logs
grep CRON /var/log/syslog

# Run manually to see errors
cd /home/dirigo/dirigo
npx tsx scripts/runHourlyUpdate.ts
```

### Out of memory

```bash
# Add swap space
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## Performance Optimization

### Enable caching (nginx)

```bash
# Edit nginx config
nano /etc/nginx/sites-available/dirigo

# Add inside server block:
location ~* \.(jpg|jpeg|png|gif|ico|css|js)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}

# Restart nginx
systemctl restart nginx
```

### PM2 cluster mode (optional)

```bash
# Edit ecosystem.config.js
# Change: instances: 1
# To: instances: 'max' (or specific number like 2)

# Restart
pm2 restart dirigo-web
```

## Cost Monitoring

Hetzner Cloud Console:
- https://console.hetzner.cloud
- Check: Project → ubuntu-4gb-ash-1 → Metrics
- Monitor: CPU, Memory, Disk, Network traffic

**Expected costs:** ~€5-6/month for CX41 (4GB RAM)

## Migration to Production Domain

When ready for production domain:

1. **Update DNS:**
   ```
   A record: dirigo.report → 87.99.151.133
   ```

2. **Update nginx:**
   ```bash
   nano /etc/nginx/sites-available/dirigo
   # Change: server_name dirigo.report;
   ```

3. **Get SSL certificate:**
   ```bash
   certbot --nginx -d dirigo.report
   ```

4. **Update Next.js config:**
   ```bash
   nano /home/dirigo/dirigo/next.config.ts
   # Add: const baseUrl = 'https://dirigo.report'
   ```

## Summary

**What's running:**
- Next.js app on port 3000 (PM2)
- Nginx reverse proxy on port 80
- Hourly updates (6 AM - 10 PM)
- Emergency checks (15 min overnight)

**What's deployed:**
- URL: http://87.99.151.133
- Directory: /home/dirigo/dirigo
- Logs: /var/log/dirigo/
- Cron: Installed and running

**Next steps:**
1. Run the deployment script
2. Upload your code
3. Test the site
4. Monitor first hourly update
5. Setup SSL certificate (optional but recommended)

---

Generated with [Claude Code](https://claude.ai/code)
via [Happy](https://happy.engineering)
