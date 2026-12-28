# Complete Master's 12-Service AWS Academy Checklist

**Local Folder:** `C:\Users\karna\Desktop\Cloud Computing Project`
**GitHub Repo:** `https://github.com/mysanthosh/Inventory-Management-System`
**AWS Region:** `us-east-1` (N. Virginia)

---

## 1. Sync Your Upgraded Website to GitHub
Run in PowerShell on your laptop:
```powershell
cd "C:\Users\karna\Desktop\Cloud Computing Project"
git add -A
git commit -m "Master's 12-Service AWS Architecture: DynamoDB, SQS+DLQ, SSM, CloudFront, Forecasting & Valuation"
git push origin main
```

---

## 2. Create Core Managed Services in AWS Academy (`us-east-1`)

1. **Amazon S3 (Private Report Archive)**
   - Search **S3** → **Create bucket** → Name: `ims-reports-mysanthosh-2026` → keep **Block all public access** + **SSE-S3** → Create.
   - **SAVE #1 (`S3_BUCKET`)**

2. **Amazon SNS (Email & Pub/Sub Alerts)**
   - Search **SNS** → **Topics** → **Create topic** → **Standard** → Name: `ims-inventory-alerts` → Create.
   - Copy **ARN** → **SAVE #2 (`SNS_ARN`)**.
   - **Create subscription** → Protocol: **Email** → your email → **Confirm subscription** in your inbox!

3. **Amazon DynamoDB (Polyglot NoSQL Audit Ledger)**
   - Search **DynamoDB** → **Tables** → **Create table**:
     - Table name: **`ims-audit-events`**
     - Partition key: **`eventId`** (String)
     - Table settings: Customize → Capacity mode: **On-demand** (PAY_PER_REQUEST) → **Create table**.

4. **Amazon SQS + Dead-Letter Queue (Fault-Tolerant Event Buffering)**
   - Search **SQS** → **Create queue** → Standard → Name: **`ims-events-dlq`** → Create. Copy its ARN.
   - **Create queue** again → Standard → Name: **`ims-events-queue`** → scroll to **Dead-letter queue** → Enable → select **`ims-events-dlq`**, Maximum receives: `3` → Create.
   - Copy the **URL** of `ims-events-queue` → **SAVE #3 (`SQS_URL`)**.

5. **AWS Systems Manager Parameter Store (Cloud Secret Config)**
   - Search **Systems Manager** → left menu **Parameter Store** → **Create parameter**:
     - Name: **`/ims-cloud/prod/JWT_SECRET`**
     - Type: **SecureString**
     - Value: `MastersCloudJwtSecret2026` → **Create parameter**.

---

## 3. Create 3-Tier Chained Security Groups & Amazon RDS PostgreSQL

1. **EC2 → Security Groups** (create in order):
   - **`ims-alb-sg`**: Inbound HTTP (`80`) from `0.0.0.0/0`
   - **`ims-ec2-sg`**: Inbound HTTP (`80`) from **`ims-alb-sg`** + SSH (`22`) from `0.0.0.0/0`
   - **`ims-rds-sg`**: Inbound PostgreSQL (`5432`) from **`ims-ec2-sg`**

2. **RDS → Databases → Create database**:
   - Standard create → **PostgreSQL** → Free tier / Sandbox (`db.t3.micro`)
   - Identifier: `inventory-db` | Username: `postgres` | Password: **`CloudMaster2026`**
   - Public access: **No** | Existing VPC SG: **`ims-rds-sg`** (remove `default`)
   - Expand **Additional configuration** → Initial database name: **`inventorydb`** → Create.
   - Once **Available**, copy **Endpoint** → **SAVE #4 (`RDS_ENDPOINT`)**.

---

## 4. Launch Template + ALB + Multi-AZ Auto Scaling Group

