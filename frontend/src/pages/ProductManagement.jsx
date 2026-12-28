import React, { useState, useEffect } from 'react';
import api from '../api/client';
import {
  Box,
  Typography,
  Paper,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  OutlinedInput,
  Chip,
  Alert,
  CircularProgress,
} from '@mui/material';
import { Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon } from '@mui/icons-material';

export default function ProductManagement() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unitPrice, setUnitPrice] = useState(25);
  const [leadTimeDays, setLeadTimeDays] = useState(5);
  const [quantity, setQuantity] = useState(0);
  const [lowStockThreshold, setLowStockThreshold] = useState(10);
  const [supplierIds, setSupplierIds] = useState([]);

  const fetchAll = async () => {
    try {
      const [pRes, cRes, sRes] = await Promise.all([
        api.get('/api/products'),
        api.get('/api/categories'),
        api.get('/api/suppliers'),
      ]);
      setProducts(pRes.data);
      setCategories(cRes.data);
      setSuppliers(sRes.data);
    } catch {
      setError('Failed to load catalog data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleOpen = (product = null) => {
    setError('');
    if (product) {
      setEditing(product);
      setSku(product.sku);
      setName(product.name);
      setDescription(product.description || '');
      setCategoryId(product.categoryId);
      setUnitPrice(product.unitPrice ?? 25);
      setLeadTimeDays(product.leadTimeDays ?? 5);
      setQuantity(product.quantity);
      setLowStockThreshold(product.lowStockThreshold);
      setSupplierIds((product.Suppliers || []).map((s) => s.id));
    } else {
      setEditing(null);
      setSku('');
      setName('');
      setDescription('');
      setCategoryId(categories[0]?.id || '');
      setUnitPrice(25);
      setLeadTimeDays(5);
      setQuantity(0);
      setLowStockThreshold(10);
      setSupplierIds([]);
    }
    setOpen(true);
  };

  const handleSave = async () => {
    try {
      const payload = { sku, name, description, categoryId, unitPrice, leadTimeDays, quantity, lowStockThreshold, supplierIds };
      if (editing) {
        await api.put(`/api/products/${editing.id}`, payload);
        setSuccess('Product updated successfully.');
      } else {
        await api.post('/api/products', payload);
        setSuccess('Product created successfully.');
      }
      setOpen(false);
      fetchAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save product.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;
    try {
      await api.delete(`/api/products/${id}`);
      setSuccess('Product deleted successfully.');
      fetchAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete product.');
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold">Products Catalog</Typography>
          <Typography variant="body1" color="text.secondary">Manage SKUs, unit pricing, lead times, thresholds, and supplier mappings.</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpen()} sx={{ fontWeight: 'bold' }}>
          Add Product
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Paper sx={{ borderRadius: 3, border: 1, borderColor: 'divider', overflow: 'hidden' }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 'bold' }}>SKU</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Product Name</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Category</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Unit Price</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Qty</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Stock Value</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Lead Time</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Suppliers</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {products.map((p) => {
                const price = Number(p.unitPrice || 0);
                return (
                  <TableRow key={p.id} hover>
                    <TableCell sx={{ fontFamily: 'monospace', fontWeight: 'bold', color: 'primary.main' }}>{p.sku}</TableCell>
                    <TableCell>{p.name}</TableCell>
                    <TableCell>{p.Category?.name || '—'}</TableCell>
                    <TableCell align="right">${price.toFixed(2)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 'bold' }}>{p.quantity}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 'bold', color: 'success.main' }}>
                      ${(price * p.quantity).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell align="right">{p.leadTimeDays || 5}d</TableCell>
                    <TableCell>
                      {(p.Suppliers || []).map((s) => (
                        <Chip key={s.id} label={s.name} size="small" sx={{ mr: 0.5, mb: 0.5 }} />
                      ))}
                    </TableCell>
                    <TableCell align="right">
                      <IconButton size="small" color="primary" onClick={() => handleOpen(p)}><EditIcon fontSize="small" /></IconButton>
                      <IconButton size="small" color="error" onClick={() => handleDelete(p.id)}><DeleteIcon fontSize="small" /></IconButton>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight="bold">{editing ? 'Edit Product' : 'Add New Product'}</DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 2 }}>
          <TextField label="SKU" required fullWidth value={sku} onChange={(e) => setSku(e.target.value)} />
          <TextField label="Product Name" required fullWidth value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="Description" fullWidth multiline rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          <FormControl fullWidth required>
            <InputLabel>Category</InputLabel>
            <Select value={categoryId} label="Category" onChange={(e) => setCategoryId(e.target.value)}>
              {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            </Select>
          </FormControl>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField type="number" label="Unit Price ($)" fullWidth value={unitPrice} onChange={(e) => setUnitPrice(Math.max(0, parseFloat(e.target.value) || 0))} />
            <TextField type="number" label="Supplier Lead Time (Days)" fullWidth value={leadTimeDays} onChange={(e) => setLeadTimeDays(Math.max(1, parseInt(e.target.value, 10) || 1))} />
          </Box>
          <Box sx={{ display: 'flex', gap: 2 }}>
            {!editing && (
              <TextField type="number" label="Initial Stock" fullWidth value={quantity} onChange={(e) => setQuantity(Math.max(0, parseInt(e.target.value, 10) || 0))} />
            )}
            <TextField type="number" label="Low Stock Threshold" fullWidth value={lowStockThreshold} onChange={(e) => setLowStockThreshold(Math.max(0, parseInt(e.target.value, 10) || 0))} />
          </Box>
          <FormControl fullWidth>
            <InputLabel>Suppliers</InputLabel>
            <Select
              multiple
              value={supplierIds}
              onChange={(e) => setSupplierIds(e.target.value)}
              input={<OutlinedInput label="Suppliers" />}
              renderValue={(selected) => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {selected.map((id) => {
                    const sup = suppliers.find((s) => s.id === id);
                    return <Chip key={id} label={sup?.name || id} size="small" />;
                  })}
                </Box>
              )}
            >
              {suppliers.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
