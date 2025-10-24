import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Alert,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
  Badge,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  AccountBalance,
  Refresh,
  SignalCellularAlt,
  Visibility,
  PlayArrow,
  Pause
} from '@mui/icons-material';
import { apiService } from '../services/apiService';
import SignalDetailModal from '../components/SignalDetailModal';

interface FuturesSignal {
  id: number;
  symbol: string;
  timeframe: string;
  signal_type: string;
  signal_strength: string;
  price: number;
  stop_loss: number;
  take_profit: number;
  confluence_score: number;
  risk_reward_ratio: number;
  timestamp: string;
  is_active: boolean;
  
  // Enhanced fields
  forecast?: {
    direction: 'LONG' | 'SHORT';
    confidence: number;
    reasoning: string;
    target_price: number;
    stop_price: number;
    timeframe_horizon: string;
    risk_level: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
  };
  signal_quality?: {
    score: number;
    factors: string[];
    grade: 'EXCELLENT' | 'VERY_GOOD' | 'GOOD' | 'FAIR' | 'POOR';
  };
  technical_indicators?: {
    rsi: number;
    macd: number;
    bollinger_position: string;
    stochastic: number;
  };
  market_structure?: {
    phase: string;
    trend_structure: string;
    key_levels: Array<{type: string; price: number; strength: number}>;
  };
  sentiment?: {
    score: number;
    label: string;
    trend_strength: number;
  };
  risk_metrics?: {
    volatility: number;
    atr: number;
    volume_ratio: number;
  };
}

interface FuturesSignalsStats {
  overview: {
    total_signals: string;
    active_signals: string;
    buy_signals: string;
    sell_signals: string;
    strong_signals: string;
    medium_signals: string;
    weak_signals: string;
    avg_confluence: string;
    avg_risk_reward: string;
    last_signal: string | null;
  };
}

