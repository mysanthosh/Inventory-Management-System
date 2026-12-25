#!/usr/bin/env bash
set -euo pipefail

echo "=== Step 1: Adding 2GB swap space (prevents OOM on t2.micro / t3.micro during React build) ==="
if [ ! -f /swapfile ]; then
  sudo dd if=/dev/zero of=/swapfile bs=128M count=16
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile swap swap defaults 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "=== Step 2: Installing Docker, Docker Compose, and Git on Amazon Linux 2023 ==="
sudo dnf update -y
sudo dnf install -y docker git

sudo systemctl enable --now docker
sudo usermod -aG docker ec2-user

# Install Docker Compose v2 plugin
sudo mkdir -p /usr/local/lib/docker/cli-plugins
sudo curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
sudo chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

echo ""
echo "=== Setup complete! ==="
echo "Next steps:"
echo "  1. Run: newgrp docker"
echo "  2. Run: cp .env.aws.example .env.aws && nano .env.aws"
echo "  3. Run: docker compose -f docker-compose.aws.yml up -d --build"
