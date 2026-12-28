const express = require('express');
const os = require('os');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const { sequelize, dbDialect } = require('./models');
const seedDatabase = require('./utils/seeder');
const { isS3Enabled, s3Bucket, awsRegion } = require('./utils/s3Storage');
const { isSnsEnabled, snsTopicArn, publishInventoryAlert, getRecentAlertEvents } = require('./utils/snsNotifier');
const { isCloudWatchEnabled, recordLatency, emitMetric, getTelemetrySummary } = require('./utils/cloudMetrics');
const { isDynamoEnabled, dynamoTableName, listDynamoAuditEvents } = require('./utils/dynamoAudit');
const { isSqsEnabled, getSqsStatus } = require('./utils/sqsQueue');
const { loadSsmParameters, getSsmStatus } = require('./utils/ssmConfig');
const { getInstanceMetadata } = require('./utils/ec2Metadata');
const { authenticate, authorize } = require('./middleware/auth');

// Import Routes
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const supplierRoutes = require('./routes/supplierRoutes');
const productRoutes = require('./routes/productRoutes');
const stockRoutes = require('./routes/stockRoutes');
const reportRoutes = require('./routes/reportRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

const app = express();
app.set('trust proxy', 1); // Required behind AWS Application Load Balancer (ALB)
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// CORS configuration
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173,http://localhost:8080')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    exposedHeaders: ['X-S3-Key', 'X-Served-By-Node'],
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Latency & Node Identification Middleware (proves ALB round-robin across EC2 nodes)
app.use(async (req, res, next) => {
  const start = process.hrtime.bigint();
  const meta = await getInstanceMetadata();
  res.setHeader('X-Served-By-Node', `${meta.instanceId} (${meta.availabilityZone})`);

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    if (req.path.startsWith('/api/')) {
      recordLatency(durationMs);
      emitMetric('ApiLatencyMs', Number(durationMs.toFixed(2)), 'Milliseconds');
    }
  });
  next();
});

// Defense-in-Depth Rate Limiting (DoS & Brute-Force Protection)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.API_RATE_LIMIT || '1000', 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests from this IP, please retry shortly.' },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please try again in 15 minutes.' },
});

app.use('/api/', apiLimiter);
app.use('/api/auth/login', loginLimiter);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/products', productRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/analytics', analyticsRoutes);

// Cloud Telemetry Endpoint (authenticated — powers the Master's Cloud Monitor UI)
app.get('/api/cloud/telemetry', authenticate, authorize(['Admin', 'Editor', 'Viewer']), async (req, res) => {
  const dbStart = Date.now();
  let dbHealthy = true;
  try {
    await sequelize.authenticate();
  } catch {
    dbHealthy = false;
  }
  const dbLatencyMs = Date.now() - dbStart;
  const [meta, sqsStatus, dynamoAudit] = await Promise.all([
    getInstanceMetadata(),
    getSqsStatus(),
    listDynamoAuditEvents(12),
  ]);
  const mem = process.memoryUsage();
  const viaCloudFront = Boolean(req.headers['cloudfront-viewer-country'] || req.headers['x-amz-cf-id']);

  res.json({
    node: {
      ...meta,
      uptimeSeconds: Math.floor(process.uptime()),
      cpuCores: os.cpus().length,
      loadAvg1m: Number(os.loadavg()[0].toFixed(2)),
      memoryRssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
      heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
    },
    database: {
      engine: dbDialect === 'postgres' || dbDialect === 'postgresql' ? 'Amazon RDS / PostgreSQL' : 'Local SQLite',
      healthy: dbHealthy,
      pingLatencyMs: dbLatencyMs,
    },
    awsServices: {
      region: awsRegion,
      cloudFront: { detected: viaCloudFront, edgeRequestId: req.headers['x-amz-cf-id'] || null },
      s3: { enabled: isS3Enabled(), bucket: isS3Enabled() ? s3Bucket : null },
      sns: { enabled: isSnsEnabled(), topicArn: isSnsEnabled() ? snsTopicArn : null },
      sqs: sqsStatus,
      dynamoDb: { enabled: isDynamoEnabled(), tableName: isDynamoEnabled() ? dynamoTableName : null },
      ssm: getSsmStatus(),
      cloudWatch: { enabled: isCloudWatchEnabled() },
    },
    metrics: getTelemetrySummary(),
    recentAlerts: getRecentAlertEvents(),
    dynamoAuditEvents: dynamoAudit.items || [],
    timestamp: new Date().toISOString(),
  });
});

// Trigger a test Amazon SNS notification (for live professor demo)
app.post('/api/cloud/test-alert', authenticate, authorize(['Admin']), async (req, res) => {
  const meta = await getInstanceMetadata();
  const result = await publishInventoryAlert({
    eventType: 'SYSTEM_TEST_ALERT',
    subject: '[IMS Cloud Demo] Live Amazon SNS Notification Test',
    payload: {
      message: 'Triggered live from the Cloud Architecture & Telemetry Console.',
      triggeredBy: req.user.name,
      servingNode: meta.instanceId,
      availabilityZone: meta.availabilityZone,
    },
  });
  res.json({ message: result.deliveredToSns ? 'Live Amazon SNS alert published!' : 'SNS alert simulated locally (set AWS_SNS_TOPIC_ARN on AWS).', result });
});

// Cloud Health Check Endpoint (Target for AWS ALB, Auto Scaling & CloudWatch)
app.get('/health', async (req, res) => {
  const dbStart = Date.now();
  try {
    await sequelize.authenticate();
    const dbLatencyMs = Date.now() - dbStart;
    const meta = await getInstanceMetadata();
    res.json({
      status: 'ok',
      service: 'Inventory Management System API',
      environment: process.env.NODE_ENV || 'development',
      node: {
        instanceId: meta.instanceId,
        availabilityZone: meta.availabilityZone,
        runningOnEc2: meta.runningOnEc2,
      },
      cloud: {
        provider: 'AWS',
        region: awsRegion,
        database: dbDialect === 'postgres' || dbDialect === 'postgresql' ? 'Amazon RDS / PostgreSQL' : 'Local SQLite',
        dbLatencyMs,
        s3ArchiveEnabled: isS3Enabled(),
        s3Bucket: isS3Enabled() ? s3Bucket : null,
        snsAlertsEnabled: isSnsEnabled(),
        sqsQueueEnabled: isSqsEnabled(),
        dynamoDbAuditEnabled: isDynamoEnabled(),
        cloudWatchMetricsEnabled: isCloudWatchEnabled(),
      },
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({ status: 'degraded', error: 'Database connectivity error' });
  }
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Global Error Handler:', err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
  });
});

async function startServer() {
  try {
    await loadSsmParameters();
    console.log(`Connecting to database (${dbDialect})...`);
    await seedDatabase();
    const meta = await getInstanceMetadata();
    app.listen(PORT, '0.0.0.0', () => {
      console.log('===================================================');
      console.log(`Inventory Management API running on port ${PORT}`);
      console.log(`Node: ${meta.instanceId} (${meta.availabilityZone})`);
      console.log(`DB: ${dbDialect.toUpperCase()} | DynamoDB: ${isDynamoEnabled() ? dynamoTableName : 'Off'} | S3: ${isS3Enabled() ? s3Bucket : 'Off'} | SNS: ${isSnsEnabled() ? 'On' : 'Off'} | SQS: ${isSqsEnabled() ? 'On' : 'Off'}`);
      console.log('===================================================');
    });
  } catch (error) {
    console.error('Fatal Error launching server:', error);
    process.exit(1);
  }
}

startServer();
