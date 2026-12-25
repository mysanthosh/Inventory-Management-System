import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link as RouterLink } from 'react-router-dom';
import api from '../api/client';
import { Box, Container, Paper, Typography, TextField, Button, Alert, CircularProgress } from '@mui/material';
import { Inventory as InventoryIcon } from '@mui/icons-material';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!token) return setError('Invalid reset link. Token is missing.');
    if (password.length < 6) return setError('Password must be at least 6 characters long.');
    if (password !== confirmPassword) return setError('Passwords do not match.');

    setLoading(true);
    try {
      await api.post('/api/auth/reset-password', { token, password });
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2500);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #1e3a8a 0%, #0284c7 100%)',
      }}
    >
      <Container maxWidth="xs">
        <Paper elevation={6} sx={{ p: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', borderRadius: 3 }}>
          <InventoryIcon sx={{ color: '#0284c7', fontSize: 38, mb: 2 }} />
          <Typography variant="h6" fontWeight="bold" gutterBottom>
            Create New Password
          </Typography>
          {error && <Alert severity="error" sx={{ width: '100%', mb: 2 }}>{error}</Alert>}
          {success && <Alert severity="success" sx={{ width: '100%', mb: 2 }}>Password updated! Redirecting to sign in...</Alert>}

          {!success && (
            <Box component="form" onSubmit={handleSubmit} sx={{ width: '100%' }}>
              <TextField margin="normal" required fullWidth type="password" label="New Password" value={password} onChange={(e) => setPassword(e.target.value)} sx={{ mb: 2 }} />
              <TextField margin="normal" required fullWidth type="password" label="Confirm New Password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} sx={{ mb: 3 }} />
              <Button type="submit" fullWidth variant="contained" disabled={loading} sx={{ py: 1.5, fontWeight: 'bold', textTransform: 'none', borderRadius: 2 }}>
                {loading ? <CircularProgress size={24} color="inherit" /> : 'Reset Password'}
              </Button>
            </Box>
          )}
          <Box sx={{ mt: 2.5 }}>
            <Button component={RouterLink} to="/login" variant="text" sx={{ textTransform: 'none', color: '#64748b' }}>
              Go to Sign In
            </Button>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
