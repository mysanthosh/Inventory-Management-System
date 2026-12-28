#!/usr/bin/env bash
set -euo pipefail

# 2GB swap for safe Docker React build on t3.micro/t3.small
dd if=/dev/zero of=/swapfile bs=128M count=16
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile swap swap defaults 0 0' >> /etc/fstab

# Install Docker & Git
dnf update -y
dnf install -y docker git
systemctl enable --now docker
usermod -aG docker ec2-user

mkdir -p /usr/local/lib/docker/cli-plugins
curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

# Clone and launch containerized application
cd /home/ec2-user
git clone "${github_repo_url}" app
cd app

cat <<EOF > .env.aws
FRONTEND_URL=*
JWT_SECRET=${jwt_secret}
DATABASE_URL=${database_url}
AWS_REGION=${aws_region}
AWS_S3_BUCKET=${s3_bucket}
AWS_SNS_TOPIC_ARN=${sns_topic_arn}
AWS_DYNAMODB_TABLE=${dynamodb_table}
AWS_SQS_QUEUE_URL=${sqs_queue_url}
AWS_SSM_PREFIX=${ssm_prefix}
CLOUDWATCH_METRICS_ENABLED=true
CLOUDWATCH_NAMESPACE=InventoryManagement/CloudApp
EOF

chown -R ec2-user:ec2-user /home/ec2-user/app
docker compose -f docker-compose.aws.yml up -d --build
