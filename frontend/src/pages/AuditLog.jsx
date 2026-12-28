import React, { useState, useEffect } from 'react';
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
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  CircularProgress,
  Alert,
} from '@mui/material';
import { Download as DownloadIcon } from '@mui/icons-material';

const WASTE_KEYWORDS = ['Waste / Spillage', 'Damaged / Broken', 'Expired'];

export default function AuditLog() {
  const [transactions, setTransactions] = useState([]);
  const [filterType, setFilterType] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/api/stock/transactions?limit=200')
      .then((res) => setTransactions(res.data.transactions || []))
      .catch(() => setError('Failed to load audit ledger.'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = transactions.filter((tx) => {
    const notes = tx.notes || '';
    const isWaste = tx.type === 'OUT' && WASTE_KEYWORDS.some((k) => notes.includes(k));

    if (filterType === 'IN' && tx.type !== 'IN') return false;
    if (filterType === 'OUT' && tx.type !== 'OUT') return false;
    if (filterType === 'WASTE' && !isWaste) return false;

    if (search) {
      const q = search.toLowerCase();
      const hay = `${tx.Product?.sku || ''} ${tx.Product?.name || ''} ${tx.User?.name || ''} ${notes}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const exportCsv = () => {
    const headers = ['Timestamp', 'Type', 'SKU', 'Product', 'Quantity', 'Operator', 'Notes'];
    const rows = filtered.map((tx) => [
      new Date(tx.createdAt).toISOString(),
      tx.type,
      tx.Product?.sku || 'N/A',
      `"${(tx.Product?.name || '').replace(/"/g, '""')}"`,
      tx.quantity,
      `"${(tx.User?.name || 'System').replace(/"/g, '""')}"`,
      `"${(tx.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `IMS_Audit_Ledger_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold" gutterBottom>
            Immutable Audit Ledger
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Complete searchable record of every stock movement, supplier delivery, and waste write-off.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<DownloadIcon />} onClick={exportCsv} sx={{ textTransform: 'none', fontWeight: 'bold' }}>
          Export Filtered CSV ({filtered.length})
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Paper sx={{ p: 2.5, mb: 3, borderRadius: 3, border: 1, borderColor: 'divider', display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr' }, gap: 2 }}>
        <TextField
          size="small"
          label="Search SKU, Product, Staff, or Reason"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <FormControl size="small">
          <InputLabel>Event Filter</InputLabel>
          <Select value={filterType} label="Event Filter" onChange={(e) => setFilterType(e.target.value)}>
            <MenuItem value="ALL">All Events</MenuItem>
            <MenuItem value="IN">Stock In (Deliveries)</MenuItem>
            <MenuItem value="OUT">Stock Out (All Deductions)</MenuItem>
            <MenuItem value="WASTE">Waste / Damage / Expired Only</MenuItem>
          </Select>
        </FormControl>
      </Paper>

      <Paper sx={{ borderRadius: 3, border: 1, borderColor: 'divider', overflow: 'hidden' }}>
        <TableContainer sx={{ maxHeight: 540 }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 'bold' }}>Timestamp</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>SKU</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Product</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Qty</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Operator</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Reason / Audit Notes</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} align="center">No matching audit records.</TableCell></TableRow>
              ) : (
                filtered.map((tx) => {
                  const isWaste = tx.type === 'OUT' && WASTE_KEYWORDS.some((k) => (tx.notes || '').includes(k));
                  return (
                    <TableRow key={tx.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{new Date(tx.createdAt).toLocaleString()}</TableCell>
                      <TableCell>
                        <Chip
                          label={isWaste ? 'WASTE' : tx.type}
                          size="small"
                          color={tx.type === 'IN' ? 'success' : isWaste ? 'warning' : 'error'}
                          sx={{ fontWeight: 'bold', minWidth: 64 }}
                        />
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontWeight: 'bold', color: 'primary.main' }}>{tx.Product?.sku || 'N/A'}</TableCell>
                      <TableCell>{tx.Product?.name || 'Unknown'}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 'bold', color: tx.type === 'IN' ? 'success.main' : 'error.main' }}>
                        {tx.type === 'IN' ? `+${tx.quantity}` : `-${tx.quantity}`}
                      </TableCell>
                      <TableCell>{tx.User?.name || 'System'}</TableCell>
                      <TableCell>{tx.notes || '—'}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
