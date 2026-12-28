import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import { CircularProgress, Box } from '@mui/material';

import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import InventoryList from './pages/InventoryList';
import StockIn from './pages/StockIn';
import StockOut from './pages/StockOut';
import ProductManagement from './pages/ProductManagement';
import CategoryManagement from './pages/CategoryManagement';
import SupplierManagement from './pages/SupplierManagement';
import UserManagement from './pages/UserManagement';
import Reports from './pages/Reports';
import CloudMonitor from './pages/CloudMonitor';
import Forecasting from './pages/Forecasting';
import AuditLog from './pages/AuditLog';
import Settings from './pages/Settings';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress size={48} />
      </Box>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/" replace />;

  return <Layout>{children}</Layout>;
};

function AppContent() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="/" element={<ProtectedRoute allowedRoles={['Admin', 'Editor', 'Viewer']}><Dashboard /></ProtectedRoute>} />
      <Route path="/inventory" element={<ProtectedRoute allowedRoles={['Admin', 'Editor', 'Viewer']}><InventoryList /></ProtectedRoute>} />
      <Route path="/stock-in" element={<ProtectedRoute allowedRoles={['Admin', 'Editor']}><StockIn /></ProtectedRoute>} />
      <Route path="/stock-out" element={<ProtectedRoute allowedRoles={['Admin', 'Editor']}><StockOut /></ProtectedRoute>} />
      <Route path="/products" element={<ProtectedRoute allowedRoles={['Admin', 'Editor']}><ProductManagement /></ProtectedRoute>} />
      <Route path="/categories" element={<ProtectedRoute allowedRoles={['Admin', 'Editor']}><CategoryManagement /></ProtectedRoute>} />
      <Route path="/suppliers" element={<ProtectedRoute allowedRoles={['Admin', 'Editor']}><SupplierManagement /></ProtectedRoute>} />
      <Route path="/users" element={<ProtectedRoute allowedRoles={['Admin']}><UserManagement /></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute allowedRoles={['Admin', 'Editor', 'Viewer']}><Reports /></ProtectedRoute>} />
      <Route path="/cloud-monitor" element={<ProtectedRoute allowedRoles={['Admin', 'Editor', 'Viewer']}><CloudMonitor /></ProtectedRoute>} />
      <Route path="/forecasting" element={<ProtectedRoute allowedRoles={['Admin', 'Editor', 'Viewer']}><Forecasting /></ProtectedRoute>} />
      <Route path="/audit-log" element={<ProtectedRoute allowedRoles={['Admin', 'Editor', 'Viewer']}><AuditLog /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute allowedRoles={['Admin', 'Editor', 'Viewer']}><Settings /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </Router>
  );
}
