/**
 * AWS Lambda Function: Low-Stock & Waste Event Evaluator (Node.js 20.x runtime)
 * Triggers: Amazon SQS (recommended, with DLQ) OR Amazon SNS Topic Subscription
 * Role: LabRole (AWS Academy) or IAM Role with DynamoDB PutItem + CloudWatch PutMetricData
 * Env Vars: AWS_DYNAMODB_TABLE (e.g. ims-audit-events), CLOUDWATCH_NAMESPACE
 */
import crypto from 'crypto';
import { CloudWatchClient, PutMetricDataCommand } from '@aws-sdk/client-cloudwatch';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';

const region = process.env.AWS_REGION || 'us-east-1';
const cw = new CloudWatchClient({ region });
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region }));
const NAMESPACE = process.env.CLOUDWATCH_NAMESPACE || 'InventoryManagement/CloudApp';
const DYNAMO_TABLE = (process.env.AWS_DYNAMODB_TABLE || '').trim();

function extractPayload(record) {
  // Supports both SQS (direct or SNS->SQS fan-out) and direct SNS triggers
  if (record.body) {
    try {
      const parsed = JSON.parse(record.body);
      if (parsed.Message) return JSON.parse(parsed.Message);
      return parsed;
    } catch {
      return { raw: record.body };
    }
  }
  if (record.Sns?.Message) {
    try {
      return JSON.parse(record.Sns.Message);
    } catch {
      return { raw: record.Sns.Message };
    }
  }
  return {};
}

export const handler = async (event) => {
  const processed = [];

  for (const record of event.Records || []) {
    const payload = extractPayload(record);
    const eventType = payload.eventType || payload.jobType || 'UNKNOWN';
    let recommendation = null;

    if (eventType === 'LOW_STOCK_ALERT' || eventType === 'REORDER_EVALUATION_JOB') {
      const threshold = Number(payload.lowStockThreshold || 10);
      const currentQty = Number(payload.currentQuantity || 0);
      const suggestedOrderQty = Math.max(threshold * 2 - currentQty, threshold);
      recommendation = {
        action: 'CREATE_PURCHASE_ORDER',
        sku: payload.sku,
        productName: payload.productName,
        currentQuantity: currentQty,
        suggestedReorderQuantity: suggestedOrderQty,
        priority: currentQty === 0 ? 'CRITICAL' : 'HIGH',
      };
    } else if (eventType === 'WASTE_EVENT' || eventType === 'WASTE_AUDIT_JOB') {
      recommendation = {
        action: 'LOG_QUALITY_INSPECTION',
        sku: payload.sku,
        productName: payload.productName,
        reason: payload.reason,
        quantityLost: payload.quantityLost,
        priority: Number(payload.quantityLost || 0) >= 10 ? 'HIGH' : 'MEDIUM',
      };
    }

    console.log(
      JSON.stringify({
        level: 'INFO',
        service: 'IMS-Lambda-EventEvaluator',
        eventType,
        recommendation,
        processedAt: new Date().toISOString(),
      })
    );

    // Persist Lambda recommendation into Amazon DynamoDB (Polyglot NoSQL Audit Table)
    if (DYNAMO_TABLE && recommendation) {
      try {
        await ddb.send(
          new PutCommand({
            TableName: DYNAMO_TABLE,
            Item: {
              eventId: crypto.randomUUID(),
              timestamp: new Date().toISOString(),
              eventType: `LAMBDA_${recommendation.action}`,
              actor: 'AWS Lambda Evaluator',
              sku: recommendation.sku || 'N/A',
              productName: recommendation.productName || 'N/A',
              quantityDelta: Number(recommendation.suggestedReorderQuantity || -Number(recommendation.quantityLost || 0)),
              details: JSON.stringify(recommendation),
              servingNode: 'aws-lambda-serverless',
            },
          })
        );
      } catch (err) {
        console.error('DynamoDB PutItem error:', err.message);
      }
    }

    // Emit custom CloudWatch metric
    try {
      await cw.send(
        new PutMetricDataCommand({
          Namespace: NAMESPACE,
          MetricData: [
            {
              MetricName: 'LambdaProcessedEvents',
              Value: 1,
              Unit: 'Count',
              Dimensions: [{ Name: 'EventType', Value: eventType }],
            },
          ],
        })
      );
    } catch (err) {
      console.error('CloudWatch PutMetricData error:', err.message);
    }

    processed.push({ eventType, recommendation });
  }

  return { statusCode: 200, body: JSON.stringify({ processed }) };
};
