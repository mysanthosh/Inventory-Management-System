# Inventory Management System — AWS Cloud Computing Project

A full-stack, cloud-native **Inventory Management System** designed for deployment on **Amazon Web Services (AWS)** using a 3-tier cloud architecture.

## AWS 3-Tier Cloud Architecture

```text
Users (Browser)
   │  HTTPS
   ▼
[AWS Amplify]  (React + Vite Frontend, CI/CD from GitHub)
   │  HTTPS /api/*
   ▼
[Amazon EC2 / AWS Elastic Beanstalk / App Runner]  (Dockerized Node.js + Express API)
   │
   ├──► [Amazon RDS (PostgreSQL)]  — Managed Relational Database (DBaaS)
   ├──► [Amazon S3]                — Cloud Storage for Exported PDF/Excel Reports
   ├──► [Amazon SES / SMTP]        — Password Reset & Onboarding Emails
   └──► [Amazon CloudWatch]        — Application Logs & /health Uptime Monitoring
```

## Key Features

- **Role-Based Access Control (RBAC)**: `Admin`, `Editor` (Staff), and `Viewer` (Manager) roles.
- **Security**: JWT authentication, 30-minute inactivity timeout, immediate session revocation upon user deactivation, bcrypt password hashing.
- **Interactive Dashboard**: Clickable **Total Products** and **Total Categories** breakdown modals, 7-day movement trend chart, low-stock alerts, quick stock adjuster, and live Cloud Status indicator.
- **Stock In & Waste-Aware Stock Out**: Prevents negative inventory and formally tracks deduction reasons (`Sale / Dispatch`, `Waste / Spillage`, `Damaged / Broken`, `Expired`, `Inventory Correction`).
- **Cloud-Enabled Reports**: Generates styled Excel and PDF reports; automatically archives copies to **Amazon S3** with pre-signed download URLs when `AWS_S3_BUCKET` is configured.
- **Cloud-Native Ready**: Supports **Amazon RDS PostgreSQL** in the cloud and **SQLite** for zero-config local development, plus Docker, GitHub Actions CI/CD, AWS Amplify, and AWS CloudFormation templates.

## Quick Start (Local Development)

### Option 1: Docker Compose (Exact Cloud Stack with PostgreSQL)
```bash
docker compose up --build
```
- Frontend: `http://localhost:8080`
- Backend API: `http://localhost:5000`

### Option 2: Standard Local Node.js (Zero-Config SQLite)
1. **Backend**:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
2. **Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`

## Default Administrator Login
- **Email**: `admin@warehouse.com`
- **Password**: `Admin@123456`

## AWS Deployment
See [AWS_DEPLOYMENT_GUIDE.md](./AWS_DEPLOYMENT_GUIDE.md) for the complete step-by-step walkthrough covering **AWS Free Tier** and **AWS Academy Learner Lab**.
