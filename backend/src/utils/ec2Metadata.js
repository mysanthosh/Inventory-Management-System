const os = require('os');
const http = require('http');

let cachedMetadata = null;

function httpRequest({ path, method = 'GET', headers = {}, timeout = 400 }) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '169.254.169.254',
        port: 80,
        path,
        method,
        headers,
        timeout,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) resolve(data.trim());
          else reject(new Error(`IMDS status ${res.statusCode}`));
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('IMDS timeout'));
    });
    req.on('error', reject);
    req.end();
  });
}

/**
 * Fetches EC2 Instance ID and Availability Zone via AWS IMDSv2.
 * Falls back gracefully to container hostname when running locally.
 */
async function getInstanceMetadata() {
  if (cachedMetadata) return cachedMetadata;

  try {
    const token = await httpRequest({
      path: '/latest/api/token',
      method: 'PUT',
      headers: { 'X-aws-ec2-metadata-token-ttl-seconds': '21600' },
      timeout: 500,
    });

    const [instanceId, availabilityZone, instanceType] = await Promise.all([
      httpRequest({ path: '/latest/meta-data/instance-id', headers: { 'X-aws-ec2-metadata-token': token } }),
      httpRequest({ path: '/latest/meta-data/placement/availability-zone', headers: { 'X-aws-ec2-metadata-token': token } }),
      httpRequest({ path: '/latest/meta-data/instance-type', headers: { 'X-aws-ec2-metadata-token': token } }),
    ]);

    cachedMetadata = {
      runningOnEc2: true,
      instanceId,
      availabilityZone,
      instanceType,
      hostname: os.hostname(),
    };
  } catch {
    cachedMetadata = {
      runningOnEc2: false,
      instanceId: process.env.INSTANCE_ID || `local-${os.hostname()}`,
      availabilityZone: process.env.AWS_AZ || `${process.env.AWS_REGION || 'us-east-1'}-local`,
      instanceType: 'local-container',
      hostname: os.hostname(),
    };
  }

  return cachedMetadata;
}

module.exports = { getInstanceMetadata };