1. **EC2 → Launch Templates → Create launch template**:
   - Name: `ims-lt` | AMI: **Amazon Linux 2023** | Type: **`t3.small`** | Key: **`vockey`** | SG: **`ims-ec2-sg`** | Storage: **`16` GiB**.
   - **Advanced details**:
     - IAM instance profile: **`LabInstanceProfile`**
     - Metadata accessible: **Enabled** | Metadata version: **V2 only** | Metadata response hop limit: **`2`**
   - **User data** (replace the 4 `PASTE_...` values from SAVE #1–#4):
     ```bash
     #!/bin/bash
     set -euo pipefail

     dd if=/dev/zero of=/swapfile bs=128M count=16
     chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
     echo '/swapfile swap swap defaults 0 0' >> /etc/fstab

     dnf update -y && dnf install -y docker git
     systemctl enable --now docker && usermod -aG docker ec2-user

     mkdir -p /usr/local/lib/docker/cli-plugins
     curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 -o /usr/local/lib/docker/cli-plugins/docker-compose
     chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

     cd /home/ec2-user
     git clone https://github.com/mysanthosh/Inventory-Management-System.git app
     cd app

     cat <<EOF > .env.aws
     FRONTEND_URL=*
     DATABASE_URL=postgresql://postgres:CloudMaster2026@PASTE_RDS_ENDPOINT:5432/inventorydb
     AWS_REGION=us-east-1
     AWS_S3_BUCKET=PASTE_S3_BUCKET
     AWS_SNS_TOPIC_ARN=PASTE_SNS_ARN
     AWS_DYNAMODB_TABLE=ims-audit-events
     AWS_SQS_QUEUE_URL=PASTE_SQS_URL
     AWS_SSM_PREFIX=/ims-cloud/prod/
     CLOUDWATCH_METRICS_ENABLED=true
     CLOUDWATCH_NAMESPACE=InventoryManagement/CloudApp
     EOF

     chown -R ec2-user:ec2-user /home/ec2-user/app
     docker compose -f docker-compose.aws.yml up -d --build
     ```

2. **Target Group (`ims-tg`)**: Instances, HTTP `80`, Health check path **`/health`**.
3. **Application Load Balancer (`ims-alb`)**: Internet-facing, subnets `us-east-1a` & `us-east-1b`, SG `ims-alb-sg`, Port `80` → `ims-tg`. Copy **ALB DNS Name**.
4. **Auto Scaling Group (`ims-asg`)**: Launch template `ims-lt`, subnets `us-east-1a` & `us-east-1b`, attach `ims-tg`, ELB health checks (`300`s grace), Desired `2`, Min `1`, Max `3`, Target Tracking CPU `60%`.
5. Wait ~4–5 minutes until **`ims-tg` → Targets** shows **2 Healthy**.

---

## 5. Add Amazon CloudFront (Global CDN + Free HTTPS!)
1. Search **CloudFront** → **Create distribution**.
2. **Origin domain**: select your **`ims-alb`** Load Balancer from the dropdown.
3. **Protocol**: **HTTP only** (Port `80`).
4. **Viewer protocol policy**: **Redirect HTTP to HTTPS**.
5. **Allowed HTTP methods**: **`GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE`**.
6. **Cache key and origin requests**: choose **Cache policy = `CachingDisabled`** and **Origin request policy = `AllViewer`** *(ensures APIs and JWT auth headers pass straight through while giving you global edge TLS HTTPS!)*.
7. **Web Application Firewall (WAF)**: Do not enable security protections (keeps \$0 cost).
8. Click **Create distribution**. Wait ~3 minutes → open **`https://<YOUR-CLOUDFRONT-DOMAIN>`**!

---

## 6. Deploy the 2 Serverless AWS Lambda Functions
1. **`ims-s3-report-processor`** (Node.js 20.x, Role: **`LabRole`**):
   - Paste `lambda/s3ReportProcessor/index.mjs` → Deploy.
   - Env var: `AWS_SNS_TOPIC_ARN` = your SNS ARN.
   - Trigger: **S3** (`reports/` prefix).
2. **`ims-lowstock-evaluator`** (Node.js 20.x, Role: **`LabRole`**):
   - Paste `lambda/lowStockProcessor/index.mjs` → Deploy.
   - Env var: `AWS_DYNAMODB_TABLE` = `ims-audit-events`.
   - Trigger: **SQS** (`ims-events-queue`)!

---

## 7. Run Quantitative Benchmarks for Your Master's Report
```powershell
cd "C:\Users\karna\Desktop\Cloud Computing Project"
node load-test/benchmark.js --url https://<YOUR-CLOUDFRONT-DOMAIN> --requests 400 --concurrency 40 --auth
```
