# AWS Deployment Guide — Inventory Management System

This guide walks you step-by-step through deploying the **Inventory Management System** on **Amazon Web Services (AWS)** using **Free Tier** resources (and includes notes for **AWS Academy Learner Lab**).

---

## Step 0: Protect Your Account from Unexpected Charges (Personal AWS Only)

1. Open **AWS Billing & Cost Management → Budgets → Create budget**.
2. Choose **Zero spend budget** (alerts you if estimated spend exceeds \$0.01).
3. Enter your email address and create the budget.

---

## Step 1: Push the Project to GitHub

Open a terminal inside `C:\Users\karna\Desktop\Cloud Computing Project`:

```bash
git init
git add .
git commit -m "Initial AWS cloud-ready Inventory Management System"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/inventory-cloud-aws.git
git push -u origin main
```

---

## Step 2: Provision S3 & Security Groups (AWS CloudFormation — IaC)

*If you are on a **Personal AWS Free Tier** account:*
1. Open **AWS CloudFormation → Create stack → With new resources**.
2. Upload `infra/cloudformation-template.yaml`.
3. Select your default **VPC ID** and click **Submit**.
4. Once `CREATE_COMPLETE`, open the **Outputs** tab and note:
   - `ReportsBucketName`
   - `BackendSecurityGroupId`
   - `DatabaseSecurityGroupId`
   - `BackendInstanceProfileName`

*If you are on **AWS Academy Learner Lab** (where IAM role creation is restricted):*
- Create a private **S3 bucket** manually (`inventory-reports-<yourname>`), create two Security Groups (`ims-backend-sg` opening ports 80/443/5000 and `ims-rds-sg` opening port 5432 **only** to `ims-backend-sg`), and attach the pre-built **`LabInstanceProfile` / `LabRole`** to your EC2 instance.

---

## Step 3: Launch Managed Database — Amazon RDS (PostgreSQL)

1. Go to **Amazon RDS → Databases → Create database**.
2. Choose **Standard create** → **PostgreSQL**.
3. Template: **Free tier** (`db.t3.micro` or `db.t4g.micro`).
4. Settings:
   - DB instance identifier: `inventory-db`
   - Master username: `postgres`
   - Master password: *(choose a strong password and save it)*
5. Connectivity:
   - Public access: **No** (keeps your database private inside the VPC!)
   - VPC security group: select **`DatabaseSecurityGroupId`** (from Step 2).
6. Additional configuration:
   - Initial database name: `inventorydb`
7. Click **Create database** and copy the **Endpoint** once its status becomes **Available**.

Your `DATABASE_URL` will look like:
```text
postgresql://postgres:YOUR_PASSWORD@inventory-db.xxxxxx.us-east-1.rds.amazonaws.com:5432/inventorydb
```

---

## Step 4: Deploy the Dockerized Backend on Amazon EC2 (Free Tier)

1. Go to **Amazon EC2 → Launch instances**:
   - Name: `ims-backend-server`
   - AMI: **Amazon Linux 2023** (Free tier eligible)
   - Instance type: **`t2.micro`** or **`t3.micro`** (Free tier eligible)
   - Key pair: create/select your `.pem` key
   - Network settings → Security group: select **`BackendSecurityGroupId`** (also allow SSH port 22 from **My IP**).
   - Advanced details → IAM instance profile: select **`BackendInstanceProfileName`** (or **`LabInstanceProfile`** on AWS Academy).
2. SSH into your EC2 instance and install Docker:
   ```bash
   sudo dnf update -y
   sudo dnf install -y docker git
   sudo systemctl enable --now docker
   sudo usermod -aG docker ec2-user
   # Log out and SSH back in so the docker group takes effect
   ```
3. Clone your repo and run the backend container:
   ```bash
   git clone https://github.com/<YOUR_USERNAME>/inventory-cloud-aws.git
   cd inventory-cloud-aws/backend
   docker build -t ims-backend .

   docker run -d --name ims-backend --restart unless-stopped \
     -p 80:5000 \
     -e NODE_ENV=production \
     -e PORT=5000 \
     -e FRONTEND_URL="https://<YOUR_AMPLIFY_DOMAIN>" \
     -e JWT_SECRET="<STRONG_RANDOM_SECRET>" \
     -e DB_DIALECT=postgres \
     -e DATABASE_URL="postgresql://postgres:<PASSWORD>@<RDS_ENDPOINT>:5432/inventorydb" \
     -e DB_SSL=true \
     -e AWS_REGION=us-east-1 \
     -e AWS_S3_BUCKET="<YOUR_S3_BUCKET_NAME>" \
     ims-backend
   ```
4. Verify your cloud API health check:
   Open `http://<YOUR_EC2_PUBLIC_IP>/health` — you should see JSON confirming `"database": "Amazon RDS / PostgreSQL"` and `"s3ArchiveEnabled": true`.

---

## Step 5: Deploy the React Frontend on AWS Amplify

1. Open **AWS Amplify → Create new app → GitHub**.
2. Select your repository and branch (`main`).
3. Amplify automatically detects the `amplify.yml` file at the root of the repo (`appRoot: frontend`).
4. Under **Environment variables**, add:
   - `VITE_API_URL` = `http://<YOUR_EC2_PUBLIC_IP>` *(or your HTTPS domain if you put CloudFront/ALB in front of EC2)*
5. Click **Save and deploy**.
6. Once Amplify finishes, copy your live `https://main.xxxxx.amplifyapp.com` URL and update `FRONTEND_URL` on your EC2 container so CORS allows your live domain.

*(Tip: Because AWS Amplify serves over HTTPS, browsers block mixed-content HTTP API calls. For a full HTTPS demo, place an **AWS Application Load Balancer** or **CloudFront distribution** in front of EC2—or run the frontend Nginx container alongside the backend via `docker compose up -d` directly on EC2 port 80.)*

---

## Step 6: Verify Everything in Your Cloud Presentation

1. **Dashboard**: Show the top-right **AWS Cloud Status** badge (`AWS Region` • `Amazon RDS / PostgreSQL` • `S3 Archival: Connected`).
2. **Interactive Modals**: Click **Total Products** and **Total Categories** on the dashboard.
3. **Waste Tracking**: Open **Stock Out (Deduct)**, select `Waste / Spillage`, log a waste event, and verify it persists in **Amazon RDS**.
4. **Amazon S3 Archival**: Open **Reports**, click **Download PDF** or **Download Excel**, then show the newly archived file appearing in the **Amazon S3 Report Archives** table with a live pre-signed S3 download link!
5. **CloudWatch / Health**: Show `/health` and your GitHub Actions CI/CD green build badge.
