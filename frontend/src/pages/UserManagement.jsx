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
  Chip,
  Switch,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
} from '@mui/material';
import { PersonAdd as AddUserIcon, CheckCircle } from '@mui/icons-material';

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', roleId: '' });

  const fetchAll = async () => {
    try {
      const [uRes, rRes] = await Promise.all([api.get('/api/users'), api.get('/api/users/roles')]);
      setUsers(uRes.data);
      setRoles(rRes.data);
    } catch {
      setError('Failed to fetch users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleCreate = async () => {
    setError('');
    try {
      await api.post('/api/users', form);
      setSuccess('User created successfully.');
      setOpen(false);
      setForm({ name: '', email: '', password: '', roleId: '' });
      fetchAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create user.');
    }
  };

  const handleToggle = async (id) => {
    setError('');
    try {
      const res = await api.put(`/api/users/${id}/status`);
      setSuccess(res.data.message);
      fetchAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status.');
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold" color="#1e293b">User Management</Typography>
          <Typography variant="body1" color="text.secondary">
            Manage roles and account access. Deactivating a user immediately revokes their active sessions.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddUserIcon />} onClick={() => { setForm({ name: '', email: '', password: '', roleId: roles[1]?.id || '' }); setOpen(true); }} sx={{ fontWeight: 'bold' }}>
          Add User
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <TableContainer>
          <Table>
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 'bold' }}>Name</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Email</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Role</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }} align="right">Active Toggle</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id} hover>
                  <TableCell sx={{ fontWeight: 'bold' }}>{u.name}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <Chip label={u.Role?.name || 'Viewer'} size="small" color={u.Role?.name === 'Admin' ? 'primary' : 'default'} />
                  </TableCell>
                  <TableCell>
                    <Chip
                      icon={u.isActive ? <CheckCircle fontSize="small" /> : undefined}
                      label={u.isActive ? 'Active' : 'Inactive'}
                      color={u.isActive ? 'success' : 'error'}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Switch checked={Boolean(u.isActive)} onChange={() => handleToggle(u.id)} color="primary" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight="bold">Register New User</DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          <TextField label="Full Name" required fullWidth value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="Email Address" required fullWidth value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <TextField label="Temporary Password" required type="password" fullWidth value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <FormControl fullWidth required>
            <InputLabel>Role</InputLabel>
            <Select value={form.roleId} label="Role" onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
              {roles.map((r) => <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>)}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>Create User</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
