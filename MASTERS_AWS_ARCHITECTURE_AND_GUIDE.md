# Master's-Level Cloud Computing Architecture & Deployment Guide

This document describes the postgraduate-grade **Multi-Tier, Elastic, Event-Driven AWS Architecture** implemented for the **Inventory Management System**, tailored for **AWS Academy Learner Lab** (`us-east-1`).

---

## 1. System Architecture Overview

```text
                        Users / Benchmark Load Generator
                                       │
                                       ▼
                     [Application Load Balancer (ALB)]
                       Health Checks: GET /health (200)
                        /                            \
         us-east-1a    /                              \    us-east-1b
                      ▼                                ▼
          [EC2 Node 1 (Docker)]  ◄── Auto Scaling ──► [EC2 Node 2 (Docker)]
          Nginx + Node.js API     (Target CPU: 60%)   Nginx + Node.js API
                      │                                │
                      └───────┬───────────┬────────────┘
                              │           │
                              ▼           ▼
                    [Amazon RDS]     [Amazon S3] ──(ObjectCreated)──► [AWS Lambda: S3ReportProcessor]
                    PostgreSQL 16    Encrypted PDF/Excel                       │
                    (Private SG)     (Pre-signed URLs)                         ▼
                                                                      [Amazon SNS Topic]
                                                                      (Email + Lambda)
                                                                               │
                                                                               ▼
                                                             [AWS Lambda: LowStockEvaluator]
                                                                               │
                                                                               ▼
                                                                    [Amazon CloudWatch]
                                                               (Custom Metrics + Alarms)
```

---

## 2. Cloud Computing Principles Demonstrated (For Report & Viva)

| Cloud Principle | Implementation in This Project |
| :--- | :--- |
| **High Availability (HA)** | Stateless containers deployed across **2 Availability Zones** (`us-east-1a`, `us-east-1b`) behind an **Application Load Balancer (ALB)**. |
| **Elasticity (Horizontal Auto-Scaling)** | **EC2 Auto Scaling Group** with Target Tracking Scaling Policy (`ASGAverageCPUUtilization = 60%`, min=1, desired=2, max=3). |
| **Stateless Compute + Shared State** | JWT sessions (`UserSessions`) and inventory data live in **Amazon RDS PostgreSQL**, so requests routed across different EC2 nodes never lose login sessions. |
| **Defense-in-Depth Network Security** | Chained Security Groups: `Internet -> ALB SG (80) -> EC2 SG (80 only from ALB SG) -> RDS SG (5432 only from EC2 SG)`. Database has `PublicAccess = No`. |
| **Zero-Secret IAM Authentication** | Uses EC2 **IAM Instance Profile (`LabInstanceProfile`)** and **IMDSv2** (`http_put_response_hop_limit = 2`) — zero hardcoded AWS keys in source code. |
| **Event-Driven Serverless Computing** | **Amazon SNS** + **AWS Lambda** (`lambda/s3ReportProcessor`, `lambda/lowStockProcessor`) asynchronously process report uploads, waste events, and reorder calculations. |
| **Observability & Telemetry** | **Amazon CloudWatch** Custom Metrics (`ApiLatencyMs`, `StockOutTransactions`, `WasteEvents`, `LowStockAlerts`) + structured JSON logs + live `/cloud-monitor` UI. |
| **Infrastructure as Code (IaC)** | Full **Terraform** (`infra/terraform/`) and **CloudFormation** (`infra/cloudformation-template.yaml`) blueprints + **GitHub Actions CI/CD** (`.github/workflows/ci-cd.yml`). |

---

## 3. Deploying in AWS Academy Learner Lab

### Option A: Automated One-Command Provisioning via Terraform (Impressive for Master's!)
1. Push this project to a **public GitHub repository** (`https://github.com/<USER>/inventory-cloud-aws.git`).
2. In **AWS Academy Learner Lab**, click **AWS Details → Show** (AWS CLI credentials) and paste them into `~/.aws/credentials` locally.
3. Run inside `infra/terraform`:
   ```powershell
   terraform init
   terraform apply `
     -var="github_repo_url=https://github.com/<USER>/inventory-cloud-aws.git" `
     -var="db_password=CloudMaster2026" `
     -var="jwt_secret=SuperStrongMastersJwtSecret2026" `
     -var="alert_email=your.email@university.edu"
   ```
