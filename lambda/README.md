# AWS Lambda Serverless Event Processors

Both functions run on **Node.js 20.x** (where AWS SDK v3 for SNS, CloudWatch, and DynamoDB is pre-installed in the AWS Lambda runtime—zero `npm install` or zipping required!).

## 1. `s3ReportProcessor/index.mjs`
- **Trigger**: Amazon S3 (`ObjectCreated` events on prefix `reports/`)
- **Role**: `LabRole`
- **Environment Variable**: `AWS_SNS_TOPIC_ARN`
- **What it does**: Logs structured report audit JSON to CloudWatch Logs and notifies managers via Amazon SNS whenever a PDF/Excel report is archived in S3.

## 2. `lowStockProcessor/index.mjs`
- **Trigger**: **Amazon SQS** (`ims-events-queue` with Dead-Letter Queue) *and/or* **Amazon SNS** (`ims-inventory-alerts`)
- **Role**: `LabRole`
- **Environment Variable**: `AWS_DYNAMODB_TABLE` = `ims-audit-events`
- **What it does**: Consumes low-stock & waste events asynchronously, calculates recommended reorder quantities or quality-inspection flags, writes the serverless audit recommendation directly into **Amazon DynamoDB**, and emits `LambdaProcessedEvents` custom metrics to **CloudWatch**.