const Futures: React.FC = () => {
  const [signals, setSignals] = useState<FuturesSignal[]>([]);
  const [signalsStats, setSignalsStats] = useState<FuturesSignalsStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [generatingSignals, setGeneratingSignals] = useState(false);
  const [filterSymbol, setFilterSymbol] = useState('');
  const [filterTimeframe, setFilterTimeframe] = useState('');
  const [filterType, setFilterType] = useState('');
  const [selectedSignal, setSelectedSignal] = useState<FuturesSignal | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  // Debug logging
  console.log('Component state:', {
    signals: signals.length,
    signalsStats: signalsStats ? 'has data' : 'null',
    loading,
    error
  });

  useEffect(() => {
    console.log('useEffect triggered, loading data...');
    loadFuturesData();
  }, [filterSymbol, filterTimeframe, filterType]);

  const loadFuturesData = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('Loading futures data...');

      const [signalsData, statsData] = await Promise.all([
        apiService.getFuturesSignals({ 
          active: 'true', 
          limit: 100,
          symbol: filterSymbol || undefined,
          timeframe: filterTimeframe || undefined,
          signalType: filterType || undefined
        }),
        apiService.getFuturesSignalsStats('24h')
      ]);

      console.log('Signals data:', signalsData);
      console.log('Stats data:', statsData);
      console.log('Signals data.data:', signalsData.data);
      console.log('Stats data.data:', statsData.data);
      console.log('Stats data.data.overview:', statsData.data?.overview);
      
      // Fix data structure - API returns { success: true, data: [...] }
      const signalsArray = Array.isArray(signalsData.data?.data) ? signalsData.data.data : [];
      const statsObject = statsData.data?.data?.overview ? statsData.data : null;
      
      console.log('Setting signals:', signalsArray);
      console.log('Setting stats:', statsObject);
      
      setSignals(signalsArray);
      setSignalsStats(statsObject);
      
      console.log('Data loaded successfully');

    } catch (err: any) {
      console.error('Futures signals error:', err);
      setError(err.message || 'Failed to load futures signals');
      // Set default values on error
      setSignals([]);
      setSignalsStats(null);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateSignals = async () => {
    try {
      setGeneratingSignals(true);
      const symbols = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'ADAUSDT', 'SOLUSDT', 'XRPUSDT', 'DOTUSDT', 'DOGEUSDT', 'AVAXUSDT', 'MATICUSDT'];
      const timeframes = ['1h', '4h', '1d'];
      
      await apiService.generateFuturesSignals({ symbols, timeframes });
      await loadFuturesData();
    } catch (err: any) {
      setError(err.message || 'Failed to generate signals');
    } finally {
      setGeneratingSignals(false);
    }
  };

  const handleFilterChange = () => {
    loadFuturesData();
  };

  const handleViewSignal = (signal: FuturesSignal) => {
    if (signal) {
      setSelectedSignal(signal);
      setDetailModalOpen(true);
    }
  };

  const handleCloseDetailModal = () => {
    setDetailModalOpen(false);
    setSelectedSignal(null);
  };

  const handleActivateSignal = async (signalId: number) => {
    try {
      await apiService.activateFuturesSignals([signalId]);
      await loadFuturesData();
      console.log(`Signal ${signalId} activated`);
    } catch (err: any) {
      console.error('Failed to activate signal:', err);
      setError('Ошибка активации сигнала: ' + err.message);
    }
  };

  const handleDeactivateSignal = async (signalId: number) => {
    try {
      await apiService.deactivateFuturesSignals([signalId]);
      await loadFuturesData();
      console.log(`Signal ${signalId} deactivated`);
    } catch (err: any) {
      console.error('Failed to deactivate signal:', err);
      setError('Ошибка деактивации сигнала: ' + err.message);
    }
  };

  const handleTradeSignal = (signal: FuturesSignal) => {
    // Здесь можно добавить логику для открытия торгового интерфейса
    console.log('Trading signal:', signal);
    alert(`Открытие торговли по сигналу ${signal.symbol} ${signal.signal_type}`);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 8
    }).format(price);
  };

  const formatPercent = (percent: number) => {
    return `${percent >= 0 ? '+' : ''}${percent.toFixed(2)}%`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'OPEN': return 'primary';
      case 'CLOSED': return 'success';
      case 'CANCELLED': return 'error';
      default: return 'default';
    }
  };

  const getSideIcon = (side: string) => {
    return side === 'BUY' ? <TrendingUp color="success" /> : <TrendingDown color="error" />;
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Фьючерсные Сигналы
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Statistics Cards */}
      {(signalsStats && signalsStats.overview) ? (
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SignalCellularAlt color="primary" />
                  <Typography variant="h6">Всего Сигналов</Typography>
                </Box>
                <Typography variant="h4" color="primary.main">
                  {signalsStats.overview.total_signals || '0'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  За все время
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingUp color="success" />
                  <Typography variant="h6">Сигналы на Покупку</Typography>
                </Box>
                <Typography variant="h4" color="success.main">
                  {signalsStats.overview.buy_signals || '0'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Лонг позиции
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingDown color="error" />
                  <Typography variant="h6">Сигналы на Продажу</Typography>
                </Box>
                <Typography variant="h4" color="error.main">
                  {signalsStats.overview.sell_signals || '0'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Шорт позиции
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AccountBalance color="info" />
                  <Typography variant="h6">Средний Confluence</Typography>
                </Box>
                <Typography variant="h4" color="info.main">
                  {signalsStats.overview.avg_confluence ? 
                    (parseFloat(signalsStats.overview.avg_confluence) * 100).toFixed(1) + '%' : 
                    '0.0%'
                  }
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Качество сигналов
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      ) : (
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SignalCellularAlt color="primary" />
                  <Typography variant="h6">Total Signals</Typography>
                </Box>
                <Typography variant="h4" color="primary.main">
                  -
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Loading...
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingUp color="success" />
                  <Typography variant="h6">Buy Signals</Typography>
                </Box>
                <Typography variant="h4" color="success.main">
                  -
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Loading...
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingDown color="error" />
                  <Typography variant="h6">Sell Signals</Typography>
                </Box>
                <Typography variant="h4" color="error.main">
                  -
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Loading...
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AccountBalance color="info" />
                  <Typography variant="h6">Avg Confluence</Typography>
                </Box>
                <Typography variant="h4" color="info.main">
                  -
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Loading...
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Control Buttons */}
      <Box sx={{ mb: 3, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button
          variant="contained"
          startIcon={<SignalCellularAlt />}
          onClick={handleGenerateSignals}
          disabled={generatingSignals}
        >
          {generatingSignals ? 'Генерация...' : 'Генерировать Сигналы'}
        </Button>
        
        <Button
          variant="outlined"
          startIcon={<Refresh />}
          onClick={loadFuturesData}
        >
          Обновить
        </Button>

        <Button
          variant="outlined"
          onClick={() => {
            console.log('Manual test - checking API...');
            fetch('/api/futures-signals?limit=5')
              .then(res => res.json())
              .then(data => {
                console.log('Manual API test result:', data);
                setSignals(data.data || []);
              })
              .catch(err => {
                console.error('Manual API test error:', err);
                setError('Ошибка подключения к API: ' + err.message);
              });
          }}
        >
          Тест API
        </Button>

        {/* Filters */}
        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Символ</InputLabel>
          <Select
            value={filterSymbol}
            label="Символ"
            onChange={(e) => {
              setFilterSymbol(e.target.value);
              setTimeout(handleFilterChange, 100);
            }}
          >
            <MenuItem value="">Все</MenuItem>
            <MenuItem value="BTCUSDT">BTCUSDT</MenuItem>
            <MenuItem value="ETHUSDT">ETHUSDT</MenuItem>
            <MenuItem value="BNBUSDT">BNBUSDT</MenuItem>
            <MenuItem value="ADAUSDT">ADAUSDT</MenuItem>
            <MenuItem value="SOLUSDT">SOLUSDT</MenuItem>
            <MenuItem value="XRPUSDT">XRPUSDT</MenuItem>
            <MenuItem value="DOTUSDT">DOTUSDT</MenuItem>
            <MenuItem value="DOGEUSDT">DOGEUSDT</MenuItem>
            <MenuItem value="AVAXUSDT">AVAXUSDT</MenuItem>
            <MenuItem value="MATICUSDT">MATICUSDT</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>Таймфрейм</InputLabel>
          <Select
            value={filterTimeframe}
            label="Таймфрейм"
            onChange={(e) => {
              setFilterTimeframe(e.target.value);
              setTimeout(handleFilterChange, 100);
            }}
          >
            <MenuItem value="">Все</MenuItem>
            <MenuItem value="1h">1ч</MenuItem>
            <MenuItem value="4h">4ч</MenuItem>
            <MenuItem value="1d">1д</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>Тип</InputLabel>
          <Select
            value={filterType}
            label="Тип"
            onChange={(e) => {
              setFilterType(e.target.value);
              setTimeout(handleFilterChange, 100);
            }}
          >
            <MenuItem value="">Все</MenuItem>
            <MenuItem value="BUY">ПОКУПКА</MenuItem>
            <MenuItem value="SELL">ПРОДАЖА</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* Signals Table */}
      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
            <Typography variant="h6">
              Активные Сигналы ({signals.length})
            </Typography>
            <Badge badgeContent={signals.length} color="primary">
              <SignalCellularAlt />
            </Badge>
          </Box>

          {signals.length === 0 ? (
            <Typography color="text.secondary">
              Активные сигналы не найдены. Нажмите "Генерировать Сигналы" для создания новых.
            </Typography>
          ) : (
            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Символ</TableCell>
                    <TableCell>Прогноз</TableCell>
                    <TableCell>Качество</TableCell>
                    <TableCell>Технические</TableCell>
                    <TableCell>Цена</TableCell>
                    <TableCell>Стоп-Лосс</TableCell>
                    <TableCell>Тейк-Профит</TableCell>
                    <TableCell>Confluence</TableCell>
                    <TableCell>R/R Соотношение</TableCell>
                    <TableCell>Создан</TableCell>
                    <TableCell>Действия</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {signals.map((signal) => (
                    <TableRow key={signal.id}>
                      <TableCell>
                        <Box>
                          <Typography variant="subtitle2" fontWeight="bold">
                            {signal.symbol}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {signal.timeframe}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        {signal.forecast ? (
                          <Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                              {getSideIcon(signal.signal_type)}
                              <Typography variant="body2" fontWeight="bold">
                                {signal.forecast.direction}
                              </Typography>
                              <Chip 
                                label={`${signal.forecast.confidence}%`} 
                                size="small" 
                                color={signal.forecast.confidence >= 80 ? 'success' : signal.forecast.confidence >= 60 ? 'warning' : 'default'}
                              />
                            </Box>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                              {signal.forecast.reasoning}
                            </Typography>
                            <Typography variant="caption" display="block" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                              Цель: {formatPrice(signal.forecast.target_price)}
                            </Typography>
                          </Box>
                        ) : (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            {getSideIcon(signal.signal_type)}
                            {signal.signal_type}
                          </Box>
                        )}
                      </TableCell>
                      <TableCell>
                        {signal.signal_quality ? (
                          <Box>
                            <Chip
                              label={signal.signal_quality.grade}
                              size="small"
                              color={
                                signal.signal_quality.grade === 'EXCELLENT' ? 'success' :
                                signal.signal_quality.grade === 'VERY_GOOD' ? 'success' :
                                signal.signal_quality.grade === 'GOOD' ? 'warning' :
                                signal.signal_quality.grade === 'FAIR' ? 'default' : 'error'
                              }
                            />
                            <Typography variant="caption" display="block" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                              {(signal.signal_quality.score * 100).toFixed(0)}%
                            </Typography>
                          </Box>
                        ) : (
                          <Chip
                            label={signal.signal_strength}
                            color={
                              signal.signal_strength === 'STRONG' ? 'success' :
                              signal.signal_strength === 'MEDIUM' ? 'warning' : 'default'
                            }
                            size="small"
                          />
                        )}
                      </TableCell>
                      <TableCell>
                        {signal.technical_indicators ? (
                          <Box sx={{ fontSize: '0.75rem' }}>
                            <Typography variant="caption" display="block">
                              RSI: {signal.technical_indicators.rsi?.toFixed(1) || 'N/A'}
                            </Typography>
                            <Typography variant="caption" display="block">
                              MACD: {signal.technical_indicators.macd?.toFixed(4) || 'N/A'}
                            </Typography>
                            <Typography variant="caption" display="block">
                              BB: {signal.technical_indicators.bollinger_position || 'N/A'}
                            </Typography>
                            <Typography variant="caption" display="block">
                              Stoch: {signal.technical_indicators.stochastic?.toFixed(1) || 'N/A'}
                            </Typography>
                          </Box>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            N/A
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Box>
                          <Typography variant="body2" fontWeight="bold">
                            {formatPrice(signal.price)}
                          </Typography>
                          {signal.forecast && (
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                              Риск: {signal.forecast.risk_level}
                            </Typography>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>{formatPrice(signal.stop_loss)}</TableCell>
                      <TableCell>{formatPrice(signal.take_profit)}</TableCell>
                      <TableCell>
                        <Typography variant="body2" color="primary">
                          {signal.confluence_score ? (Number(signal.confluence_score) * 100).toFixed(1) : 'N/A'}%
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          1:{signal.risk_reward_ratio ? Number(signal.risk_reward_ratio).toFixed(1) : 'N/A'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" display="block">
                          {new Date(signal.timestamp).toLocaleString()}
                        </Typography>
                        {signal.forecast && (
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                            {signal.forecast.timeframe_horizon}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Tooltip title="Детальный просмотр">
                            <IconButton
                              size="small"
                              onClick={() => handleViewSignal(signal)}
                              color="primary"
                            >
                              <Visibility />
                            </IconButton>
                          </Tooltip>
                          {signal.is_active ? (
                            <Tooltip title="Деактивировать">
                              <IconButton
                                size="small"
                                onClick={() => handleDeactivateSignal(signal.id)}
                                color="warning"
                              >
                                <Pause />
                              </IconButton>
                            </Tooltip>
                          ) : (
                            <Tooltip title="Активировать">
                              <IconButton
                                size="small"
                                onClick={() => handleActivateSignal(signal.id)}
                                color="success"
                              >
                                <PlayArrow />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      {/* Signal Detail Modal */}
      <SignalDetailModal
        open={detailModalOpen}
        onClose={handleCloseDetailModal}
        signal={selectedSignal}
        onActivate={handleActivateSignal}
        onDeactivate={handleDeactivateSignal}
        onTrade={handleTradeSignal}
      />

    </Box>
  );
};

export default Futures;
  