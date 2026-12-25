const { CloudWatchClient, PutMetricDataCommand } = require('@aws-sdk/client-cloudwatch');

const REGION = process.env.AWS_REGION || 'us-east-1';
const NAMESPACE = process.env.CLOUDWATCH_NAMESPACE || 'InventoryManagement/CloudApp';
const ENABLED = process.env.CLOUDWATCH_METRICS_ENABLED === 'true';

let cwClient = null;
const localCounters = {
  apiRequests: 0,
  stockInCount: 0,
  stockOutCount: 0,
  wasteEventsCount: 0,
  lowStockAlertsTriggered: 0,
  avgLatencyMs: 0,
  _latencySamples: [],
};

function isCloudWatchEnabled() {
  return ENABLED;
}

function getClient() {
  if (!cwClient) {
    const config = { region: REGION };
    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
      config.credentials = {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      };
    }
    cwClient = new CloudWatchClient(config);
  }
  return cwClient;
}

function recordLatency(ms) {
  localCounters.apiRequests += 1;
  localCounters._latencySamples.push(ms);
  if (localCounters._latencySamples.length > 200) {
    localCounters._latencySamples.shift();
  }
  const sum = localCounters._latencySamples.reduce((a, b) => a + b, 0);
  localCounters.avgLatencyMs = Number((sum / localCounters._latencySamples.length).toFixed(2));
}

async function emitMetric(metricName, value = 1, unit = 'Count', dimensions = []) {
  if (metricName === 'StockInTransactions') localCounters.stockInCount += value;
  if (metricName === 'StockOutTransactions') localCounters.stockOutCount += value;
  if (metricName === 'WasteEvents') localCounters.wasteEventsCount += value;
  if (metricName === 'LowStockAlerts') localCounters.lowStockAlertsTriggered += value;

  if (!ENABLED) return;

  try {
    const client = getClient();
    await client.send(
      new PutMetricDataCommand({
        Namespace: NAMESPACE,
        MetricData: [
          {
            MetricName: metricName,
            Value: value,
            Unit: unit,
            Timestamp: new Date(),
            Dimensions: dimensions,
          },
        ],
      })
    );
  } catch (err) {
    // Non-blocking: never fail user API traffic due to telemetry errors
    console.error(JSON.stringify({ level: 'WARN', source: 'CLOUDWATCH_METRIC', metricName, error: err.message }));
  }
}

function getTelemetrySummary() {
  return {
    cloudWatchEnabled: ENABLED,
    namespace: NAMESPACE,
    apiRequests: localCounters.apiRequests,
    avgLatencyMs: localCounters.avgLatencyMs,
    stockInCount: localCounters.stockInCount,
    stockOutCount: localCounters.stockOutCount,
    wasteEventsCount: localCounters.wasteEventsCount,
    lowStockAlertsTriggered: localCounters.lowStockAlertsTriggered,
  };
}

module.exports = {
  isCloudWatchEnabled,
  emitMetric,
  recordLatency,
  getTelemetrySummary,
};
