# Complete From-Scratch Checklist: GitHub → AWS Academy Learner Lab

**Local Project Folder:** `C:\Users\karna\Desktop\Cloud Computing Project`
**GitHub Repository:** `https://github.com/mysanthosh/Inventory-Management-System`
**AWS Region:** `us-east-1` (N. Virginia)

---

## PART 1: Push Your Code to GitHub

### Method A: PowerShell (Recommended)
1. Make sure no VPN is blocking GitHub (or use a phone hotspot if campus Wi-Fi blocks port 443).
2. Open **PowerShell** and run:
   ```powershell
   cd "C:\Users\karna\Desktop\Cloud Computing Project"
   git config --global --unset http.proxy
   git config --global --unset https.proxy
   git init
   git config user.name "mysanthosh"
   git config user.email "mysanthosh@users.noreply.github.com"
   git add -A
   git commit -m "Master's AWS Cloud Computing Inventory Management System"
   git branch -M main
   git remote remove origin 2>$null
   git remote add origin https://github.com/mysanthosh/Inventory-Management-System.git
   git push -u origin main
   ```
   *(If prompted by a GitHub login popup, click **Sign in with your browser**. If GitHub rejects because of an existing README, run `git push -u origin main --force`.)*

### Method B: Browser Drag-and-Drop (If Wi-Fi Blocks Git CLI)
1. Open `https://github.com/mysanthosh/Inventory-Management-System` in your browser.
2. Click **uploading an existing file** (or **Add file → Upload files**).
3. Open `C:\Users\karna\Desktop\Cloud Computing Project`, select **all files & folders** (`Ctrl+A`, skip `.git` if visible), drag them into GitHub, and click **Commit changes**.

**Verify:** Refresh `https://github.com/mysanthosh/Inventory-Management-System` and confirm `backend/`, `frontend/`, `infra/`, `lambda/`, `load-test/`, and `docker-compose.aws.yml` are visible.

---

## PART 2: Start AWS Academy Learner Lab

1. Open **AWS Academy Learner Lab** → click **Start Lab**.
2. Wait for the green indicator → click **AWS**.
3. Confirm top-right region is **N. Virginia (`us-east-1`)**.

---

## PART 3: Create Amazon S3 Bucket (Report Archival)

1. Search **S3** → **Create bucket**.
2. **Bucket name:** `ims-reports-mysanthosh-2026` *(must be lowercase and globally unique)*.
3. Keep **Block all public access** checked and **SSE-S3 (AES-256)** encryption enabled.
4. Click **Create bucket**.
   - **Save Value #1 (`S3_BUCKET`):** `ims-reports-mysanthosh-2026`

---

## PART 4: Create Amazon SNS Topic (Email + Lambda Alerts)

1. Search **SNS** → **Topics** → **Create topic**.
2. Type: **Standard** | Name: **`ims-inventory-alerts`** → **Create topic**.
3. Copy the **ARN** (e.g. `arn:aws:sns:us-east-1:123456789012:ims-inventory-alerts`).
   - **Save Value #2 (`SNS_ARN`):** *paste ARN here*
4. Click **Create subscription**:
   - Protocol: **Email**
   - Endpoint: *your email address*
   - Click **Create subscription**.
5. Open your email inbox and click **Confirm subscription**.

---

## PART 5: Create 3-Tier Chained Security Groups

Search **EC2** → left menu **Security Groups** → create 3 groups in this order:

1. **`ims-alb-sg`** (Load Balancer SG):
   - Inbound: **HTTP (80)** from **`0.0.0.0/0`**
2. **`ims-ec2-sg`** (Backend/Frontend Docker Nodes SG):
   - Inbound 1: **HTTP (80)** from **`ims-alb-sg`** *(select the SG ID from the dropdown)*
   - Inbound 2: **SSH (22)** from **`0.0.0.0/0`**
3. **`ims-rds-sg`** (Private Database SG):
   - Inbound: **PostgreSQL (5432)** from **`ims-ec2-sg`** *(select the SG ID from the dropdown)*

---

## PART 6: Create Amazon RDS PostgreSQL Database

1. Search **RDS** → **Databases** → **Create database**.
2. **Standard create** → **PostgreSQL** → **Free tier** *(or **Sandbox** → `db.t3.micro`)*.
3. Settings:
   - DB instance identifier: **`inventory-db`**
   - Master username: **`postgres`**
   - Master password: **`CloudMaster2026`**
4. Connectivity:
   - Public access: **No**
   - Existing VPC security groups: remove `default`, select **`ims-rds-sg`**.
5. Expand **Additional configuration**:
   - Initial database name: **`inventorydb`**
6. Click **Create database** (~4 mins). Once **Available**, click `inventory-db` and copy its **Endpoint**.
   - **Save Value #3 (`RDS_ENDPOINT`):** *e.g. `inventory-db.xxxxxx.us-east-1.rds.amazonaws.com`*

---

## PART 7: Create EC2 Launch Template (Auto-Deploys Docker on Every Node)

1. Search **EC2** → **Launch Templates** → **Create launch template**.
2. Name: **`ims-lt`**
3. AMI: **Amazon Linux 2023 AMI**
4. Instance type: **`t3.small`**
5. Key pair: **`vockey`**
6. Network settings → Security groups: **`ims-ec2-sg`**
7. Storage: **`16`** GiB (`gp3`)
8. Expand **Advanced details**:
   - **IAM instance profile:** **`LabInstanceProfile`**
   - **Metadata accessible:** **Enabled**
   - **Metadata version:** **V2 only (token required)**
   - **Metadata response hop limit:** **`2`**
