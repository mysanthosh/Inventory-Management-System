import React, { useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Box, Typography, Paper, TextField, Button, Alert, Divider } from '@mui/material';

export default function Settings() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 6) return setError('New password must be at least 6 characters.');
    if (newPassword !== confirmPassword) return setError('New passwords do not match.');

    setLoading(true);
    try {
      const res = await api.put('/api/auth/change-password', { currentPassword, newPassword });
      setSuccess(res.data.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box maxWidth="sm">
      <Typography variant="h4" fontWeight="bold" color="#1e293b" gutterBottom>
        Account Settings
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        View your profile details and update your account password.
      </Typography>

      <Paper sx={{ p: 3, mb: 3, borderRadius: 3 }}>
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>Profile Information</Typography>
        <Divider sx={{ mb: 2 }} />
        <Typography variant="body2"><strong>Name:</strong> {user?.name}</Typography>
        <Typography variant="body2" sx={{ mt: 0.5 }}><strong>Email:</strong> {user?.email}</Typography>
        <Typography variant="body2" sx={{ mt: 0.5 }}><strong>Role:</strong> {user?.role}</Typography>
      </Paper>

      <Paper sx={{ p: 3, borderRadius: 3 }}>
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>Change Password</Typography>
        <Divider sx={{ mb: 2 }} />
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField required type="password" label="Current Password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          <TextField required type="password" label="New Password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          <TextField required type="password" label="Confirm New Password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          <Button type="submit" variant="contained" disabled={loading} sx={{ py: 1.2, fontWeight: 'bold', textTransform: 'none' }}>
            {loading ? 'Updating...' : 'Update Password'}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
