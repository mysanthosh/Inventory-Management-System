import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Paper,
  Typography,
  Box,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Alert,
  CircularProgress,
  Divider,
  Snackbar,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import {
  Inventory as ProductIcon,
  Category as CategoryIcon,
  LocalShipping as SupplierIcon,
  People as ActiveUsersIcon,
  Warning as LowStockIcon,
  FlashOn as QuickIcon,
  ExpandMore as ExpandMoreIcon,
  CloudDone as CloudDoneIcon,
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

export default function Dashboard() {
  const { user } = useAuth();
  const canEdit = user?.role === 'Admin' || user?.role === 'Editor';

  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cloudHealth, setCloudHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Summary Dialogs
  const [openProductsDialog, setOpenProductsDialog] = useState(false);
  const [openCategoriesDialog, setOpenCategoriesDialog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Adjust State
  const [adjustProductId, setAdjustProductId] = useState('');
  const [adjustType, setAdjustType] = useState('IN');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  // Toast
  const [toast, setToast] = useState({ open: false, msg: '', severity: 'success' });

  const showToast = (msg, severity = 'success') => setToast({ open: true, msg, severity });

  const fetchDashboardData = async () => {
    try {
      const [statsRes, prodRes, catRes, healthRes] = await Promise.all([
        api.get('/api/stock/dashboard-stats'),
        api.get('/api/products'),
        api.get('/api/categories'),
        api.get('/health').catch(() => ({ data: null })),
      ]);
      setStats(statsRes.data);
      setProducts(prodRes.data);
      setCategories(catRes.data);
      setCloudHealth(healthRes.data);
    } catch (err) {
      console.error(err);
      setError('Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleQuickAdjust = async (e) => {
    e.preventDefault();
    if (!adjustProductId) return showToast('Please select a product', 'warning');
    const qty = parseInt(adjustQty, 10);
    if (!qty || qty <= 0) return showToast('Enter a valid quantity greater than zero', 'warning');

    setAdjusting(true);
    try {
      const endpoint = adjustType === 'IN' ? '/api/stock/receive' : '/api/stock/deduct';
      const res = await api.post(endpoint, {
        productId: adjustProductId,
        quantity: qty,
        notes: adjustNotes || (adjustType === 'IN' ? 'Quick Dashboard Receive' : '[Sale / Dispatch] - Quick Dashboard Deduct'),
      });
      showToast(res.data.message || 'Stock adjusted successfully!', 'success');
      setAdjustProductId('');
      setAdjustQty('');
      setAdjustNotes('');
      fetchDashboardData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to adjust stock', 'error');
    } finally {
      setAdjusting(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '70vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !stats) {
    return <Alert severity="error">{error || 'Unable to load dashboard'}</Alert>;
  }

  const { summary, lowStockAlerts, recentTransactions, stockMovement } = stats;

  const chartData = {
    labels: stockMovement.map((d) => d.date),
    datasets: [
      {
        label: 'Stock Received (IN)',
        data: stockMovement.map((d) => d.received),
        borderColor: '#0284c7',
        backgroundColor: 'rgba(2, 132, 199, 0.12)',
        fill: true,
        tension: 0.35,
      },
      {
        label: 'Stock Deducted (OUT)',
        data: stockMovement.map((d) => d.deducted),
        borderColor: '#ef4444',
        backgroundColor: 'rgba(239, 68, 68, 0.08)',
        fill: true,
        tension: 0.35,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' } },
    scales: {
      y: { beginAtZero: true, grid: { color: '#e2e8f0' } },
      x: { grid: { display: false } },
    },
  };

  const summaryCards = [
    {
      title: 'Total Products',
      subtitle: 'Click to inspect catalog',
      value: summary.totalProducts,
      icon: <ProductIcon sx={{ fontSize: 32 }} />,
      color: '#0284c7',
      bg: '#f0f9ff',
      onClick: () => setOpenProductsDialog(true),
      clickable: true,
    },
    {
      title: 'Total Categories',
      subtitle: 'Click to view by category',
      value: summary.totalCategories,
      icon: <CategoryIcon sx={{ fontSize: 32 }} />,
      color: '#0d9488',
      bg: '#f0fdfa',
      onClick: () => setOpenCategoriesDialog(true),
      clickable: true,
    },
    {
      title: 'Total Suppliers',
      subtitle: 'Active supply partners',
      value: summary.totalSuppliers,
      icon: <SupplierIcon sx={{ fontSize: 32 }} />,
      color: '#7c3aed',
      bg: '#f5f3ff',
      clickable: false,
    },
    {
      title: 'Active Staff',
      subtitle: 'Authorized accounts',
      value: summary.totalActiveUsers,
      icon: <ActiveUsersIcon sx={{ fontSize: 32 }} />,
      color: '#ea580c',
      bg: '#fff7ed',
      clickable: false,
    },
  ];

  return (
    <Box sx={{ flexGrow: 1 }}>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold" color="#1e293b" gutterBottom>
            Operations Dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Real-time metrics, stock movement trends, and cloud infrastructure status.
          </Typography>
        </Box>
        {cloudHealth?.cloud && (
          <Paper
            variant="outlined"
            sx={{ px: 2, py: 1, borderRadius: 2.5, display: 'flex', alignItems: 'center', gap: 1.5, bgcolor: '#f0f9ff', borderColor: '#bae6fd' }}
          >
            <CloudDoneIcon color="primary" />
            <Box>
              <Typography variant="caption" fontWeight="bold" color="#0369a1" display="block">
                AWS Region: {cloudHealth.cloud.region} • DB: {cloudHealth.cloud.database}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                S3 Archival: {cloudHealth.cloud.s3ArchiveEnabled ? `Connected (${cloudHealth.cloud.s3Bucket})` : 'Local Mode (configure AWS_S3_BUCKET)'}
              </Typography>
            </Box>
          </Paper>
        )}
      </Box>

      {/* Summary KPI Cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 3, mb: 4 }}>
        {summaryCards.map((card, idx) => (
          <Card
            key={idx}
            onClick={card.onClick}
            sx={{
              borderRadius: 3,
              boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
              border: '1px solid #f1f5f9',
              cursor: card.clickable ? 'pointer' : 'default',
              transition: 'all 0.2s',
              '&:hover': card.clickable
                ? { transform: 'translateY(-4px)', borderColor: card.color, boxShadow: '0 10px 15px -3px rgba(0,0,0,0.08)' }
                : { transform: 'translateY(-2px)' },
            }}
          >
            <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 3 }}>
              <Box>
                <Typography variant="body2" color="text.secondary" fontWeight="medium">
                  {card.title}
                </Typography>
                <Typography variant="h4" fontWeight="bold" color="#1e293b" sx={{ my: 0.5 }}>
                  {card.value}
                </Typography>
                <Typography variant="caption" sx={{ color: card.clickable ? card.color : 'text.secondary' }}>
                  {card.subtitle}
                </Typography>
              </Box>
              <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: card.bg, color: card.color, display: 'flex' }}>
                {card.icon}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* 7-Day Stock Trend Graph */}
      <Paper sx={{ p: 3, mb: 4, borderRadius: 3, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', border: '1px solid #f1f5f9' }}>
        <Typography variant="h6" fontWeight="bold" color="#1e293b" sx={{ mb: 3 }}>
          Stock Movement Trend (Last 7 Days)
        </Typography>
        <Box sx={{ height: 300 }}>
          <Line data={chartData} options={chartOptions} />
        </Box>
      </Paper>

      {/* Low Stock Alerts & Quick Stock Adjuster */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: canEdit ? '1fr 1fr' : '1fr' }, gap: 3, mb: 4 }}>
        <Paper sx={{ p: 3, borderRadius: 3, height: 380, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <LowStockIcon color="warning" />
            <Typography variant="h6" fontWeight="bold" color="#1e293b">
              Low Stock Alerts ({lowStockAlerts.length})
            </Typography>
          </Box>
          <Divider sx={{ mb: 2 }} />
          <Box sx={{ flexGrow: 1, overflowY: 'auto' }}>
            {lowStockAlerts.length === 0 ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80%' }}>
                <Typography variant="body2" color="text.secondary">All stock levels are optimal.</Typography>
              </Box>
            ) : (
              lowStockAlerts.map((product) => (
                <Box
                  key={product.id}
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    p: 1.5,
                    mb: 1,
                    borderRadius: 2,
                    bgcolor: product.quantity === 0 ? '#fef2f2' : '#fffbeb',
                    borderLeft: `4px solid ${product.quantity === 0 ? '#ef4444' : '#f59e0b'}`,
                  }}
                >
                  <Box>
                    <Typography variant="subtitle2" fontWeight="bold" color="#1e293b">{product.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      SKU: {product.sku} • Threshold: {product.lowStockThreshold}
                    </Typography>
                  </Box>
                  <Chip
                    label={product.quantity === 0 ? 'OUT OF STOCK' : `${product.quantity} left`}
                    size="small"
                    color={product.quantity === 0 ? 'error' : 'warning'}
                    sx={{ fontWeight: 'bold' }}
                  />
                </Box>
              ))
            )}
          </Box>
        </Paper>

        {canEdit && (
          <Paper sx={{ p: 3, borderRadius: 3, height: 380, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <QuickIcon color="primary" />
              <Typography variant="h6" fontWeight="bold" color="#1e293b">
                Quick Stock Adjuster
              </Typography>
            </Box>
            <Divider sx={{ mb: 2 }} />
            <Box component="form" onSubmit={handleQuickAdjust} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <FormControl fullWidth size="small" required>
                <InputLabel>Select Product</InputLabel>
                <Select value={adjustProductId} label="Select Product" onChange={(e) => setAdjustProductId(e.target.value)}>
                  {products.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — Qty: {p.quantity}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Box sx={{ display: 'flex', gap: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Action</InputLabel>
                  <Select value={adjustType} label="Action" onChange={(e) => setAdjustType(e.target.value)}>
                    <MenuItem value="IN">Receive (+IN)</MenuItem>
                    <MenuItem value="OUT">Deduct (-OUT)</MenuItem>
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  fullWidth
                  required
                  type="number"
                  label="Quantity"
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  slotProps={{ htmlInput: { min: 1 } }}
                />
              </Box>

              <TextField
                size="small"
                fullWidth
                label="Notes / Reason"
                value={adjustNotes}
                onChange={(e) => setAdjustNotes(e.target.value)}
                placeholder="Optional note..."
              />

              <Button type="submit" variant="contained" disabled={adjusting} color={adjustType === 'IN' ? 'primary' : 'error'} sx={{ py: 1, fontWeight: 'bold', textTransform: 'none', borderRadius: 2 }}>
                {adjusting ? 'Adjusting...' : `${adjustType === 'IN' ? 'Add' : 'Deduct'} Inventory`}
              </Button>
            </Box>
          </Paper>
        )}
      </Box>

      {/* Recent Transactions */}
      <Paper sx={{ p: 3, borderRadius: 3, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', border: '1px solid #f1f5f9' }}>
        <Typography variant="h6" fontWeight="bold" color="#1e293b" sx={{ mb: 2 }}>
          Recent Stock Transactions
        </Typography>
        <TableContainer>
          <Table sx={{ minWidth: 650 }} size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 'bold' }}>Timestamp</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>SKU</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Product Name</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Quantity</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Logged By</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Notes / Reason</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {recentTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">No transactions logged yet.</TableCell>
                </TableRow>
              ) : (
                recentTransactions.map((tx) => (
                  <TableRow key={tx.id} hover>
                    <TableCell>{new Date(tx.createdAt).toLocaleString()}</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', fontFamily: 'monospace' }}>{tx.Product ? tx.Product.sku : 'N/A'}</TableCell>
                    <TableCell>{tx.Product ? tx.Product.name : 'Unknown'}</TableCell>
                    <TableCell>
                      <Chip label={tx.type} size="small" color={tx.type === 'IN' ? 'success' : 'error'} sx={{ fontWeight: 'bold', width: 52 }} />
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 'bold' }}>{tx.quantity}</TableCell>
                    <TableCell>{tx.User ? tx.User.name : 'System'}</TableCell>
                    <TableCell>{tx.notes}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Products Catalog Summary Dialog */}
      <Dialog open={openProductsDialog} onClose={() => { setOpenProductsDialog(false); setSearchQuery(''); }} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 'bold', color: '#1e293b' }}>Products Catalog Summary</DialogTitle>
        <DialogContent dividers>
          <TextField
            placeholder="Search products by name or SKU..."
            size="small"
            fullWidth
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ mb: 2 }}
          />
          <TableContainer sx={{ maxHeight: 400 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 'bold', bgcolor: '#f8fafc' }}>SKU</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', bgcolor: '#f8fafc' }}>Product Name</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', bgcolor: '#f8fafc' }}>Category</TableCell>
                  <TableCell sx={{ fontWeight: 'bold', bgcolor: '#f8fafc' }} align="right">Qty in Stock</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {products
                  .filter((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.sku.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((p) => {
                    const isLow = p.quantity <= p.lowStockThreshold;
                    return (
                      <TableRow key={p.id} hover>
                        <TableCell sx={{ fontFamily: 'monospace', fontWeight: 'bold' }}>{p.sku}</TableCell>
                        <TableCell>{p.name}</TableCell>
                        <TableCell>{p.Category?.name || 'Uncategorized'}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold', color: p.quantity === 0 ? '#dc2626' : isLow ? '#d97706' : 'inherit' }}>
                          {p.quantity} {isLow && '⚠'}
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setOpenProductsDialog(false); setSearchQuery(''); }}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Categories & Linked Products Dialog */}
      <Dialog open={openCategoriesDialog} onClose={() => setOpenCategoriesDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 'bold', color: '#1e293b' }}>Categories & Linked Products</DialogTitle>
        <DialogContent dividers>
          {categories.map((cat) => {
            const catProducts = products.filter((p) => p.categoryId === cat.id);
            return (
              <Accordion key={cat.id} sx={{ mb: 1, border: '1px solid #e2e8f0', boxShadow: 'none', '&:before': { display: 'none' }, borderRadius: '8px !important' }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Box sx={{ display: 'flex', alignItems: 'center', width: '100%', justifyContent: 'space-between', pr: 2 }}>
                    <Box>
                      <Typography fontWeight="bold" color="#0f172a">{cat.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{cat.description || 'No description provided.'}</Typography>
                    </Box>
                    <Chip label={`${catProducts.length} Products`} size="small" color="primary" variant="outlined" />
                  </Box>
                </AccordionSummary>
                <AccordionDetails sx={{ borderTop: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                  {catProducts.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 2 }}>
                      No products mapped to this category.
                    </Typography>
                  ) : (
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 'bold' }}>SKU</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>Product Name</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }} align="right">Qty</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {catProducts.map((p) => (
                          <TableRow key={p.id} hover>
                            <TableCell sx={{ fontFamily: 'monospace' }}>{p.sku}</TableCell>
                            <TableCell>{p.name}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold' }}>{p.quantity}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </AccordionDetails>
              </Accordion>
            );
          })}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCategoriesDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert onClose={() => setToast({ ...toast, open: false })} severity={toast.severity} sx={{ width: '100%', boxShadow: 3 }}>
          {toast.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