9. Scroll to **User data** and paste this script (replace ONLY the 3 `PASTE_...` placeholders):
   ```bash
   #!/bin/bash
   set -euo pipefail

   dd if=/dev/zero of=/swapfile bs=128M count=16
   chmod 600 /swapfile
   mkswap /swapfile
   swapon /swapfile
   echo '/swapfile swap swap defaults 0 0' >> /etc/fstab

   dnf update -y
   dnf install -y docker git
   systemctl enable --now docker
   usermod -aG docker ec2-user

   mkdir -p /usr/local/lib/docker/cli-plugins
   curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 -o /usr/local/lib/docker/cli-plugins/docker-compose
   chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

   cd /home/ec2-user
   git clone https://github.com/mysanthosh/Inventory-Management-System.git app
   cd app

   cat <<EOF > .env.aws
   FRONTEND_URL=*
   JWT_SECRET=MastersCloudJwtSecret2026
   DATABASE_URL=postgresql://postgres:CloudMaster2026@PASTE_RDS_ENDPOINT:5432/inventorydb
   AWS_REGION=us-east-1
   AWS_S3_BUCKET=PASTE_S3_BUCKET
   AWS_SNS_TOPIC_ARN=PASTE_SNS_ARN
   CLOUDWATCH_METRICS_ENABLED=true
   CLOUDWATCH_NAMESPACE=InventoryManagement/CloudApp
   EOF

   chown -R ec2-user:ec2-user /home/ec2-user/app
   docker compose -f docker-compose.aws.yml up -d --build
   ```
10. Click **Create launch template**.

---

## PART 8: Create Target Group, Application Load Balancer & Auto Scaling Group

### 8A. Target Group
1. **EC2 → Target Groups → Create target group**.
2. Target type: **Instances** | Name: **`ims-tg`** | Protocol: **HTTP** | Port: **`80`**.
3. Health check path: **`/health`**.
4. Click **Next** → **Create target group**.

### 8B. Application Load Balancer (ALB)
1. **EC2 → Load Balancers → Create load balancer → Application Load Balancer**.
2. Name: **`ims-alb`** | Scheme: **Internet-facing**.
3. Subnets: select **`us-east-1a`** and **`us-east-1b`**.
4. Security groups: remove `default`, select **`ims-alb-sg`**.
5. Listener HTTP `80` → Forward to **`ims-tg`**.
6. Click **Create load balancer**. Copy the **DNS name** (e.g. `ims-alb-xxxx.us-east-1.elb.amazonaws.com`).

### 8C. Auto Scaling Group (2 AZs + CPU Scaling Policy)
1. **EC2 → Auto Scaling Groups → Create Auto Scaling group**.
2. Name: **`ims-asg`** | Launch template: **`ims-lt`** → **Next**.
3. Subnets: select **`us-east-1a`** and **`us-east-1b`** → **Next**.
4. Attach to existing load balancer → **`ims-tg`**.
5. Turn on **ELB health checks** | Grace period: **`300`** seconds → **Next**.
6. Group size: Desired = **`2`**, Min = **`1`**, Max = **`3`**.
7. Scaling policy: **Target tracking** → **Average CPU utilization** → Target = **`60`** → **Create Auto Scaling group**.

*Wait ~4–5 minutes until **Target Groups → `ims-tg` → Targets** shows **2 Healthy** instances.*

---

## PART 9: Deploy the 2 Serverless AWS Lambda Functions

1. **Lambda 1 (`ims-s3-report-processor`)**:
   - **Lambda → Create function → Author from scratch** → Name: `ims-s3-report-processor`, Runtime: **Node.js 20.x**, Existing role: **`LabRole`**.
   - Copy/paste `lambda/s3ReportProcessor/index.mjs` into `index.mjs` → **Deploy**.
   - **Configuration → Environment variables** → add `AWS_SNS_TOPIC_ARN` = *(your SNS ARN)* → **Save**.
   - **+ Add trigger → S3** → pick your bucket, Prefix: **`reports/`** → check acknowledgement → **Add**.
2. **Lambda 2 (`ims-lowstock-evaluator`)**:
   - **Lambda → Create function → Author from scratch** → Name: `ims-lowstock-evaluator`, Runtime: **Node.js 20.x**, Existing role: **`LabRole`**.
   - Copy/paste `lambda/lowStockProcessor/index.mjs` into `index.mjs` → **Deploy**.
   - **+ Add trigger → SNS** → pick **`ims-inventory-alerts`** → **Add**.

---

## PART 10: Test Your Live Cloud App & Run Benchmarks for Your Report

1. Open **`http://<YOUR-ALB-DNS-NAME>`** in your browser.
2. Login: **`admin@warehouse.com`** / **`Admin@123456`**.
3. Verify all Master’s features:
   - **Cloud Telemetry** → click **Probe ALB (5x)** → confirm **2 distinct EC2 Instance IDs** across `us-east-1a` & `us-east-1b`.
   - Click **Trigger Test SNS Alert** → verify email arrives in your inbox.
   - **Stock Out (Deduct)** → log a **`Waste / Spillage`** event → verify email alert + Waste Analytics chart.
   - **Reports** → click **Download PDF** → verify file appears in **Amazon S3** + S3 Archive table + Lambda CloudWatch Logs.
4. Run your quantitative performance benchmark from PowerShell (run once with ASG Desired=`1` and once with ASG Desired=`2` for your thesis tables):
   ```powershell
   cd "C:\Users\karna\Desktop\Cloud Computing Project"
   node load-test/benchmark.js --url http://<YOUR-ALB-DNS-NAME> --requests 400 --concurrency 40 --auth
   ```