4. Wait ~6–8 minutes for RDS + ALB + 2 EC2 Auto-Scaled nodes to finish bootstrapping, then open the printed `alb_url`!
5. Deploy the two serverless functions in `lambda/` using `LabRole` (see `lambda/README.md`).

### Option B: Manual AWS Console Setup (If Terraform CLI is unavailable)
1. **S3**: Create private bucket `ims-reports-<yourname>-2026` in `us-east-1`.
2. **SNS**: Create Standard topic `ims-inventory-alerts`, add an **Email** subscription, and click **Confirm subscription** in your inbox.
3. **Security Groups**: Create `ims-alb-sg` (80 from `0.0.0.0/0`), `ims-ec2-sg` (80 from `ims-alb-sg`, 22 from `0.0.0.0/0`), and `ims-rds-sg` (5432 from `ims-ec2-sg`).
4. **RDS**: Launch PostgreSQL (`db.t3.micro`, DB name `inventorydb`, Public Access: **No**, SG: `ims-rds-sg`).
5. **Launch Template + Auto Scaling Group + ALB**:
   - In EC2 Launch Template, select **Amazon Linux 2023**, `t3.small`, `vockey`, `ims-ec2-sg`, `16 GiB` gp3, **IAM Instance Profile = `LabInstanceProfile`**, **Metadata response hop limit = `2`**, and paste `infra/terraform/user_data.sh.tpl` (with your values filled in) into **User data**.
   - Create an **Application Load Balancer** (`ims-alb`, SG: `ims-alb-sg`) forwarding Port 80 to Target Group `ims-tg` (health check path `/health`).
   - Create an **Auto Scaling Group** across 2 subnets (`us-east-1a`, `us-east-1b`), Desired = `2`, Min = `1`, Max = `3`, attached to `ims-tg`, with CPU Target Tracking = `60%`.
6. **AWS Lambda**: Deploy `lambda/s3ReportProcessor/index.mjs` (S3 trigger) and `lambda/lowStockProcessor/index.mjs` (SNS trigger) with `LabRole`.

---

## 4. Quantitative Performance Evaluation (For Your Master's Report)

Run the built-in benchmark tool (`load-test/benchmark.js`) against two configurations so you can report real experimental results:

1. **Experiment 1 — Single EC2 Node Baseline (ASG Desired = 1)**:
   ```bash
   node load-test/benchmark.js --url http://<ALB-DNS> --requests 400 --concurrency 40 --auth
   ```
2. **Experiment 2 — Horizontally Scaled Cluster (ASG Desired = 2 across 2 AZs)**:
   ```bash
   node load-test/benchmark.js --url http://<ALB-DNS> --requests 400 --concurrency 40 --auth
   ```

The script automatically saves `.json` and `.csv` reports containing:
- **Throughput (Requests/sec)**
- **Latency Percentiles (p50, p95, p99, Average, Max in ms)**
- **Error Rate (%)**
- **Exact ALB Load Distribution** across `i-xxxx (us-east-1a)` vs. `i-yyyy (us-east-1b)`!

---

## 5. Suggested Master's Report Chapter Structure

1. **Introduction & Problem Statement**: Inventory inaccuracies, unrecorded waste, and limitations of monolithic local deployments.
2. **Cloud Architecture Design**: 3-Tier Multi-AZ architecture diagram, stateless compute design, security group chaining, and IAM least privilege.
3. **Database & Storage Engineering**: Relational ACID schema (ERD) on Amazon RDS PostgreSQL vs. Object Storage on Amazon S3 with pre-signed URLs.
4. **Serverless Event-Driven Workflows**: Decoupled SNS + Lambda architecture for low-stock replenishment and report archival auditing.
5. **DevOps, Containerization & IaC**: Docker multi-stage builds, Terraform IaC, GitHub Actions CI/CD, and CloudWatch custom telemetry.
6. **Experimental Evaluation**: 1-Node vs. 2-Node ALB benchmark tables & graphs (Throughput, p95/p99 Latency, ALB distribution, Auto-Scaling reaction time).
7. **Cost Analysis & Future Work**: Hourly Learner Lab cost breakdown (~ \$0.06/hr for 2-node cluster + RDS), plus future enhancements (Multi-AZ RDS failover, AWS WAF, ElastiCache Redis).
