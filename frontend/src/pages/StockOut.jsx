import React, { useState, useEffect } from 'react';
import api from '../api/client';
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import { RemoveShoppingCart as StockOutIcon } from '@mui/icons-material';

export default function StockOut() {
  const [products, setProducts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reasonType, setReasonType] = useState('Sale / Dispatch');
  const [notes, setNotes] = useState('');

  const fetchData = async () => {
    try {
      const [prodRes, txRes] = await Promise.all([
        api.get('/api/products'),
        api.get('/api/stock/transactions?limit=25'),
      ]);
      setProducts(prodRes.data);
      setTransactions(txRes.data.transactions.filter((t) => t.type === 'OUT').slice(0, 8));
    } catch {
      setError('Failed to load products or transaction history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const qtyVal = parseInt(quantity, 10);
    if (!productId) return setError('Please select a product.');
    if (!qtyVal || qtyVal <= 0) return setError('Quantity must be greater than zero.');

    const selectedProd = products.find((p) => p.id === productId);
    if (selectedProd && selectedProd.quantity < qtyVal) {
      return setError(`Insufficient stock. The selected product only has ${selectedProd.quantity} units available.`);
    }

    setSubmitting(true);
    try {
      const formattedNotes = `[${reasonType}]${notes ? ` - ${notes}` : ''}`;
      const res = await api.post('/api/stock/deduct', {
        productId,
        quantity: qtyVal,
        notes: formattedNotes,
      });

      setSuccess(`Deducted ${qtyVal} units of ${res.data.product.name} (${reasonType}). New total: ${res.data.product.quantity} units.`);
      setProductId('');
      setQuantity('');
      setReasonType('Sale / Dispatch');
      setNotes('');
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to process stock deduction.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" fontWeight="bold" color="#1e293b" gutterBottom>
          Stock Deduction & Waste Logging (Stock Out)
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Deduct stock quantities for dispatches, sales, or formally tracked waste, damage, and expiration events.
        </Typography>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 3 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '5fr 7fr' }, gap: 4 }}>
        <Paper sx={{ p: 4, borderRadius: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
            <StockOutIcon color="error" sx={{ fontSize: 30 }} />
            <Typography variant="h6" fontWeight="bold">Log Outgoing Stock / Waste Event</Typography>
          </Box>

          <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <FormControl fullWidth required>
              <InputLabel>Select Product</InputLabel>
              <Select value={productId} label="Select Product" onChange={(e) => setProductId(e.target.value)}>
                {products.map((p) => (
                  <MenuItem key={p.id} value={p.id} disabled={p.quantity === 0}>
                    {p.name} (SKU: {p.sku}) — Available: {p.quantity} {p.quantity === 0 ? '[OUT OF STOCK]' : ''}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              required
              fullWidth
              type="number"
              label="Quantity Deducted"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              slotProps={{ htmlInput: { min: 1 } }}
            />

            <FormControl fullWidth required>
              <InputLabel>Deduction Reason Type</InputLabel>
              <Select value={reasonType} label="Deduction Reason Type" onChange={(e) => setReasonType(e.target.value)}>
                <MenuItem value="Sale / Dispatch">Sale / Dispatch</MenuItem>
                <MenuItem value="Waste / Spillage">Waste / Spillage</MenuItem>
                <MenuItem value="Damaged / Broken">Damaged / Broken</MenuItem>
                <MenuItem value="Expired">Expired</MenuItem>
                <MenuItem value="Inventory Correction">Inventory Correction</MenuItem>
              </Select>
            </FormControl>

            <TextField
              fullWidth
              multiline
              rows={3}
              label="Reason / Details"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="E.g., Discarded due to damaged seal, or Order #WO-8041"
            />

            <Button type="submit" variant="contained" disabled={submitting} color="error" size="large" sx={{ py: 1.5, fontWeight: 'bold' }}>
              {submitting ? 'Updating...' : 'Deduct Stock'}
            </Button>
          </Box>
        </Paper>

        <Paper sx={{ p: 4, borderRadius: 3 }}>
          <Typography variant="h6" fontWeight="bold" sx={{ mb: 3 }}>Recent Stock Deductions & Waste Logs</Typography>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 'bold' }}>Date</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>SKU</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Product</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }} align="right">Qty Out</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Reason</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Handled By</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {transactions.length === 0 ? (
                  <TableRow><TableCell colSpan={6} align="center">No recent stock-out transactions logged.</TableCell></TableRow>
                ) : (
                  transactions.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell>{new Date(tx.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell sx={{ fontWeight: 'bold', color: '#0284c7' }}>{tx.Product?.sku || 'N/A'}</TableCell>
                      <TableCell>{tx.Product?.name || 'Unknown'}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 'bold', color: '#ef4444' }}>-{tx.quantity}</TableCell>
                      <TableCell>{tx.notes || 'N/A'}</TableCell>
                      <TableCell>{tx.User?.name || 'System'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Box>
    </Box>
  );
}
