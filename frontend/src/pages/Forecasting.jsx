import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Box,
  Typography,
  Paper,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
} from '@mui/material';
import {
  TrendingUp as ForecastIcon,
  ErrorOutline as CriticalIcon,
  WarningAmber as WarningIcon,
  ShoppingCartCheckout as RestockIcon,
  AttachMoney as MoneyIcon,
} from '@mui/icons-material';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

export default function Forecasting() {
  const { user } = useAuth();
  const canEdit = user?.role === 'Admin' || user?.role === 'Editor';

  const [data, setData] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Quick Restock Dialog
  const [restockTarget, setRestockTarget] = useState(null);
  const [restockQty, setRestockQty] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchAnalytics = async () => {
    try {
      const res = await api.get('/api/analytics/overview');
      setData(res.data);
      if (res.data.forecasts?.length > 0 && !selectedId) {
        setSelectedId(res.data.forecasts[0].id);
      }
    } catch {
      setError('Failed to compute demand forecasting analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handleOpenRestock = (item) => {
    setRestockTarget(item);
    setRestockQty(String(item.recommendedOrderQty > 0 ? item.recommendedOrderQty : 20));
  };

  const handleConfirmRestock = async () => {
    if (!restockTarget) return;
    const qty = parseInt(restockQty, 10);
    if (!qty || qty <= 0) return;

    setSubmitting(true);
    setError('');
    try {
      await api.post('/api/stock/receive', {
        productId: restockTarget.id,
        supplierId: restockTarget.suppliers?.[0]?.id || null,
        quantity: qty,
        notes: `Automated Forecast Replenishment (ROP: ${restockTarget.reorderPoint})`,
      });
      setSuccess(`Restocked +${qty} units of ${restockTarget.name}. Forecast recalculated!`);
      setRestockTarget(null);
      fetchAnalytics();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to execute replenishment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!data) return <Alert severity="error">{error || 'Unable to load forecasting engine.'}</Alert>;

  const { financials, riskSummary, forecasts } = data;
  const selectedProduct = forecasts.find((f) => f.id === selectedId) || forecasts[0];

  // Build 14-day projected depletion curve for selected product
  const projectionLabels = Array.from({ length: 15 }, (_, d) => (d === 0 ? 'Today' : `Day +${d}`));
  const dailyRate = selectedProduct ? Math.max(selectedProduct.avgDailyDemand, 0.5) : 1;
  const projectedSeries = selectedProduct
    ? projectionLabels.map((_, day) => Math.max(0, Number((selectedProduct.quantity - day * dailyRate).toFixed(1))))
    : [];
  const ropSeries = selectedProduct ? projectionLabels.map(() => selectedProduct.reorderPoint) : [];

  const projectionChartData = {
    labels: projectionLabels,
    datasets: [
      {
        label: `Projected Stock (${selectedProduct?.sku || ''})`,
        data: projectedSeries,
        borderColor: '#0284c7',
        backgroundColor: 'rgba(2, 132, 199, 0.14)',
        fill: true,
        tension: 0.25,
      },
      {
        label: 'Reorder Point (ROP)',
        data: ropSeries,
        borderColor: '#ef4444',
        borderDash: [6, 6],
        pointRadius: 0,
        fill: false,
      },
    ],
  };

  const filteredForecasts =
    riskFilter === 'ALL' ? forecasts : forecasts.filter((f) => f.riskLevel === riskFilter);

  const getRiskColor = (risk) => {
    if (risk === 'Critical') return 'error';
    if (risk === 'Warning') return 'warning';
    if (risk === 'Overstock') return 'info';
    return 'success';
  };

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" fontWeight="bold" gutterBottom>
          Demand Forecasting & Reorder Intelligence
        </Typography>
        <Typography variant="body1" color="text.secondary">
          14-day velocity forecasting, Days-of-Stock-Remaining (DOS), Reorder Point (ROP) computation, and ABC Pareto inventory classification.
        </Typography>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {/* Executive Forecasting KPI Strip */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2.5, mb: 4 }}>
        <Card sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">CRITICAL STOCKOUT RISK</Typography>
              <Typography variant="h4" fontWeight="bold" color="error.main">{riskSummary.criticalCount}</Typography>
              <Typography variant="caption" color="text.secondary">≤ 3 days of supply</Typography>
            </Box>
            <CriticalIcon color="error" sx={{ fontSize: 36 }} />
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">REORDER WARNING</Typography>
              <Typography variant="h4" fontWeight="bold" color="warning.main">{riskSummary.warningCount}</Typography>
              <Typography variant="caption" color="text.secondary">Below Reorder Point</Typography>
            </Box>
            <WarningIcon color="warning" sx={{ fontSize: 36 }} />
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">RECOMMENDED REPLENISHMENT</Typography>
              <Typography variant="h4" fontWeight="bold" color="primary.main">
                ${financials.totalRecommendedSpend.toLocaleString()}
              </Typography>
              <Typography variant="caption" color="text.secondary">Estimated PO budget</Typography>
            </Box>
            <MoneyIcon color="primary" sx={{ fontSize: 36 }} />
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
              <Typography variant="caption" fontWeight="bold" color="text.secondary">CLASS-A HIGH-VALUE SKUS</Typography>
              <Typography variant="h4" fontWeight="bold" color="secondary.main">
                {forecasts.filter((f) => f.abcClass === 'A').length}
              </Typography>
              <Typography variant="caption" color="text.secondary">Top 70% inventory value</Typography>
            </Box>
            <ForecastIcon color="secondary" sx={{ fontSize: 36 }} />
          </CardContent>
        </Card>
      </Box>

      {/* 14-Day Stock Depletion Curve */}
      {selectedProduct && (
        <Paper sx={{ p: 3, mb: 4, borderRadius: 3, border: 1, borderColor: 'divider' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2 }}>
            <Box>
              <Typography variant="h6" fontWeight="bold">
                14-Day Projected Depletion Curve — {selectedProduct.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Current Stock: <strong>{selectedProduct.quantity}</strong> • Velocity: <strong>{selectedProduct.avgDailyDemand}/day</strong> • Lead Time: <strong>{selectedProduct.leadTimeDays} days</strong> • Reorder Point: <strong>{selectedProduct.reorderPoint} units</strong>
              </Typography>
            </Box>
            <FormControl size="small" sx={{ minWidth: 260 }}>
              <InputLabel>Inspect Product Curve</InputLabel>
              <Select value={selectedProduct.id} label="Inspect Product Curve" onChange={(e) => setSelectedId(e.target.value)}>
                {forecasts.map((f) => (
                  <MenuItem key={f.id} value={f.id}>
                    {f.sku} — {f.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
          <Divider sx={{ mb: 2 }} />
          <Box sx={{ height: 270 }}>
            <Line
              data={projectionChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true } },
              }}
            />
          </Box>
        </Paper>
      )}

      {/* Forecast & ABC Pareto Table */}
      <Paper sx={{ p: 3, borderRadius: 3, border: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2 }}>
          <Typography variant="h6" fontWeight="bold">SKU Replenishment & ABC Classification Matrix</Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {['ALL', 'Critical', 'Warning', 'Healthy', 'Overstock'].map((r) => (
              <Chip
                key={r}
                label={r}
                clickable
                color={riskFilter === r ? 'primary' : 'default'}
                variant={riskFilter === r ? 'filled' : 'outlined'}
                onClick={() => setRiskFilter(r)}
                size="small"
              />
            ))}
          </Box>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 'bold' }}>SKU</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Product</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="center">ABC</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">On Hand</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Daily Demand</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Days Left</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">ROP</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Rec. Order</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Risk</TableCell>
                {canEdit && <TableCell sx={{ fontWeight: 'bold' }} align="right">Action</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredForecasts.map((f) => (
                <TableRow
                  key={f.id}
                  hover
                  selected={f.id === selectedProduct?.id}
                  onClick={() => setSelectedId(f.id)}
                  sx={{ cursor: 'pointer' }}
                >
                  <TableCell sx={{ fontFamily: 'monospace', fontWeight: 'bold', color: 'primary.main' }}>{f.sku}</TableCell>
                  <TableCell>{f.name}</TableCell>
                  <TableCell align="center">
                    <Chip
                      label={`Class ${f.abcClass}`}
                      size="small"
                      color={f.abcClass === 'A' ? 'secondary' : f.abcClass === 'B' ? 'primary' : 'default'}
                      variant="outlined"
                      sx={{ fontWeight: 'bold' }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold' }}>{f.quantity}</TableCell>
                  <TableCell align="right">{f.avgDailyDemand}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold', color: f.daysOfStockRemaining <= 3 ? 'error.main' : 'inherit' }}>
                    {f.daysOfStockRemaining}d
                  </TableCell>
                  <TableCell align="right">{f.reorderPoint}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 'bold', color: f.recommendedOrderQty > 0 ? 'primary.main' : 'text.secondary' }}>
                    {f.recommendedOrderQty > 0 ? `+${f.recommendedOrderQty}` : '—'}
                  </TableCell>
                  <TableCell>
                    <Chip label={f.riskLevel} size="small" color={getRiskColor(f.riskLevel)} sx={{ fontWeight: 'bold' }} />
                  </TableCell>
                  {canEdit && (
                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        size="small"
                        variant={f.recommendedOrderQty > 0 ? 'contained' : 'outlined'}
                        startIcon={<RestockIcon fontSize="small" />}
                        onClick={() => handleOpenRestock(f)}
                        sx={{ textTransform: 'none', fontWeight: 'bold' }}
                      >
                        Restock
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* 1-Click Replenishment Modal */}
      <Dialog open={Boolean(restockTarget)} onClose={() => setRestockTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight="bold">Execute Automated Replenishment</DialogTitle>
        <DialogContent dividers>
          {restockTarget && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
              <Typography variant="body2">
                <strong>Product:</strong> {restockTarget.name} ({restockTarget.sku})
              </Typography>
              <Typography variant="body2">
                <strong>Current Stock:</strong> {restockTarget.quantity} • <strong>Reorder Point:</strong> {restockTarget.reorderPoint}
              </Typography>
              <TextField
                type="number"
                label="Order Quantity"
                fullWidth
                value={restockQty}
                onChange={(e) => setRestockQty(e.target.value)}
                slotProps={{ htmlInput: { min: 1 } }}
              />
              <Typography variant="caption" color="text.secondary">
                Estimated Purchase Cost: <strong>${((parseInt(restockQty, 10) || 0) * restockTarget.unitPrice).toFixed(2)}</strong>
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRestockTarget(null)}>Cancel</Button>
          <Button variant="contained" disabled={submitting} onClick={handleConfirmRestock}>
            {submitting ? 'Processing...' : 'Confirm Stock In'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
