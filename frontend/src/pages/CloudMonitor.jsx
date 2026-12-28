import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Box,
  Typography,
  Paper,
  Card,
  CardContent,
  Chip,
  Button,
  Alert,
  CircularProgress,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import {
  Dns as NodeIcon,
  Storage as DbIcon,
  NotificationsActive as SnsIcon,
  Speed as MetricIcon,
  Refresh as RefreshIcon,
  Send as SendIcon,
  DeleteSweep as WasteIcon,
  CheckCircle as ActiveIcon,
  RadioButtonUnchecked as LocalIcon,
  Layers as PolyglotIcon,
} from '@mui/icons-material';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement } from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

export default function CloudMonitor() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';

  const [telemetry, setTelemetry] = useState(null);
  const [wasteStats, setWasteStats] = useState(null);
  const [albProbes, setAlbProbes] = useState([]);
  const [probing, setProbing] = useState(false);
  const [sendingAlert, setSendingAlert] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  const fetchAll = async () => {
    setError('');
    try {
      const [telRes, wasteRes] = await Promise.all([
        api.get('/api/cloud/telemetry'),
        api.get('/api/stock/waste-analytics'),
      ]);
      setTelemetry(telRes.data);
      setWasteStats(wasteRes.data);
    } catch {
      setError('Failed to load cloud telemetry metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const runAlbProbe = async () => {
    setProbing(true);
    const results = [];
    for (let i = 1; i <= 5; i++) {
      const t0 = performance.now();
      try {
        const res = await api.get(`/health?_probe=${Date.now()}_${i}`);
        const latencyMs = Number((performance.now() - t0).toFixed(1));
        results.push({
          seq: i,
          instanceId: res.data.node?.instanceId || 'unknown',
          az: res.data.node?.availabilityZone || 'unknown',
          dbLatencyMs: res.data.cloud?.dbLatencyMs ?? '-',
          roundTripMs: latencyMs,
          status: res.data.status,
        });
      } catch {
        results.push({ seq: i, instanceId: 'error', az: '-', dbLatencyMs: '-', roundTripMs: '-', status: 'failed' });
      }
    }
    setAlbProbes(results);
    setProbing(false);
    fetchAll();
  };

  const handleTestSns = async () => {
    setSendingAlert(true);
    setBanner('');
    try {
      const res = await api.post('/api/cloud/test-alert');
      setBanner(res.data.message);
      fetchAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to trigger SNS alert.');
    } finally {
      setSendingAlert(false);
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}><CircularProgress /></Box>;
  if (!telemetry) return <Alert severity="error">{error || 'Unable to load cloud telemetry.'}</Alert>;

  const aws = telemetry.awsServices || {};
  const uniqueNodesSeen = new Set(albProbes.map((p) => p.instanceId).filter((id) => id !== 'error')).size;

  const serviceMatrix = [
    { name: 'Amazon EC2 + ASG', role: 'Elastic Multi-AZ Compute', live: telemetry.node.runningOnEc2, detail: telemetry.node.availabilityZone },
    { name: 'Application Load Balancer', role: 'L7 Multi-AZ Routing', live: telemetry.node.runningOnEc2, detail: 'Health: /health' },
    { name: 'Amazon CloudFront', role: 'Edge CDN + Free HTTPS', live: Boolean(aws.cloudFront?.detected), detail: aws.cloudFront?.detected ? 'Edge TLS Active' : 'Direct HTTP' },
    { name: 'Amazon RDS (PostgreSQL)', role: 'ACID Relational DB', live: telemetry.database.engine.includes('RDS'), detail: `${telemetry.database.pingLatencyMs} ms ping` },
    { name: 'Amazon DynamoDB', role: 'NoSQL Polyglot Audit', live: Boolean(aws.dynamoDb?.enabled), detail: aws.dynamoDb?.tableName || 'Local Fallback' },
    { name: 'Amazon S3 (AES-256)', role: 'Private Report Archive', live: Boolean(aws.s3?.enabled), detail: aws.s3?.bucket || 'Local Mode' },
    { name: 'Amazon SNS', role: 'Pub/Sub Alerting', live: Boolean(aws.sns?.enabled), detail: aws.sns?.enabled ? 'Live Topic' : 'Local Sim' },
    { name: 'Amazon SQS + DLQ', role: 'Fault-Tolerant Queue', live: Boolean(aws.sqs?.enabled), detail: aws.sqs?.enabled ? `Depth: ${aws.sqs.approximateMessages}` : 'Local Sim' },
    { name: 'AWS Lambda', role: 'Serverless Event Workers', live: Boolean(aws.s3?.enabled || aws.sns?.enabled), detail: 'S3 + SNS/SQS' },
    { name: 'Amazon CloudWatch', role: 'Custom Metrics & Alarms', live: Boolean(aws.cloudWatch?.enabled), detail: `${telemetry.metrics.avgLatencyMs} ms avg` },
    { name: 'AWS SSM Parameter Store', role: 'Dynamic Cloud Config', live: Boolean(aws.ssm?.enabled), detail: aws.ssm?.prefix || 'Env Mode' },
    { name: 'VPC + IAM LabRole', role: '3-Tier SG Chaining', live: telemetry.node.runningOnEc2, detail: 'Zero Hardcoded Keys' },
  ];

  const activeCloudCount = serviceMatrix.filter((s) => s.live).length;

  const wasteChartData = {
    labels: (wasteStats?.breakdown || []).map((b) => b.reason),
    datasets: [
      {
        label: 'Units Deducted',
        data: (wasteStats?.breakdown || []).map((b) => b.units),
        backgroundColor: (wasteStats?.breakdown || []).map((b) =>
          b.isWaste ? 'rgba(239, 68, 68, 0.8)' : 'rgba(2, 132, 199, 0.8)'
        ),
        borderRadius: 6,
      },
    ],
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold" gutterBottom>
            Cloud Telemetry & 12-Service AWS Architecture
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Live multi-tier observability: EC2 IMDSv2 identity, ALB round-robin, RDS + DynamoDB polyglot persistence, SQS/SNS decoupling, and waste analytics.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={fetchAll} sx={{ textTransform: 'none', fontWeight: 'bold' }}>
            Refresh
          </Button>
          {isAdmin && (
            <Button
              variant="contained"
              startIcon={sendingAlert ? <CircularProgress size={16} color="inherit" /> : <SendIcon />}
              disabled={sendingAlert}
              onClick={handleTestSns}
              sx={{ textTransform: 'none', fontWeight: 'bold' }}
            >
              Trigger Test SNS Alert
            </Button>
          )}
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {banner && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setBanner('')}>{banner}</Alert>}

      {/* 12-Service AWS Architecture Matrix */}
      <Paper sx={{ p: 3, mb: 4, borderRadius: 3, border: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
          <Box>
            <Typography variant="h6" fontWeight="bold">AWS 12-Service Cloud Integration Matrix</Typography>
            <Typography variant="caption" color="text.secondary">
              Region: <strong>{aws.region || 'us-east-1'}</strong> • Active AWS Cloud Integrations Detected: <strong>{activeCloudCount} / 12</strong>
            </Typography>
          </Box>
          <Chip
            label={activeCloudCount > 0 ? 'AWS Cloud Connected' : 'Local Dev Mode (All 12 Services Ready for AWS)'}
            color={activeCloudCount > 0 ? 'success' : 'primary'}
            variant="outlined"
            sx={{ fontWeight: 'bold' }}
          />
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 1.5 }}>
          {serviceMatrix.map((svc) => (
            <Box
              key={svc.name}
              sx={{
                p: 1.5,
                borderRadius: 2,
                border: 1,
                borderColor: svc.live ? 'success.main' : 'divider',
                bgcolor: svc.live ? 'rgba(22, 163, 74, 0.06)' : 'action.hover',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 1.2,
              }}
            >
              {svc.live ? <ActiveIcon color="success" fontSize="small" sx={{ mt: 0.2 }} /> : <LocalIcon color="disabled" fontSize="small" sx={{ mt: 0.2 }} />}
              <Box sx={{ overflow: 'hidden' }}>
                <Typography variant="subtitle2" fontWeight="bold" noWrap>{svc.name}</Typography>
                <Typography variant="caption" color="text.secondary" display="block" noWrap>{svc.role}</Typography>
                <Typography variant="caption" sx={{ color: svc.live ? 'success.main' : 'text.secondary', fontWeight: 600 }} noWrap>
                  {svc.detail}
                </Typography>
              </Box>
            </Box>
          ))}
        </Box>
      </Paper>

      {/* Core Runtime KPI Cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' }, gap: 2.5, mb: 4 }}>
        <Card sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">COMPUTE NODE</Typography>
              <NodeIcon color="primary" />
            </Box>
            <Typography variant="h6" fontWeight="bold" sx={{ fontFamily: 'monospace' }} noWrap>{telemetry.node.instanceId}</Typography>
            <Typography variant="caption" color="text.secondary" display="block">
              AZ: {telemetry.node.availabilityZone} • {telemetry.node.instanceType}
            </Typography>
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">RELATIONAL DB (RDS)</Typography>
              <DbIcon color="primary" />
            </Box>
            <Typography variant="h6" fontWeight="bold">{telemetry.database.engine}</Typography>
            <Typography variant="caption" color="text.secondary">
              Ping Latency: <strong>{telemetry.database.pingLatencyMs} ms</strong>
            </Typography>
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">NOSQL AUDIT (DYNAMODB)</Typography>
              <PolyglotIcon color="secondary" />
            </Box>
            <Typography variant="h6" fontWeight="bold">
              {aws.dynamoDb?.enabled ? aws.dynamoDb.tableName : 'Local Fallback'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Recent NoSQL Events: <strong>{(telemetry.dynamoAuditEvents || []).length}</strong>
            </Typography>
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">RUNTIME & LATENCY</Typography>
              <MetricIcon color="primary" />
            </Box>
            <Typography variant="h6" fontWeight="bold">
              {telemetry.metrics.avgLatencyMs} ms <Typography component="span" variant="caption" color="text.secondary">avg API</Typography>
            </Typography>
            <Typography variant="caption" color="text.secondary">
              RSS: {telemetry.node.memoryRssMb} MB • Requests: {telemetry.metrics.apiRequests}
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {/* ALB Round-Robin Probe & Waste Analytics */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3, mb: 4 }}>
        <Paper sx={{ p: 3, borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Box>
              <Typography variant="h6" fontWeight="bold">ALB Horizontal Scaling Probe</Typography>
              <Typography variant="caption" color="text.secondary">
                Fires 5 requests to /health to prove Application Load Balancer round-robin across EC2 nodes.
              </Typography>
            </Box>
            <Button variant="contained" size="small" disabled={probing} onClick={runAlbProbe} sx={{ textTransform: 'none', fontWeight: 'bold' }}>
              {probing ? 'Probing...' : 'Probe ALB (5x)'}
            </Button>
          </Box>
          <Divider sx={{ mb: 2 }} />
          {albProbes.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
              Click <strong>Probe ALB (5x)</strong> during your demo to display live responding EC2 Instance IDs and Availability Zones.
            </Typography>
          ) : (
            <>
              <Alert severity="info" sx={{ mb: 2 }}>
                Distinct backend node(s) observed across 5 probes: <strong>{uniqueNodesSeen}</strong>
              </Alert>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 'bold' }}>#</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }}>Instance ID</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }}>AZ</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }} align="right">DB (ms)</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }} align="right">RTT (ms)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {albProbes.map((p) => (
                      <TableRow key={p.seq}>
                        <TableCell>{p.seq}</TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontWeight: 'bold' }}>{p.instanceId}</TableCell>
                        <TableCell>{p.az}</TableCell>
                        <TableCell align="right">{p.dbLatencyMs}</TableCell>
                        <TableCell align="right">{p.roundTripMs}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}
        </Paper>

        <Paper sx={{ p: 3, borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <WasteIcon color="error" />
              <Box>
                <Typography variant="h6" fontWeight="bold">Deduction & Waste Breakdown</Typography>
                <Typography variant="caption" color="text.secondary">Waste events (red) vs operational dispatches (blue)</Typography>
              </Box>
            </Box>
            <Chip
              label={`Waste: ${wasteStats?.totalWasteUnits || 0} units (${wasteStats?.totalWasteEvents || 0} events)`}
              color="error"
              variant="outlined"
              size="small"
              sx={{ fontWeight: 'bold' }}
            />
          </Box>
          <Divider sx={{ mb: 2 }} />
          <Box sx={{ height: 240 }}>
            <Bar
              data={wasteChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true } },
              }}
            />
          </Box>
        </Paper>
      </Box>

      {/* Polyglot Persistence: DynamoDB NoSQL Audit Feed */}
      <Paper sx={{ p: 3, mb: 4, borderRadius: 3, border: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PolyglotIcon color="secondary" />
            <Typography variant="h6" fontWeight="bold">Polyglot NoSQL Audit Stream (Amazon DynamoDB)</Typography>
          </Box>
          <Chip
            label={aws.dynamoDb?.enabled ? `Table: ${aws.dynamoDb.tableName}` : 'Local Fallback (set AWS_DYNAMODB_TABLE on AWS)'}
            size="small"
            color={aws.dynamoDb?.enabled ? 'success' : 'default'}
            variant="outlined"
          />
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 'bold' }}>Timestamp</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Event</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>SKU</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Delta</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Serving Node</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Details</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(telemetry.dynamoAuditEvents || []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    No NoSQL audit events recorded yet. Perform any Stock In or Stock Out/Waste action to see live polyglot persistence.
                  </TableCell>
                </TableRow>
              ) : (
                telemetry.dynamoAuditEvents.map((ev) => (
                  <TableRow key={ev.eventId} hover>
                    <TableCell>{new Date(ev.timestamp).toLocaleString()}</TableCell>
                    <TableCell><Chip label={ev.eventType} size="small" color={ev.eventType === 'WASTE_EVENT' ? 'error' : 'primary'} /></TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontWeight: 'bold' }}>{ev.sku}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 'bold' }}>{ev.quantityDelta > 0 ? `+${ev.quantityDelta}` : ev.quantityDelta}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{ev.servingNode}</TableCell>
                    <TableCell>{ev.details}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Event-Driven SNS Alert Log */}
      <Paper sx={{ p: 3, borderRadius: 3, border: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <SnsIcon color="primary" />
          <Typography variant="h6" fontWeight="bold">Recent Event-Driven SNS Alerts (Low-Stock & Waste)</Typography>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 'bold' }}>Timestamp</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Event Type</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Subject</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Delivery</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {telemetry.recentAlerts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    No alerts emitted yet. Log a Waste event, trigger a Low-Stock threshold, or click "Trigger Test SNS Alert" above.
                  </TableCell>
                </TableRow>
              ) : (
                telemetry.recentAlerts.map((ev, idx) => (
                  <TableRow key={idx} hover>
                    <TableCell>{new Date(ev.timestamp).toLocaleString()}</TableCell>
                    <TableCell><Chip label={ev.eventType} size="small" color={ev.eventType === 'WASTE_EVENT' ? 'error' : 'warning'} /></TableCell>
                    <TableCell>{ev.subject}</TableCell>
                    <TableCell>
                      <Chip
                        label={ev.deliveredToSns ? `SNS Sent (${ev.messageId?.slice(0, 8)}...)` : 'Simulated Locally'}
                        size="small"
                        color={ev.deliveredToSns ? 'success' : 'default'}
                        variant="outlined"
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
