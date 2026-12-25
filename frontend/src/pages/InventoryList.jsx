import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import {
  Box,
  Typography,
  Paper,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Pagination,
  CircularProgress,
  Alert,
} from '@mui/material';

export default function InventoryList() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search) params.search = search;
      if (categoryId) params.categoryId = categoryId;
      if (status) params.status = status;

      const res = await api.get('/api/stock/inventory', { params });
      setProducts(res.data.products);
      setTotalPages(Math.max(1, res.data.totalPages));
    } catch (err) {
      setError('Failed to load inventory list.');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryId, status]);

  useEffect(() => {
    api.get('/api/categories').then((r) => setCategories(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" fontWeight="bold" color="#1e293b" gutterBottom>
          Inventory List
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Track and audit stock quantities, filter low-stock items, and inspect supplier chains.
        </Typography>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Paper sx={{ p: 2.5, mb: 3, borderRadius: 3, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 1fr' }, gap: 2 }}>
        <TextField
          size="small"
          label="Search by Name or SKU"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
        <FormControl size="small">
          <InputLabel>Category</InputLabel>
          <Select value={categoryId} label="Category" onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}>
            <MenuItem value="">All Categories</MenuItem>
            {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small">
          <InputLabel>Stock Status</InputLabel>
          <Select value={status} label="Stock Status" onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <MenuItem value="">All Statuses</MenuItem>
            <MenuItem value="In Stock">In Stock</MenuItem>
            <MenuItem value="Low Stock">Low Stock</MenuItem>
            <MenuItem value="Out of Stock">Out of Stock</MenuItem>
          </Select>
        </FormControl>
      </Paper>

      <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
        {loading ? (
          <Box sx={{ p: 6, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead sx={{ bgcolor: '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 'bold' }}>SKU</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Product Name</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Category</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Suppliers</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }} align="right">Quantity</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {products.length === 0 ? (
                  <TableRow><TableCell colSpan={6} align="center">No matching products found.</TableCell></TableRow>
                ) : (
                  products.map((p) => {
                    const isOut = p.quantity === 0;
                    const isLow = !isOut && p.quantity <= p.lowStockThreshold;
                    const label = isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock';
                    const color = isOut ? 'error' : isLow ? 'warning' : 'success';
                    return (
                      <TableRow key={p.id} hover>
                        <TableCell sx={{ fontFamily: 'monospace', fontWeight: 'bold', color: '#0284c7' }}>{p.sku}</TableCell>
                        <TableCell fontWeight="medium">{p.name}</TableCell>
                        <TableCell>{p.Category?.name || 'Uncategorized'}</TableCell>
                        <TableCell>{p.Suppliers?.map((s) => s.name).join(', ') || '—'}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>{p.quantity}</TableCell>
                        <TableCell><Chip label={label} color={color} size="small" sx={{ fontWeight: 'bold' }} /></TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'center' }}>
          <Pagination count={totalPages} page={page} onChange={(_, v) => setPage(v)} color="primary" />
        </Box>
      </Paper>
    </Box>
  );
}
