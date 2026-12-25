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
  CloudQueue as CloudIcon,
  Dns as NodeIcon,
  Storage as DbIcon,
  NotificationsActive as SnsIcon,
  Speed as MetricIcon,
  Refresh as RefreshIcon,
  Send as SendIcon,
  DeleteSweep as WasteIcon,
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

  // Fires 5 sequential probes to /health to prove AWS ALB round-robin distribution across EC2 nodes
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

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!telemetry) {
    return <Alert severity="error">{error || 'Unable to load cloud telemetry.'}</Alert>;
  }

  const uniqueNodesSeen = new Set(albProbes.map((p) => p.instanceId).filter((id) => id !== 'error')).size;

  const wasteChartData = {
    labels: (wasteStats?.breakdown || []).map((b) => b.reason),
    datasets: [
      {
        label: 'Units Deducted',
        data: (wasteStats?.breakdown || []).map((b) => b.units),
        backgroundColor: (wasteStats?.breakdown || []).map((b) =>
          b.isWaste ? 'rgba(239, 68, 68, 0.78)' : 'rgba(2, 132, 199, 0.78)'
        ),
        borderRadius: 6,
      },
    ],
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold" color="#1e293b" gutterBottom>
            Cloud Telemetry & Waste Analytics
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Live AWS multi-tier observability: EC2 node identity, ALB distribution, RDS latency, S3/SNS status, and waste tracking analytics.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={fetchAll} sx={{ textTransform: 'none', fontWeight: 'bold' }}>
            Refresh Telemetry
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

      {/* AWS Infrastructure Cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' }, gap: 2.5, mb: 4 }}>
        <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">SERVING COMPUTE NODE</Typography>
              <NodeIcon color="primary" />
            </Box>
            <Typography variant="h6" fontWeight="bold" sx={{ fontFamily: 'monospace' }} noWrap>
              {telemetry.node.instanceId}
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block">
              AZ: {telemetry.node.availabilityZone} • {telemetry.node.instanceType}
            </Typography>
            <Chip
              label={telemetry.node.runningOnEc2 ? 'AWS EC2 Live (IMDSv2)' : 'Local Docker / Dev'}
              size="small"
              color={telemetry.node.runningOnEc2 ? 'success' : 'default'}
              sx={{ mt: 1, fontWeight: 600 }}
            />
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">MANAGED DATABASE</Typography>
              <DbIcon color="primary" />
            </Box>
            <Typography variant="h6" fontWeight="bold">{telemetry.database.engine}</Typography>
            <Typography variant="caption" color="text.secondary" display="block">
              Ping Latency: <strong>{telemetry.database.pingLatencyMs} ms</strong>
            </Typography>
            <Chip
              label={telemetry.database.healthy ? 'Connected & Healthy' : 'Degraded'}
              size="small"
              color={telemetry.database.healthy ? 'success' : 'error'}
              sx={{ mt: 1, fontWeight: 600 }}
            />
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">SERVERLESS & STORAGE</Typography>
              <CloudIcon color="primary" />
            </Box>
            <Typography variant="body2" fontWeight="bold">
              S3: {telemetry.awsServices.s3.enabled ? telemetry.awsServices.s3.bucket : 'Local Mode'}
            </Typography>
            <Typography variant="body2" fontWeight="bold" sx={{ mt: 0.5 }}>
              SNS Alerts: {telemetry.awsServices.sns.enabled ? 'Live Topic Connected' : 'Local Simulation'}
            </Typography>
            <Chip
              label={`Region: ${telemetry.awsServices.region}`}
              size="small"
              variant="outlined"
              color="primary"
              sx={{ mt: 1, fontWeight: 600 }}
            />
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: 3, border: '1px solid #e2e8f0' }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">CLOUDWATCH & RUNTIME</Typography>
              <MetricIcon color="primary" />
            </Box>
            <Typography variant="h6" fontWeight="bold">
              {telemetry.metrics.avgLatencyMs} ms <Typography component="span" variant="caption" color="text.secondary">avg API</Typography>
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block">
              RSS: {telemetry.node.memoryRssMb} MB • Requests: {telemetry.metrics.apiRequests}
            </Typography>
            <Chip
              label={telemetry.awsServices.cloudWatch.enabled ? 'CloudWatch Metrics Active' : 'Local Metrics Collector'}
              size="small"
              color={telemetry.awsServices.cloudWatch.enabled ? 'success' : 'default'}
              sx={{ mt: 1, fontWeight: 600 }}
            />
          </CardContent>
        </Card>
      </Box>

      {/* ALB Round-Robin Probe & Waste Analytics */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3, mb: 4 }}>
        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Box>
              <Typography variant="h6" fontWeight="bold">ALB Horizontal Scaling Probe</Typography>
              <Typography variant="caption" color="text.secondary">
                Sends 5 requests to /health to prove Application Load Balancer distribution across EC2 nodes.
              </Typography>
            </Box>
            <Button variant="contained" size="small" disabled={probing} onClick={runAlbProbe} sx={{ textTransform: 'none', fontWeight: 'bold' }}>
              {probing ? 'Probing...' : 'Probe ALB (5x)'}
            </Button>
          </Box>
          <Divider sx={{ mb: 2 }} />
          {albProbes.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
              Click <strong>Probe ALB (5x)</strong> during your demo to show live node IDs and Availability Zones responding behind the load balancer.
            </Typography>
          ) : (
            <>
              <Alert severity="info" sx={{ mb: 2 }}>
                Distinct backend node(s) observed across 5 probes: <strong>{uniqueNodesSeen}</strong>
              </Alert>
              <TableContainer>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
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

        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <WasteIcon color="error" />
              <Box>
                <Typography variant="h6" fontWeight="bold">Deduction & Waste Breakdown</Typography>
                <Typography variant="caption" color="text.secondary">
                  Formal waste events (red) vs operational dispatches (blue)
                </Typography>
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

      {/* Event-Driven SNS Alert Log */}
      <Paper sx={{ p: 3, borderRadius: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <SnsIcon color="primary" />
          <Typography variant="h6" fontWeight="bold">Recent Event-Driven SNS Alerts (Low-Stock & Waste)</Typography>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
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
