# AWS Lambda Serverless Event Processors

Both functions use **Node.js 20.x** (where `@aws-sdk/client-sns` and `@aws-sdk/client-cloudwatch` are pre-installed in the AWS Lambda runtime—zero `npm install` or zipping required!).

## 1. `s3ReportProcessor/index.mjs`
- **Trigger**: Amazon S3 (`ObjectCreated` events on prefix `reports/`)
- **What it does**: Logs structured report audit metadata to CloudWatch Logs Insights and notifies managers via Amazon SNS whenever an Excel/PDF report is uploaded.
- **How to deploy in AWS Academy Console (2 minutes)**:
  1. Go to **AWS Lambda → Create function → Author from scratch**.
  2. Name: `ims-s3-report-processor`, Runtime: **Node.js 20.x**.
  3. Permissions → Use an existing role → **`LabRole`**.
  4. Paste `s3ReportProcessor/index.mjs` into `index.mjs` and click **Deploy**.
  5. Under **Configuration → Environment variables**, set `AWS_SNS_TOPIC_ARN` to your SNS topic ARN.
  6. Click **Add trigger → S3** → select your reports bucket, prefix `reports/`, and click **Add**.

## 2. `lowStockProcessor/index.mjs`
- **Trigger**: Amazon SNS Topic (`ims-inventory-alerts`)
- **What it does**: Asynchronously computes suggested reorder quantities when stock breaches threshold (or flags quality inspections for waste events) and emits custom CloudWatch metrics (`LambdaProcessedEvents`).
- **How to deploy in AWS Academy Console (2 minutes)**:
  1. Go to **AWS Lambda → Create function → Author from scratch**.
  2. Name: `ims-lowstock-evaluator`, Runtime: **Node.js 20.x**, Existing role: **`LabRole`**.
  3. Paste `lowStockProcessor/index.mjs` into `index.mjs` and click **Deploy**.
  4. Click **Add trigger → SNS** → select your `ims-inventory-alerts` SNS topic and click **Add**.
