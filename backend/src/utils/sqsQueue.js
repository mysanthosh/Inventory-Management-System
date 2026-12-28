const { SQSClient, SendMessageCommand, GetQueueAttributesCommand } = require('@aws-sdk/client-sqs');

const REGION = process.env.AWS_REGION || 'us-east-1';
const QUEUE_URL = (process.env.AWS_SQS_QUEUE_URL || '').trim();

let sqsClient = null;
let localEnqueuedCount = 0;

function isSqsEnabled() {
  return Boolean(QUEUE_URL);
}

function getClient() {
  if (!sqsClient) {
    const config = { region: REGION };
    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
      config.credentials = {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      };
    }
    sqsClient = new SQSClient(config);
  }
  return sqsClient;
}

/**
 * Enqueues an asynchronous background job (e.g. waste audit / replenishment task) into Amazon SQS.
 */
async function enqueueInventoryJob(jobType, payload) {
  localEnqueuedCount += 1;
  if (!isSqsEnabled()) {
    return { queuedToSqs: false, jobType };
  }

  try {
    const client = getClient();
    const res = await client.send(
      new SendMessageCommand({
        QueueUrl: QUEUE_URL,
        MessageBody: JSON.stringify({
          jobType,
          enqueuedAt: new Date().toISOString(),
          ...payload,
        }),
        MessageAttributes: {
          jobType: { DataType: 'String', StringValue: jobType },
        },
      })
    );
    return { queuedToSqs: true, messageId: res.MessageId, jobType };
  } catch (err) {
    console.error(JSON.stringify({ level: 'WARN', source: 'SQS_SEND', error: err.message }));
    return { queuedToSqs: false, error: err.message, jobType };
  }
}

async function getSqsStatus() {
  if (!isSqsEnabled()) {
    return { enabled: false, queueUrl: null, approximateMessages: 0, localEnqueuedCount };
  }

  try {
    const client = getClient();
    const res = await client.send(
      new GetQueueAttributesCommand({
        QueueUrl: QUEUE_URL,
        AttributeNames: ['ApproximateNumberOfMessages', 'ApproximateNumberOfMessagesNotVisible'],
      })
    );
    return {
      enabled: true,
      queueUrl: QUEUE_URL,
      approximateMessages: Number(res.Attributes?.ApproximateNumberOfMessages || 0),
      inFlightMessages: Number(res.Attributes?.ApproximateNumberOfMessagesNotVisible || 0),
      localEnqueuedCount,
    };
  } catch (err) {
    return { enabled: true, queueUrl: QUEUE_URL, error: err.message, localEnqueuedCount };
  }
}

module.exports = {
  isSqsEnabled,
  sqsQueueUrl: QUEUE_URL,
  enqueueInventoryJob,
  getSqsStatus,
};
