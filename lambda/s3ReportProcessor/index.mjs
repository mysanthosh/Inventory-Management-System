/**
 * AWS Lambda Function: S3 Report Audit Processor (Node.js 20.x runtime)
 * Trigger: Amazon S3 PutObject (Prefix: reports/)
 * Role: LabRole (AWS Academy) or IAM Role with SNS Publish + CloudWatch Logs
 * Env Vars: AWS_SNS_TOPIC_ARN
 */
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const sns = new SNSClient({ region: process.env.AWS_REGION || 'us-east-1' });

export const handler = async (event) => {
  const results = [];

  for (const record of event.Records || []) {
    const bucket = record.s3?.bucket?.name;
    const key = decodeURIComponent((record.s3?.object?.key || '').replace(/\+/g, ' '));
    const sizeBytes = record.s3?.object?.size || 0;
    const eventTime = record.eventTime || new Date().toISOString();

    const parts = key.split('/');
    const reportType = parts.length >= 2 ? parts[1] : 'general';
    const filename = parts[parts.length - 1];

    const auditEntry = {
      level: 'AUDIT',
      service: 'IMS-Lambda-S3ReportProcessor',
      bucket,
      key,
      reportType,
      filename,
      sizeKb: Number((sizeBytes / 1024).toFixed(2)),
      eventTime,
    };

    // Structured JSON log captured automatically by Amazon CloudWatch Logs Insights
    console.log(JSON.stringify(auditEntry));

    if (process.env.AWS_SNS_TOPIC_ARN) {
      await sns.send(
        new PublishCommand({
          TopicArn: process.env.AWS_SNS_TOPIC_ARN,
          Subject: `[IMS S3 Archive] New ${reportType} report stored`,
          Message: `A new inventory report has been archived to Amazon S3.\n\nBucket: ${bucket}\nFile: ${filename}\nType: ${reportType}\nSize: ${auditEntry.sizeKb} KB\nTimestamp: ${eventTime}`,
        })
      );
    }

    results.push(auditEntry);
  }

  return {
    statusCode: 200,
    body: JSON.stringify({ processed: results.length, records: results }),
  };
};
