const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');

const REGION = process.env.AWS_REGION || 'us-east-1';
const SNS_TOPIC_ARN = (process.env.AWS_SNS_TOPIC_ARN || '').trim();

let snsClient = null;
const recentEvents = [];

function isSnsEnabled() {
  return Boolean(SNS_TOPIC_ARN);
}

function getClient() {
  if (!snsClient) {
    const config = { region: REGION };
    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
      config.credentials = {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      };
    }
    snsClient = new SNSClient(config);
  }
  return snsClient;
}

function recordLocalEvent(event) {
  recentEvents.unshift({ ...event, timestamp: new Date().toISOString() });
  if (recentEvents.length > 25) recentEvents.pop();
}

/**
 * Publishes low-stock or waste events to Amazon SNS (for email notifications and AWS Lambda triggers).
 */
async function publishInventoryAlert({ eventType, subject, payload }) {
  const entry = {
    eventType,
    subject,
    payload,
    deliveredToSns: false,
    messageId: null,
  };

  if (!isSnsEnabled()) {
    console.log(JSON.stringify({ level: 'INFO', source: 'SNS_LOCAL_SIMULATION', eventType, subject, payload }));
    recordLocalEvent(entry);
    return entry;
  }

  try {
    const client = getClient();
    const res = await client.send(
      new PublishCommand({
        TopicArn: SNS_TOPIC_ARN,
        Subject: subject.slice(0, 100),
        Message: JSON.stringify(
          {
            eventType,
            timestamp: new Date().toISOString(),
            ...payload,
          },
          null,
          2
        ),
        MessageAttributes: {
          eventType: { DataType: 'String', StringValue: eventType },
        },
      })
    );
    entry.deliveredToSns = true;
    entry.messageId = res.MessageId;
    recordLocalEvent(entry);
    return entry;
  } catch (err) {
    console.error(JSON.stringify({ level: 'ERROR', source: 'SNS_PUBLISH', error: err.message }));
    entry.error = err.message;
    recordLocalEvent(entry);
    return entry;
  }
}

function getRecentAlertEvents() {
  return recentEvents;
}

module.exports = {
  isSnsEnabled,
  snsTopicArn: SNS_TOPIC_ARN,
  publishInventoryAlert,
  getRecentAlertEvents,
};
