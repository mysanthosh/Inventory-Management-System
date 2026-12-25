const { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const REGION = process.env.AWS_REGION || 'us-east-1';
const BUCKET = (process.env.AWS_S3_BUCKET || '').trim();

let s3Client = null;

function isS3Enabled() {
  return Boolean(BUCKET);
}

function getClient() {
  if (!s3Client) {
    const config = { region: REGION };
    // On AWS EC2 / Elastic Beanstalk / App Runner, IAM Role credentials are loaded automatically.
    // Explicit access keys are only used if provided in .env for local testing.
    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
      config.credentials = {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      };
    }
    s3Client = new S3Client(config);
  }
  return s3Client;
}

/**
 * Uploads a generated report buffer to Amazon S3 and returns a pre-signed download URL (15 min expiry).
 */
async function uploadReportToS3({ buffer, filename, contentType, reportType }) {
  if (!isS3Enabled()) {
    return null;
  }

  const client = getClient();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const key = `reports/${reportType}/${timestamp}_${filename}`;

  await client.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  );

  const presignedUrl = await getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: BUCKET, Key: key }),
    { expiresIn: 900 }
  );

  return {
    bucket: BUCKET,
    region: REGION,
    key,
    presignedUrl,
  };
}

/**
 * Lists recently archived reports stored in Amazon S3.
 */
async function listArchivedReports(maxKeys = 20) {
  if (!isS3Enabled()) {
    return [];
  }

  const client = getClient();
  const response = await client.send(
    new ListObjectsV2Command({
      Bucket: BUCKET,
      Prefix: 'reports/',
      MaxKeys: maxKeys,
    })
  );

  const items = response.Contents || [];
  items.sort((a, b) => new Date(b.LastModified) - new Date(a.LastModified));

  return Promise.all(
    items.map(async (item) => {
      const downloadUrl = await getSignedUrl(
        client,
        new GetObjectCommand({ Bucket: BUCKET, Key: item.Key }),
        { expiresIn: 900 }
      );
      return {
        key: item.Key,
        filename: item.Key.split('/').pop(),
        sizeBytes: item.Size,
        lastModified: item.LastModified,
        downloadUrl,
      };
    })
  );
}

module.exports = {
  isS3Enabled,
  uploadReportToS3,
  listArchivedReports,
  s3Bucket: BUCKET,
  awsRegion: REGION,
};
