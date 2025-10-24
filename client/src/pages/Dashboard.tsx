import React, { useState, useEffect } from 'react';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  LinearProgress,
  Chip,
  Alert,
  Button,
} from '@mui/material';
import {
  TrendingUp,
  SignalCellularAlt,
  Analytics,
  Warning,
  CheckCircle,
  Error,
} from '@mui/icons-material';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { apiService } from '../services/apiService';

interface DashboardStats {
  total_signals: string;
  active_signals: string;
  buy_signals: string;
  sell_signals: string;
  strong_signals: string;
  medium_signals: string;
  weak_signals: string;
  avg_confluence: string;
  avg_risk_reward: string;
  last_signal: string;
}

interface HealthStatus {
  status: string;
  services: {
    database: { status: string };
    binance: { status: string };
  };
  memory: {
    rss: string;
    heapUsed: string;
  };
}

interface Signal {
  id: number;
  symbol: string;
  timeframe: string;
  signalType: string;
  signalStrength: string;
  price: number;
  fibonacciLevel: number;
  fibonacciRatio: number;
  smartMoneyConfirmation: boolean;
  volumeConfirmation: boolean;
  confluenceScore: number;
  takeProfit: number;
  stopLoss: number;
  riskRewardRatio: number;
  timestamp: string;
  isActive: boolean;
  createdAt: string;
}

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      console.log('Loading dashboard data...');
      
      const [statsData, healthData, signalsData] = await Promise.all([
        apiService.getSignalStats('24h'),
        apiService.getHealthStatus(),
        apiService.getSignals({ limit: 10, active: 'true' }),
      ]);
      
      console.log('Stats data:', statsData.data);
      console.log('Health data:', healthData.data);
      console.log('Signals data:', signalsData.data);
      console.log('Signals array length:', signalsData.data?.length || 0);
      
      setStats(statsData.data.overview);
      setHealth(healthData.data);
      setSignals(signalsData.data || []);
      setError(null);
      
      console.log('✅ Dashboard data loaded successfully');
      console.log('Stats:', statsData.data.overview);
      console.log('Health:', healthData.data);
      console.log('Signals count:', signalsData.data?.length || 0);
    } catch (err) {
      setError('Failed to load dashboard data');
      console.error('Dashboard error:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'OK': return 'success';
      case 'ERROR': return 'error';
      case 'DEGRADED': return 'warning';
      default: return 'default';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'OK': return <CheckCircle />;
      case 'ERROR': return <Error />;
      case 'DEGRADED': return <Warning />;
      default: return <Warning />;
    }
  };

  if (loading) {
    return (
      <Box sx={{ width: '100%' }}>
        <LinearProgress />
        <Typography variant="h6" sx={{ mt: 2, textAlign: 'center' }}>
          Загрузка панели...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" action={
        <Button color="inherit" size="small" onClick={loadDashboardData}>
          Повторить
        </Button>
      }>
        {error}
      </Alert>
    );
  }

  // Mock data for charts
  const signalTrendData = [
    { time: '00:00', signals: 12 },
    { time: '04:00', signals: 8 },
    { time: '08:00', signals: 15 },
    { time: '12:00', signals: 22 },
    { time: '16:00', signals: 18 },
    { time: '20:00', signals: 25 },
  ];

  const confluenceData = [
    { level: '0.6-0.7', count: 5 },
    { level: '0.7-0.8', count: 12 },
    { level: '0.8-0.9', count: 8 },
    { level: '0.9-1.0', count: 3 },
  ];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">
          Панель Управления
        </Typography>
        <Button
          variant="outlined"
          onClick={loadDashboardData}
          disabled={loading}
          startIcon={loading ? <LinearProgress sx={{ width: 20, height: 20 }} /> : <Analytics />}
        >
          {loading ? 'Загрузка...' : 'Обновить'}
        </Button>
      </Box>

      {/* Health Status */}
      {health && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Статус Системы
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {getStatusIcon(health.status)}
                  <Typography variant="body2">
                    Общий: <Chip label={health.status} color={getStatusColor(health.status)} size="small" />
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {getStatusIcon(health.services.database.status)}
                  <Typography variant="body2">
                    База данных: <Chip label={health.services.database.status} color={getStatusColor(health.services.database.status)} size="small" />
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {getStatusIcon(health.services.binance.status)}
                  <Typography variant="body2">
                    Binance: <Chip label={health.services.binance.status} color={getStatusColor(health.services.binance.status)} size="small" />
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="body2">
                  Memory: {health.memory.heapUsed}
                </Typography>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      {/* Debug Info */}
      <Card sx={{ mb: 3, backgroundColor: '#f5f5f5' }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Debug Info
          </Typography>
          <Typography variant="body2">
            Stats loaded: {stats ? 'Yes' : 'No'} | 
            Health loaded: {health ? 'Yes' : 'No'} | 
            Signals loaded: {signals.length} signals | 
            Loading: {loading ? 'Yes' : 'No'}
          </Typography>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      {stats && (
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SignalCellularAlt color="primary" />
                  <Typography variant="h6">Total Signals</Typography>
                </Box>
                <Typography variant="h4" color="primary">
                  {stats.total_signals}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Last 24 hours
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingUp color="success" />
                  <Typography variant="h6">Active Signals</Typography>
                </Box>
                <Typography variant="h4" color="success.main">
                  {stats.active_signals}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Currently active
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Analytics color="info" />
                  <Typography variant="h6">Avg Confluence</Typography>
                </Box>
                <Typography variant="h4" color="info.main">
                  {parseFloat(stats.avg_confluence || '0').toFixed(2)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Signal quality
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Warning color="warning" />
                  <Typography variant="h6">Risk/Reward</Typography>
                </Box>
                <Typography variant="h4" color="warning.main">
                  {parseFloat(stats.avg_risk_reward || '0').toFixed(2)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Average ratio
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          {/* BUY/SELL Signals */}
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingUp color="success" />
                  <Typography variant="h6">BUY Signals</Typography>
                </Box>
                <Typography variant="h4" color="success.main">
                  {stats.buy_signals}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Buy opportunities
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingUp color="error" sx={{ transform: 'rotate(180deg)' }} />
                  <Typography variant="h6">SELL Signals</Typography>
                </Box>
                <Typography variant="h4" color="error.main">
                  {stats.sell_signals}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Sell opportunities
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SignalCellularAlt color="primary" />
                  <Typography variant="h6">Strong Signals</Typography>
                </Box>
                <Typography variant="h4" color="primary">
                  {stats.strong_signals}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  High confidence
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Analytics color="info" />
                  <Typography variant="h6">Medium Signals</Typography>
                </Box>
                <Typography variant="h4" color="info.main">
                  {stats.medium_signals}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Medium confidence
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Charts */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Signal Trend (24h)
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={signalTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="time" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="signals" stroke="#00d4aa" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Confluence Distribution
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={confluenceData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="level" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="#ff6b6b" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Recent Signals */}
      {signals.length > 0 && (
        <Card sx={{ mt: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Recent Signals
            </Typography>
            <Grid container spacing={2}>
              {signals.slice(0, 6).map((signal) => (
                <Grid item xs={12} sm={6} md={4} key={signal.id}>
                  <Card variant="outlined">
                    <CardContent>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Typography variant="h6" component="div">
                          {signal.symbol}
                        </Typography>
                        <Chip
                          label={signal.signalType}
                          color={signal.signalType === 'BUY' ? 'success' : 'error'}
                          size="small"
                        />
                      </Box>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        {signal.timeframe} • {signal.signalStrength}
                      </Typography>
                      <Typography variant="h6" color="primary">
                        ${signal.price.toFixed(4)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Fibonacci: {signal.fibonacciRatio} (${signal.fibonacciLevel.toFixed(4)})
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        R/R: {signal.riskRewardRatio.toFixed(1)} • Confluence: {(signal.confluenceScore * 100).toFixed(0)}%
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                        {signal.smartMoneyConfirmation && (
                          <Chip label="Smart Money" color="info" size="small" />
                        )}
                        {signal.volumeConfirmation && (
                          <Chip label="Volume" color="warning" size="small" />
                        )}
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default Dashboard;
