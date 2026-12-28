import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeContext';
import api from '../api/client';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Typography,
  Divider,
  IconButton,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Avatar,
  Menu,
  MenuItem,
  Tooltip,
  Chip,
  Badge,
  Popover,
  Button,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  Menu as MenuIcon,
  Dashboard as DashboardIcon,
  Inventory as InventoryIcon,
  Category as CategoryIcon,
  People as PeopleIcon,
  LocalShipping as SupplierIcon,
  AddShoppingCart as StockInIcon,
  RemoveShoppingCart as StockOutIcon,
  Assessment as ReportIcon,
  Settings as SettingsIcon,
  CloudQueue as CloudIcon,
  TrendingUp as ForecastIcon,
  History as AuditIcon,
  Notifications as BellIcon,
  DarkMode as DarkIcon,
  LightMode as LightIcon,
  WarningAmber as WarnIcon,
} from '@mui/icons-material';

const drawerWidth = 264;

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [bellAnchor, setBellAnchor] = useState(null);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    api
      .get('/api/stock/dashboard-stats')
      .then((res) => setAlerts(res.data.lowStockAlerts || []))
      .catch(() => {});
  }, [location.pathname]);

  const handleLogout = async () => {
    setAnchorEl(null);
    await logout();
    navigate('/login');
  };

  const navSections = [
    {
      label: 'ANALYTICS & INTELLIGENCE',
      items: [
        { text: 'Dashboard', icon: <DashboardIcon />, path: '/', roles: ['Admin', 'Editor', 'Viewer'] },
        { text: 'Demand Forecasting', icon: <ForecastIcon />, path: '/forecasting', roles: ['Admin', 'Editor', 'Viewer'] },
        { text: 'Cloud Telemetry', icon: <CloudIcon />, path: '/cloud-monitor', roles: ['Admin', 'Editor', 'Viewer'] },
      ],
    },
    {
      label: 'WAREHOUSE OPERATIONS',
      items: [
        { text: 'Inventory List', icon: <InventoryIcon />, path: '/inventory', roles: ['Admin', 'Editor', 'Viewer'] },
        { text: 'Stock In (Receive)', icon: <StockInIcon />, path: '/stock-in', roles: ['Admin', 'Editor'] },
        { text: 'Stock Out & Waste', icon: <StockOutIcon />, path: '/stock-out', roles: ['Admin', 'Editor'] },
        { text: 'Audit Ledger', icon: <AuditIcon />, path: '/audit-log', roles: ['Admin', 'Editor', 'Viewer'] },
      ],
    },
    {
      label: 'CATALOG & ADMINISTRATION',
      items: [
        { text: 'Products Catalog', icon: <InventoryIcon sx={{ opacity: 0.75 }} />, path: '/products', roles: ['Admin', 'Editor'] },
        { text: 'Categories', icon: <CategoryIcon />, path: '/categories', roles: ['Admin', 'Editor'] },
        { text: 'Suppliers', icon: <SupplierIcon />, path: '/suppliers', roles: ['Admin', 'Editor'] },
        { text: 'User Management', icon: <PeopleIcon />, path: '/users', roles: ['Admin'] },
        { text: 'Reports & S3', icon: <ReportIcon />, path: '/reports', roles: ['Admin', 'Editor', 'Viewer'] },
        { text: 'Settings', icon: <SettingsIcon />, path: '/settings', roles: ['Admin', 'Editor', 'Viewer'] },
      ],
    },
  ];

  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#0f172a', color: 'white' }}>
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.5, bgcolor: '#020617', minHeight: 64 }}>
        <InventoryIcon sx={{ color: '#38bdf8', fontSize: 30 }} />
        <Box>
          <Typography variant="subtitle1" fontWeight="bold" sx={{ lineHeight: 1.1, color: '#f8fafc', letterSpacing: 0.3 }}>
            IMS Cloud
          </Typography>
          <Typography variant="caption" sx={{ color: '#38bdf8', fontSize: '0.68rem', letterSpacing: 0.6 }}>
            ENTERPRISE EDITION
          </Typography>
        </Box>
      </Box>
      <Divider sx={{ bgcolor: '#1e293b' }} />

      <Box sx={{ flexGrow: 1, overflowY: 'auto', px: 1.25, py: 1.5 }}>
        {navSections.map((section) => {
          const visibleItems = section.items.filter((i) => i.roles.includes(user?.role));
          if (visibleItems.length === 0) return null;
          return (
            <Box key={section.label} sx={{ mb: 1.5 }}>
              <Typography
                variant="caption"
                sx={{ px: 1.5, py: 0.5, display: 'block', color: '#64748b', fontWeight: 700, fontSize: '0.68rem', letterSpacing: 0.8 }}
              >
                {section.label}
              </Typography>
              <List disablePadding>
                {visibleItems.map((item) => {
                  const isSelected = location.pathname === item.path;
                  return (
                    <ListItem key={item.text} disablePadding sx={{ mb: 0.3 }}>
                      <ListItemButton
                        onClick={() => {
                          navigate(item.path);
                          if (isMobile) setMobileOpen(false);
                        }}
                        sx={{
                          borderRadius: 2,
                          py: 0.85,
                          bgcolor: isSelected ? '#0284c7' : 'transparent',
                          color: isSelected ? 'white' : '#94a3b8',
                          '&:hover': {
                            bgcolor: isSelected ? '#0284c7' : '#1e293b',
                            color: 'white',
                          },
                          transition: 'all 0.15s',
                        }}
                      >
                        <ListItemIcon sx={{ color: isSelected ? 'white' : '#64748b', minWidth: 36 }}>
                          {item.icon}
                        </ListItemIcon>
                        <ListItemText
                          primary={item.text}
                          slotProps={{ primary: { fontWeight: isSelected ? 600 : 400, fontSize: '0.88rem' } }}
                        />
                      </ListItemButton>
                    </ListItem>
                  );
                })}
              </List>
            </Box>
          );
        })}
      </Box>

      <Divider sx={{ bgcolor: '#1e293b' }} />
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5, bgcolor: '#020617' }}>
        <Avatar sx={{ bgcolor: '#38bdf8', color: '#0f172a', fontWeight: 'bold', width: 36, height: 36 }}>
          {user?.name?.charAt(0).toUpperCase()}
        </Avatar>
        <Box sx={{ overflow: 'hidden' }}>
          <Typography variant="subtitle2" noWrap fontWeight="bold" color="#f8fafc">
            {user?.name}
          </Typography>
          <Typography variant="caption" noWrap sx={{ color: '#38bdf8', display: 'block' }}>
            {user?.role}
          </Typography>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${drawerWidth}px)` },
          ml: { md: `${drawerWidth}px` },
          bgcolor: 'background.paper',
          color: 'text.primary',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <IconButton color="inherit" edge="start" onClick={() => setMobileOpen(!mobileOpen)} sx={{ display: { md: 'none' } }}>
              <MenuIcon />
            </IconButton>
            <Typography variant="h6" fontWeight="bold" sx={{ display: { xs: 'none', sm: 'block' } }}>
              Inventory Management System
            </Typography>
            <Chip
              icon={<CloudIcon sx={{ fontSize: 16 }} />}
              label="AWS Multi-Tier"
              size="small"
              color="primary"
              variant="outlined"
              onClick={() => navigate('/cloud-monitor')}
              sx={{ display: { xs: 'none', md: 'inline-flex' }, fontWeight: 600, cursor: 'pointer' }}
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title={mode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}>
              <IconButton onClick={toggleMode} color="inherit" size="small">
                {mode === 'dark' ? <LightIcon sx={{ color: '#fbbf24' }} /> : <DarkIcon />}
              </IconButton>
            </Tooltip>

            <Tooltip title="Low-Stock Alerts">
              <IconButton color="inherit" size="small" onClick={(e) => setBellAnchor(e.currentTarget)}>
                <Badge badgeContent={alerts.length} color="error">
                  <BellIcon />
                </Badge>
              </IconButton>
            </Tooltip>

            <Popover
              open={Boolean(bellAnchor)}
              anchorEl={bellAnchor}
              onClose={() => setBellAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              <Box sx={{ width: 320, p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="subtitle2" fontWeight="bold">Active Stock Alerts ({alerts.length})</Typography>
                  <Button size="small" onClick={() => { setBellAnchor(null); navigate('/forecasting'); }}>
                    Forecast
                  </Button>
                </Box>
                <Divider sx={{ mb: 1 }} />
                {alerts.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                    All inventory levels are healthy.
                  </Typography>
                ) : (
                  <Box sx={{ maxHeight: 260, overflowY: 'auto' }}>
                    {alerts.slice(0, 6).map((a) => (
                      <Box key={a.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, overflow: 'hidden' }}>
                          <WarnIcon fontSize="small" color={a.quantity === 0 ? 'error' : 'warning'} />
                          <Box sx={{ overflow: 'hidden' }}>
                            <Typography variant="body2" fontWeight="bold" noWrap>{a.name}</Typography>
                            <Typography variant="caption" color="text.secondary">{a.sku}</Typography>
                          </Box>
                        </Box>
                        <Chip
                          label={a.quantity === 0 ? 'OUT' : `${a.quantity} left`}
                          size="small"
                          color={a.quantity === 0 ? 'error' : 'warning'}
                          sx={{ fontWeight: 'bold', ml: 1 }}
                        />
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            </Popover>

            <Typography variant="body2" fontWeight="medium" sx={{ ml: 1, color: 'text.secondary', display: { xs: 'none', sm: 'block' } }}>
              <span style={{ color: theme.palette.primary.main, fontWeight: 700 }}>{user?.role}</span>
            </Typography>

            <Tooltip title="Account settings">
              <IconButton onClick={(e) => setAnchorEl(e.currentTarget)} size="small">
                <Avatar sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontWeight: 'bold' }}>
                  {user?.name?.charAt(0).toUpperCase()}
                </Avatar>
              </IconButton>
            </Tooltip>

            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
              transformOrigin={{ horizontal: 'right', vertical: 'top' }}
              anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            >
              <MenuItem disabled>
                <Box>
                  <Typography variant="subtitle2" fontWeight="bold" color="text.primary">{user?.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{user?.email}</Typography>
                </Box>
              </MenuItem>
              <Divider />
              <MenuItem onClick={() => { setAnchorEl(null); navigate('/settings'); }}>Settings</MenuItem>
              <MenuItem onClick={handleLogout}>Logout</MenuItem>
            </Menu>
          </Box>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth } }}
        >
          {drawerContent}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{ display: { xs: 'none', md: 'block' }, '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth, borderRight: 'none' } }}
          open
        >
          {drawerContent}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { md: `calc(100% - ${drawerWidth}px)` },
          mt: '64px',
          minHeight: 'calc(100vh - 64px)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
