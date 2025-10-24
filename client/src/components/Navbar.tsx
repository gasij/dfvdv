import React from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  IconButton,
  Menu,
  MenuItem,
  Chip,
} from '@mui/material';
import {
  Menu as MenuIcon,
  AccountCircle,
  TrendingUp,
  Analytics,
  SignalCellularAlt,
  Settings,
  Home,
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';

const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);

  const handleMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const navigationItems = [
    { path: '/', label: 'Панель', icon: <Home /> },
    { path: '/analysis', label: 'Анализ', icon: <Analytics /> },
    { path: '/signals', label: 'Сигналы', icon: <SignalCellularAlt /> },
    { path: '/symbols', label: 'Символы', icon: <TrendingUp /> },
    { path: '/settings', label: 'Настройки', icon: <Settings /> },
    { path: '/test', label: 'Тест API', icon: <Analytics /> },
    { path: '/raw', label: 'Сырые Данные', icon: <Analytics /> },
    { path: '/futures', label: 'Фьючерсы', icon: <TrendingUp /> },
    { path: '/backtest', label: 'Бэктест', icon: <Analytics /> },
  ];

  return (
    <AppBar position="static" sx={{ backgroundColor: '#1a1a1a', borderBottom: '1px solid #333' }}>
      <Toolbar>
        <IconButton
          size="large"
          edge="start"
          color="inherit"
          aria-label="menu"
          sx={{ mr: 2 }}
        >
          <MenuIcon />
        </IconButton>
        
        <Typography
          variant="h6"
          component="div"
          sx={{ 
            flexGrow: 1, 
            fontWeight: 'bold',
            background: 'linear-gradient(45deg, #00d4aa, #ff6b6b)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          Анализатор Умных Денег
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {navigationItems.map((item) => (
            <Button
              key={item.path}
              color="inherit"
              startIcon={item.icon}
              onClick={() => navigate(item.path)}
              sx={{
                color: location.pathname === item.path ? '#00d4aa' : 'inherit',
                '&:hover': {
                  backgroundColor: 'rgba(0, 212, 170, 0.1)',
                },
              }}
            >
              {item.label}
            </Button>
          ))}

          <Chip
            label="ОНЛАЙН"
            color="success"
            size="small"
            sx={{ ml: 2 }}
          />

          <IconButton
            size="large"
            aria-label="account of current user"
            aria-controls="menu-appbar"
            aria-haspopup="true"
            onClick={handleMenu}
            color="inherit"
          >
            <AccountCircle />
          </IconButton>
          <Menu
            id="menu-appbar"
            anchorEl={anchorEl}
            anchorOrigin={{
              vertical: 'top',
              horizontal: 'right',
            }}
            keepMounted
            transformOrigin={{
              vertical: 'top',
              horizontal: 'right',
            }}
            open={Boolean(anchorEl)}
            onClose={handleClose}
          >
            <MenuItem onClick={handleClose}>Профиль</MenuItem>
            <MenuItem onClick={handleClose}>Мой аккаунт</MenuItem>
          </Menu>
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
