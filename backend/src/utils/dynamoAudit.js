const crypto = require('crypto');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');

const REGION = process.env.AWS_REGION || 'us-east-1';
const TABLE_NAME = (process.env.AWS_DYNAMODB_TABLE || '').trim();

let docClient = null;
const localAuditFallback = [];

function isDynamoEnabled() {
  return Boolean(TABLE_NAME);
}

function getClient() {
  if (!docClient) {
    const config = { region: REGION };
    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
      config.credentials = {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      };
    }
    const rawClient = new DynamoDBClient(config);
    docClient = DynamoDBDocumentClient.from(rawClient);
  }
  return docClient;
}

/**
 * Polyglot Persistence: Writes immutable audit events to Amazon DynamoDB (NoSQL)
 * alongside transactional ACID storage in Amazon RDS (PostgreSQL).
 */
async function writeAuditEvent({ eventType, actor, sku, productName, quantityDelta, details, servingNode }) {
  const item = {
    eventId: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    eventType,
    actor: actor || 'System',
    sku: sku || 'N/A',
    productName: productName || 'N/A',
    quantityDelta: Number(quantityDelta || 0),
    details: details || '',
    servingNode: servingNode || 'local',
    storageTier: isDynamoEnabled() ? 'Amazon DynamoDB' : 'In-Memory Local Fallback',
  };

  localAuditFallback.unshift(item);
  if (localAuditFallback.length > 50) localAuditFallback.pop();

  if (!isDynamoEnabled()) return item;

  try {
    const client = getClient();
    await client.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: item,
      })
    );
  } catch (err) {
    console.error(JSON.stringify({ level: 'WARN', source: 'DYNAMODB_PUT', error: err.message }));
  }

  return item;
}

async function listDynamoAuditEvents(limit = 20) {
  if (!isDynamoEnabled()) {
    return { enabled: false, tableName: null, items: localAuditFallback.slice(0, limit) };
  }

  try {
    const client = getClient();
    const res = await client.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        Limit: limit * 2,
      })
    );
    const items = (res.Items || [])
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
      .slice(0, limit);
    return { enabled: true, tableName: TABLE_NAME, items };
  } catch (err) {
    console.error(JSON.stringify({ level: 'WARN', source: 'DYNAMODB_SCAN', error: err.message }));
    return { enabled: true, tableName: TABLE_NAME, error: err.message, items: localAuditFallback.slice(0, limit) };
  }
}

module.exports = {
  isDynamoEnabled,
  dynamoTableName: TABLE_NAME,
  writeAuditEvent,
  listDynamoAuditEvents,
};
