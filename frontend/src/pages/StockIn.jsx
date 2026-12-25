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
import { AddShoppingCart as StockInIcon } from '@mui/icons-material';

export default function StockIn() {
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [productId, setProductId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');

  const fetchData = async () => {
    try {
      const [prodRes, supRes, txRes] = await Promise.all([
        api.get('/api/products'),
        api.get('/api/suppliers'),
        api.get('/api/stock/transactions?limit=25'),
      ]);
      setProducts(prodRes.data);
      setSuppliers(supRes.data);
      setTransactions(txRes.data.transactions.filter((t) => t.type === 'IN').slice(0, 8));
    } catch {
      setError('Failed to load receiving data.');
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
    if (!productId || !qtyVal || qtyVal <= 0) {
      setError('Please select a product and enter a positive quantity.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/api/stock/receive', {
        productId,
        supplierId: supplierId || null,
        quantity: qtyVal,
        notes,
      });
      setSuccess(`Received ${qtyVal} units of ${res.data.product.name}. New stock: ${res.data.product.quantity}.`);
      setProductId('');
      setSupplierId('');
      setQuantity('');
      setNotes('');
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to receive stock.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" fontWeight="bold" color="#1e293b" gutterBottom>
          Stock Receiving (Stock In)
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Log incoming deliveries and increase inventory catalog quantities.
        </Typography>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 3 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '5fr 7fr' }, gap: 4 }}>
        <Paper sx={{ p: 4, borderRadius: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
            <StockInIcon color="primary" sx={{ fontSize: 30 }} />
            <Typography variant="h6" fontWeight="bold">Log Incoming Delivery</Typography>
          </Box>
          <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <FormControl fullWidth required>
              <InputLabel>Select Product</InputLabel>
              <Select value={productId} label="Select Product" onChange={(e) => setProductId(e.target.value)}>
                {products.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — In Stock: {p.quantity}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth>
              <InputLabel>Supplier (Optional)</InputLabel>
              <Select value={supplierId} label="Supplier (Optional)" onChange={(e) => setSupplierId(e.target.value)}>
                <MenuItem value="">None</MenuItem>
                {suppliers.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
              </Select>
            </FormControl>

            <TextField required fullWidth type="number" label="Quantity Received" value={quantity} onChange={(e) => setQuantity(e.target.value)} slotProps={{ htmlInput: { min: 1 } }} />
            <TextField fullWidth multiline rows={3} label="Delivery Notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="E.g., Container #CN-204, Batch A" />
            <Button type="submit" variant="contained" disabled={submitting} size="large" sx={{ py: 1.5, fontWeight: 'bold' }}>
              {submitting ? 'Updating...' : 'Receive Stock'}
            </Button>
          </Box>
        </Paper>

        <Paper sx={{ p: 4, borderRadius: 3 }}>
          <Typography variant="h6" fontWeight="bold" sx={{ mb: 3 }}>Recent Stock Deliveries</Typography>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 'bold' }}>Date</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>SKU</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Product</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }} align="right">Qty In</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Handled By</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {transactions.length === 0 ? (
                  <TableRow><TableCell colSpan={5} align="center">No recent stock-in transactions.</TableCell></TableRow>
                ) : (
                  transactions.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell>{new Date(tx.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell sx={{ fontWeight: 'bold', color: '#0284c7' }}>{tx.Product?.sku || 'N/A'}</TableCell>
                      <TableCell>{tx.Product?.name || 'Unknown'}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 'bold', color: '#16a34a' }}>+{tx.quantity}</TableCell>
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
