const { SSMClient, GetParametersByPathCommand } = require('@aws-sdk/client-ssm');

const REGION = process.env.AWS_REGION || 'us-east-1';
const SSM_PREFIX = (process.env.AWS_SSM_PREFIX || '').trim(); // e.g. "/ims-cloud/prod/"

let loadedParams = [];

function isSsmEnabled() {
  return Boolean(SSM_PREFIX);
}

/**
 * Loads configuration secrets/parameters dynamically from AWS Systems Manager Parameter Store
 * at startup so secrets do not need to be hardcoded in files.
 */
async function loadSsmParameters() {
  if (!isSsmEnabled()) {
    return { enabled: false, prefix: null, loadedCount: 0 };
  }

  try {
    const config = { region: REGION };
    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
      config.credentials = {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      };
    }
    const client = new SSMClient(config);
    const res = await client.send(
      new GetParametersByPathCommand({
        Path: SSM_PREFIX,
        WithDecryption: true,
        Recursive: true,
      })
    );

    const names = [];
    for (const p of res.Parameters || []) {
      const key = p.Name.split('/').pop();
      if (key && !process.env[key]) {
        process.env[key] = p.Value;
        names.push(key);
      }
    }
    loadedParams = names;
    console.log(`Loaded ${names.length} configuration parameter(s) from AWS SSM Parameter Store (${SSM_PREFIX})`);
    return { enabled: true, prefix: SSM_PREFIX, loadedCount: names.length, keys: names };
  } catch (err) {
    console.error(JSON.stringify({ level: 'WARN', source: 'SSM_LOAD', error: err.message }));
    return { enabled: true, prefix: SSM_PREFIX, loadedCount: 0, error: err.message };
  }
}

function getSsmStatus() {
  return {
    enabled: isSsmEnabled(),
    prefix: isSsmEnabled() ? SSM_PREFIX : null,
    loadedKeys: loadedParams,
  };
}

module.exports = { isSsmEnabled, loadSsmParameters, getSsmStatus };
