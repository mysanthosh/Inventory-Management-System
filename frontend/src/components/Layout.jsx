import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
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
} from '@mui/icons-material';

const drawerWidth = 260;

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);

  const handleLogout = async () => {
    setAnchorEl(null);
    await logout();
    navigate('/login');
  };

  const menuItems = [
    { text: 'Dashboard', icon: <DashboardIcon />, path: '/', roles: ['Admin', 'Editor', 'Viewer'] },
    { text: 'Inventory List', icon: <InventoryIcon />, path: '/inventory', roles: ['Admin', 'Editor', 'Viewer'] },
    { text: 'Stock In (Receive)', icon: <StockInIcon />, path: '/stock-in', roles: ['Admin', 'Editor'] },
    { text: 'Stock Out (Deduct)', icon: <StockOutIcon />, path: '/stock-out', roles: ['Admin', 'Editor'] },
    { text: 'Products Catalog', icon: <InventoryIcon sx={{ opacity: 0.75 }} />, path: '/products', roles: ['Admin', 'Editor'] },
    { text: 'Categories', icon: <CategoryIcon />, path: '/categories', roles: ['Admin', 'Editor'] },
    { text: 'Suppliers', icon: <SupplierIcon />, path: '/suppliers', roles: ['Admin', 'Editor'] },
    { text: 'User Management', icon: <PeopleIcon />, path: '/users', roles: ['Admin'] },
    { text: 'Reports', icon: <ReportIcon />, path: '/reports', roles: ['Admin', 'Editor', 'Viewer'] },
    { text: 'Cloud Telemetry', icon: <CloudIcon />, path: '/cloud-monitor', roles: ['Admin', 'Editor', 'Viewer'] },
    { text: 'Settings', icon: <SettingsIcon />, path: '/settings', roles: ['Admin', 'Editor', 'Viewer'] },
  ];

  const filteredMenuItems = menuItems.filter((item) => item.roles.includes(user?.role));

  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#1e293b', color: 'white' }}>
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, bgcolor: '#0f172a', minHeight: 64 }}>
        <InventoryIcon sx={{ color: '#38bdf8', fontSize: 32 }} />
      </Box>
      <Divider sx={{ bgcolor: '#334155' }} />
      <List sx={{ flexGrow: 1, px: 1, py: 2 }}>
        {filteredMenuItems.map((item) => {
          const isSelected = location.pathname === item.path;
          return (
            <ListItem key={item.text} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                onClick={() => {
                  navigate(item.path);
                  if (isMobile) setMobileOpen(false);
                }}
                sx={{
                  borderRadius: 2,
                  bgcolor: isSelected ? '#0284c7' : 'transparent',
                  color: isSelected ? 'white' : '#94a3b8',
                  '&:hover': {
                    bgcolor: isSelected ? '#0284c7' : '#334155',
                    color: 'white',
                  },
                  transition: 'all 0.2s',
                }}
              >
                <ListItemIcon sx={{ color: isSelected ? 'white' : '#64748b', minWidth: 40 }}>
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.text}
                  slotProps={{ primary: { fontWeight: isSelected ? 600 : 400, fontSize: '0.95rem' } }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
      <Divider sx={{ bgcolor: '#334155' }} />
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2, bgcolor: '#0f172a' }}>
        <Avatar sx={{ bgcolor: '#38bdf8', color: '#0f172a', fontWeight: 'bold' }}>
          {user?.name?.charAt(0).toUpperCase()}
        </Avatar>
        <Box sx={{ overflow: 'hidden' }}>
          <Typography variant="subtitle2" noWrap fontWeight="bold">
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
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#f8fafc' }}>
      <AppBar
        position="fixed"
        sx={{
          width: { md: `calc(100% - ${drawerWidth}px)` },
          ml: { md: `${drawerWidth}px` },
          bgcolor: 'white',
          color: '#1e293b',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <IconButton
              color="inherit"
              edge="start"
              onClick={() => setMobileOpen(!mobileOpen)}
              sx={{ display: { md: 'none' } }}
            >
              <MenuIcon />
            </IconButton>
            <Typography variant="h6" fontWeight="bold" sx={{ display: { xs: 'none', sm: 'block' } }}>
              Inventory Management System
            </Typography>
            <Chip
              icon={<CloudIcon sx={{ fontSize: 16 }} />}
              label="AWS Cloud Ready"
              size="small"
              color="primary"
              variant="outlined"
              sx={{ display: { xs: 'none', md: 'inline-flex' }, fontWeight: 600 }}
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2" fontWeight="medium" sx={{ mr: 1, color: '#64748b', display: { xs: 'none', sm: 'block' } }}>
              Logged in as <span style={{ color: '#0284c7', fontWeight: 600 }}>{user?.role}</span>
            </Typography>
            <Tooltip title="Account settings">
              <IconButton onClick={(e) => setAnchorEl(e.currentTarget)} size="small">
                <Avatar sx={{ width: 36, height: 36, bgcolor: '#0284c7' }}>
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
                  <Typography variant="subtitle2" fontWeight="bold" color="text.primary">
                    {user?.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {user?.email}
                  </Typography>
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
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
        >
          {drawerContent}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth, borderRight: 'none' },
          }}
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
