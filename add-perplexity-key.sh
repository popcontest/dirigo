#!/bin/bash
# Run this to add your Perplexity API key to the VPS

if [ -z "$1" ]; then
  echo "Usage: ./add-perplexity-key.sh <your-perplexity-api-key>"
  echo ""
  echo "Get your API key from: https://www.perplexity.ai/settings/api"
  echo ""
  echo "Then run: ./add-perplexity-key.sh pplx-your-actual-key-here"
  exit 1
fi

API_KEY="$1"

ssh -i ~/.ssh/id_ed25519 root@87.99.151.133 "cat > /home/dirigo/dirigo/.secrets/perplexity-key.sh << 'EOF'
#!/bin/bash
export PERPLEXITY_API_KEY=\"$API_KEY\"
EOF
chmod 600 /home/dirigo/dirigo/.secrets/perplexity-key.sh"

echo "✓ API key configured on VPS"
echo ""
echo "To test the system, run:"
echo "  ssh -i ~/.ssh/id_ed25519 root@87.99.151.133 '/root/setup-perplexity-dirigo.sh'"
