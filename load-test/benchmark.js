/**
 * Quantitative Cloud Performance & ALB Distribution Benchmark Suite
 * Zero external dependencies — requires Node.js 18+ (built-in fetch).
 *
 * Usage:
 *   node load-test/benchmark.js --url http://<ALB-DNS-OR-EC2-IP> --requests 300 --concurrency 25
 *   node load-test/benchmark.js --url http://<ALB-DNS-OR-EC2-IP> --requests 500 --concurrency 50 --auth
 */
const fs = require('fs');
const path = require('path');

function parseArgs() {
  const args = process.argv.slice(2);
  const cfg = {
    url: 'http://localhost:5000',
    requests: 200,
    concurrency: 20,
    auth: false,
    email: process.env.BENCH_EMAIL || 'admin@warehouse.com',
    password: process.env.BENCH_PASSWORD || 'Admin@123456',
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--url' && args[i + 1]) cfg.url = args[++i].replace(/\/$/, '');
    else if (args[i] === '--requests' && args[i + 1]) cfg.requests = parseInt(args[++i], 10);
    else if (args[i] === '--concurrency' && args[i + 1]) cfg.concurrency = parseInt(args[++i], 10);
    else if (args[i] === '--auth') cfg.auth = true;
  }
  return cfg;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return Number(sorted[Math.max(0, Math.min(idx, sorted.length - 1))].toFixed(2));
}

async function run() {
  const cfg = parseArgs();
  let token = null;
  let targetEndpoint = '/health';

  if (cfg.auth) {
    console.log(`Authenticating as ${cfg.email} against ${cfg.url}/api/auth/login ...`);
    const loginRes = await fetch(`${cfg.url}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cfg.email, password: cfg.password }),
    });
    if (!loginRes.ok) {
      throw new Error(`Login failed with HTTP ${loginRes.status}`);
    }
    const loginData = await loginRes.json();
    token = loginData.token;
    targetEndpoint = '/api/stock/dashboard-stats';
  }

  console.log('=================================================================');
  console.log(`Target:      ${cfg.url}${targetEndpoint}`);
  console.log(`Requests:    ${cfg.requests} | Concurrency: ${cfg.concurrency}`);
  console.log('=================================================================');

  const latencies = [];
  const nodeCounts = {};
  let successCount = 0;
  let errorCount = 0;
  let nextIdx = 0;

  const startAll = performance.now();

  async function worker() {
    while (true) {
      const current = nextIdx++;
      if (current >= cfg.requests) break;

      const t0 = performance.now();
      try {
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await fetch(`${cfg.url}${targetEndpoint}`, { headers });
        const dt = performance.now() - t0;
        latencies.push(dt);

        const servedBy = res.headers.get('x-served-by-node') || 'unknown-node';
        nodeCounts[servedBy] = (nodeCounts[servedBy] || 0) + 1;

        if (res.ok) successCount++;
        else errorCount++;
      } catch {
        latencies.push(performance.now() - t0);
        errorCount++;
      }
    }
  }

  await Promise.all(Array.from({ length: cfg.concurrency }, () => worker()));
  const totalSeconds = (performance.now() - startAll) / 1000;

  latencies.sort((a, b) => a - b);
  const avg = latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1);

  const summary = {
    timestamp: new Date().toISOString(),
    target: `${cfg.url}${targetEndpoint}`,
    totalRequests: cfg.requests,
    concurrency: cfg.concurrency,
    durationSeconds: Number(totalSeconds.toFixed(2)),
    throughputReqPerSec: Number((cfg.requests / totalSeconds).toFixed(2)),
    successCount,
    errorCount,
    errorRatePercent: Number(((errorCount / cfg.requests) * 100).toFixed(2)),
    latencyMs: {
      min: Number((latencies[0] || 0).toFixed(2)),
      avg: Number(avg.toFixed(2)),
      p50: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      p99: percentile(latencies, 99),
      max: Number((latencies[latencies.length - 1] || 0).toFixed(2)),
    },
    albNodeDistribution: nodeCounts,
  };

  console.log('\n--- Benchmark Summary ---');
  console.log(JSON.stringify(summary, null, 2));

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const jsonPath = path.join(__dirname, `results_${stamp}.json`);
  const csvPath = path.join(__dirname, `results_${stamp}.csv`);

  fs.writeFileSync(jsonPath, JSON.stringify(summary, null, 2));
  const csvHeader = 'timestamp,target,requests,concurrency,duration_s,throughput_rps,success,errors,error_rate_pct,min_ms,avg_ms,p50_ms,p95_ms,p99_ms,max_ms\n';
  const csvRow = [
    summary.timestamp,
    summary.target,
    summary.totalRequests,
    summary.concurrency,
    summary.durationSeconds,
    summary.throughputReqPerSec,
    summary.successCount,
    summary.errorCount,
    summary.errorRatePercent,
    summary.latencyMs.min,
    summary.latencyMs.avg,
    summary.latencyMs.p50,
    summary.latencyMs.p95,
    summary.latencyMs.p99,
    summary.latencyMs.max,
  ].join(',') + '\n';
  fs.writeFileSync(csvPath, csvHeader + csvRow);

  console.log(`\nSaved JSON report: ${jsonPath}`);
  console.log(`Saved CSV report:  ${csvPath}`);
}

run().catch((err) => {
  console.error('Benchmark failed:', err.message);
  process.exit(1);
});
