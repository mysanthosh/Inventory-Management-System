/**
 * AWS Lambda Function: Low-Stock & Waste Event Evaluator (Node.js 20.x runtime)
 * Trigger: Amazon SNS Topic Subscription (receives LOW_STOCK_ALERT & WASTE_EVENT)
 * Role: LabRole (AWS Academy) or IAM Role with CloudWatch PutMetricData + Logs
 */
import { CloudWatchClient, PutMetricDataCommand } from '@aws-sdk/client-cloudwatch';

const cw = new CloudWatchClient({ region: process.env.AWS_REGION || 'us-east-1' });
const NAMESPACE = process.env.CLOUDWATCH_NAMESPACE || 'InventoryManagement/CloudApp';

export const handler = async (event) => {
  const processed = [];

  for (const record of event.Records || []) {
    const snsMessage = record.Sns?.Message || '{}';
    let payload;
    try {
      payload = JSON.parse(snsMessage);
    } catch {
      payload = { raw: snsMessage };
    }

    const eventType = payload.eventType || 'UNKNOWN';
    let recommendation = null;

    if (eventType === 'LOW_STOCK_ALERT') {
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
    } else if (eventType === 'WASTE_EVENT') {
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
