import React, { useState, useEffect } from 'react';
import BacktestTradingView from './BacktestTradingView';
import {
  Tabs,
  Tab,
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
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  LinearProgress,
  IconButton,
  Tooltip,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
} from '@mui/material';
import {
  PlayArrow,
  Refresh,
  Analytics,
  TrendingUp,
  TrendingDown,
  Delete,
  Visibility,
  Assessment,
  Timeline,
  BarChart,
  Psychology,
  Security,
} from '@mui/icons-material';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart as RechartsBarChart, Bar } from 'recharts';
import { apiService } from '../services/apiService';

interface BacktestResult {
  id: number;
  symbol: string;
  timeframe: string;
  start_date: string;
  end_date: string;
  initial_capital: number;
  final_capital: number;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  total_profit: number;
  max_drawdown: number;
  win_rate: number;
  profit_factor: number;
  sharpe_ratio: number;
  trades_data: any[];
  equity_curve: any[];
  created_at: string;
}

interface BacktestStats {
  totalBacktests: number;
  avgWinRate: number;
  avgProfitFactor: number;
  avgSharpeRatio: number;
  avgTotalProfit: number;
  avgMaxDrawdown: number;
  profitableBacktests: number;
  profitabilityRate: number;
}

const Backtest: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [backtestResults, setBacktestResults] = useState<BacktestResult[]>([]);
  const [backtestStats, setBacktestStats] = useState<BacktestStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runningBacktest, setRunningBacktest] = useState(false);
  const [selectedResult, setSelectedResult] = useState<BacktestResult | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  // Backtest parameters
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [timeframe, setTimeframe] = useState('1h');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [initialCapital, setInitialCapital] = useState(10000);

  // Available symbols and timeframes
  const symbols = ['BTCUSDT', 'ETHUSDT', 'ADAUSDT', 'SOLUSDT', 'DOTUSDT', 'LINKUSDT', 'UNIUSDT', 'LTCUSDT'];
  const timeframes = ['1m', '5m', '15m', '1h', '4h', '1d'];

  useEffect(() => {
    loadBacktestData();
    setDefaultDates();
  }, []);

  const setDefaultDates = () => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 30); // 30 дней назад

    setEndDate(end.toISOString().split('T')[0]);
    setStartDate(start.toISOString().split('T')[0]);
  };

  const loadBacktestData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [resultsResponse, statsResponse] = await Promise.all([
        apiService.getBacktestResults(50),
        apiService.getBacktestStats()
      ]);

      setBacktestResults(resultsResponse.data.data || []);
      setBacktestStats(statsResponse.data.data || null);
    } catch (err: any) {
      console.error('Failed to load backtest data:', err);
      setError('Ошибка загрузки данных бэктестинга: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  const runBacktest = async () => {
    if (!symbol || !timeframe || !startDate || !endDate) {
      setError('Пожалуйста, заполните все поля');
      return;
    }

    try {
      setRunningBacktest(true);
      setError(null);

      const result = await apiService.runBacktest({
        symbol,
        timeframe,
        startDate,
        endDate,
        initialCapital
      });

      console.log('Backtest completed:', result.data);
      
      // Обновляем список результатов
      await loadBacktestData();
      
      // Показываем результат
      setSelectedResult(result.data.data);
      setDetailModalOpen(true);

    } catch (err: any) {
      console.error('Backtest failed:', err);
      setError('Ошибка бэктестинга: ' + (err.response?.data?.error || err.message));
    } finally {
      setRunningBacktest(false);
    }
  };

  const handleViewResult = (result: BacktestResult) => {
    setSelectedResult(result);
    setDetailModalOpen(true);
  };

  const handleDeleteResult = async (id: number) => {
    if (!window.confirm('Вы уверены, что хотите удалить этот результат бэктестинга?')) {
      return;
    }

    try {
      await apiService.deleteBacktestResult(id);
      await loadBacktestData();
    } catch (err: any) {
      console.error('Failed to delete backtest result:', err);
      setError('Ошибка удаления: ' + (err.response?.data?.error || err.message));
    }
  };

  const formatCurrency = (value: any) => {
    const numValue = typeof value === 'number' ? value : parseFloat(value) || 0;
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(numValue);
  };

  const formatPercent = (value: any) => {
    const numValue = typeof value === 'number' ? value : parseFloat(value) || 0;
    return `${numValue.toFixed(2)}%`;
  };

  const getProfitColor = (profit: any) => {
    const numProfit = typeof profit === 'number' ? profit : parseFloat(profit) || 0;
    return numProfit >= 0 ? 'success' : 'error';
  };

  const getWinRateColor = (winRate: any) => {
    const numWinRate = typeof winRate === 'number' ? winRate : parseFloat(winRate) || 0;
    if (numWinRate >= 70) return 'success';
    if (numWinRate >= 50) return 'warning';
    return 'error';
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
        Бэктестинг Алгоритмов
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Проверьте эффективность ваших торговых алгоритмов на исторических данных
      </Typography>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={activeTab} onChange={(e, newValue) => setActiveTab(newValue)}>
          <Tab label="Наш бэктестинг" icon={<Analytics />} />
          <Tab label="TradingView" icon={<BarChart />} />
        </Tabs>
      </Box>

      {activeTab === 0 && (
        <>
          {error && (
            <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

      {/* Статистика */}
      {backtestStats && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Общая Статистика
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6} md={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="primary">
                    {backtestStats.totalBacktests}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Всего бэктестов
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="success.main">
                    {formatPercent(backtestStats.avgWinRate)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Средний Win Rate
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="info.main">
                    {typeof backtestStats.avgProfitFactor === 'number' ? backtestStats.avgProfitFactor.toFixed(2) : '0.00'}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Средний Profit Factor
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="warning.main">
                    {formatPercent(backtestStats.profitabilityRate)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Прибыльных бэктестов
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      {/* Параметры бэктестинга */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Параметры Бэктестинга
          </Typography>
          <Grid container spacing={3}>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth>
                <InputLabel>Символ</InputLabel>
                <Select
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  label="Символ"
                >
                  {symbols.map((sym) => (
                    <MenuItem key={sym} value={sym}>
                      {sym}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth>
                <InputLabel>Таймфрейм</InputLabel>
                <Select
                  value={timeframe}
                  onChange={(e) => setTimeframe(e.target.value)}
                  label="Таймфрейм"
                >
                  {timeframes.map((tf) => (
                    <MenuItem key={tf} value={tf}>
                      {tf}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                label="Начальная дата"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                label="Конечная дата"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                label="Начальный капитал"
                type="number"
                value={initialCapital}
                onChange={(e) => setInitialCapital(Number(e.target.value))}
                inputProps={{ min: 1000, max: 1000000 }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Button
                variant="contained"
                startIcon={runningBacktest ? <CircularProgress size={20} /> : <PlayArrow />}
                onClick={runBacktest}
                disabled={runningBacktest}
                fullWidth
                sx={{ height: '56px' }}
              >
                {runningBacktest ? 'Запуск...' : 'Запустить Бэктест'}
              </Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Результаты бэктестинга */}
      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6">
              Результаты Бэктестинга
            </Typography>
            <Button
              startIcon={<Refresh />}
              onClick={loadBacktestData}
              disabled={loading}
            >
              Обновить
            </Button>
          </Box>

          {backtestResults.length === 0 ? (
            <Alert severity="info">
              Нет результатов бэктестинга. Запустите первый бэктест!
            </Alert>
          ) : (
            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Символ</TableCell>
                    <TableCell>Период</TableCell>
                    <TableCell>Прибыль</TableCell>
                    <TableCell>Win Rate</TableCell>
                    <TableCell>Сделки</TableCell>
                    <TableCell>Profit Factor</TableCell>
                    <TableCell>Max Drawdown</TableCell>
                    <TableCell>Создан</TableCell>
                    <TableCell>Действия</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {backtestResults.map((result) => (
                    <TableRow key={result.id}>
                      <TableCell>
                        <Chip label={result.symbol} color="primary" size="small" />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {result.timeframe}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {new Date(result.start_date).toLocaleDateString()} - {new Date(result.end_date).toLocaleDateString()}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography 
                          variant="body2" 
                          color={getProfitColor(result.total_profit)}
                          fontWeight="bold"
                        >
                          {formatCurrency(result.total_profit)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {(() => {
                            const finalCapital = parseFloat(String(result.final_capital)) || 0;
                            const initialCapital = parseFloat(String(result.initial_capital)) || 1;
                            const profitPercent = ((finalCapital - initialCapital) / initialCapital) * 100;
                            return formatPercent(profitPercent);
                          })()}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip 
                          label={formatPercent(result.win_rate)} 
                          color={getWinRateColor(result.win_rate)}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {result.total_trades || 0}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {result.winning_trades || 0}W / {result.losing_trades || 0}L
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {typeof result.profit_factor === 'number' ? result.profit_factor.toFixed(2) : '0.00'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="error">
                          {formatPercent(result.max_drawdown)}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption">
                          {new Date(result.created_at).toLocaleString()}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Tooltip title="Детальный просмотр">
                            <IconButton
                              size="small"
                              onClick={() => handleViewResult(result)}
                              color="primary"
                            >
                              <Visibility />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Удалить">
                            <IconButton
                              size="small"
                              onClick={() => handleDeleteResult(result.id)}
                              color="error"
                            >
                              <Delete />
                            </IconButton>
                          </Tooltip>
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

      {/* Модальное окно детального просмотра */}
      <Dialog 
        open={detailModalOpen} 
        onClose={() => setDetailModalOpen(false)} 
        maxWidth="lg" 
        fullWidth
        PaperProps={{
          sx: { minHeight: '80vh' }
        }}
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="h6">
              Детальный Анализ Бэктеста
            </Typography>
            <IconButton onClick={() => setDetailModalOpen(false)} size="small">
              <Refresh />
            </IconButton>
          </Box>
        </DialogTitle>

        <DialogContent dividers>
          {selectedResult && (
            <Grid container spacing={3}>
              {/* Основные метрики */}
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Основные Метрики
                    </Typography>
                    <Grid container spacing={3}>
                      <Grid item xs={6} sm={3}>
                        <Box sx={{ textAlign: 'center' }}>
                          <Typography variant="h4" color="primary">
                            {formatCurrency(selectedResult.final_capital)}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Финальный капитал
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid item xs={6} sm={3}>
                        <Box sx={{ textAlign: 'center' }}>
                          <Typography variant="h4" color={getProfitColor(selectedResult.total_profit)}>
                            {formatCurrency(selectedResult.total_profit)}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Общая прибыль
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid item xs={6} sm={3}>
                        <Box sx={{ textAlign: 'center' }}>
                          <Typography variant="h4" color={getWinRateColor(selectedResult.win_rate)}>
                            {formatPercent(selectedResult.win_rate)}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Win Rate
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid item xs={6} sm={3}>
                        <Box sx={{ textAlign: 'center' }}>
                          <Typography variant="h4" color="info.main">
                            {typeof selectedResult.profit_factor === 'number' ? selectedResult.profit_factor.toFixed(2) : '0.00'}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Profit Factor
                          </Typography>
                        </Box>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>

              {/* График капитала */}
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Кривая Капитала
                    </Typography>
                    <Box sx={{ height: 400 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={selectedResult.equity_curve}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis 
                            dataKey="timestamp" 
                            tickFormatter={(value) => new Date(value).toLocaleDateString()}
                          />
                          <YAxis domain={['dataMin - 100', 'dataMax + 100']} />
                          <RechartsTooltip 
                            formatter={(value: any) => [formatCurrency(value), 'Капитал']}
                            labelFormatter={(label) => `Дата: ${new Date(label).toLocaleDateString()}`}
                          />
                          <Line 
                            type="monotone" 
                            dataKey="capital" 
                            stroke="#00d4aa" 
                            strokeWidth={2}
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>

              {/* Статистика сделок */}
              <Grid item xs={12} md={6}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Статистика Сделок
                    </Typography>
                    <List dense>
                      <ListItem>
                        <ListItemText 
                          primary="Всего сделок" 
                          secondary={selectedResult.total_trades}
                        />
                      </ListItem>
                      <ListItem>
                        <ListItemText 
                          primary="Прибыльных сделок" 
                          secondary={`${selectedResult.winning_trades || 0} (${formatPercent(((selectedResult.winning_trades || 0) / (selectedResult.total_trades || 1)) * 100)})`}
                        />
                      </ListItem>
                      <ListItem>
                        <ListItemText 
                          primary="Убыточных сделок" 
                          secondary={`${selectedResult.losing_trades || 0} (${formatPercent(((selectedResult.losing_trades || 0) / (selectedResult.total_trades || 1)) * 100)})`}
                        />
                      </ListItem>
                      <ListItem>
                        <ListItemText 
                          primary="Максимальная просадка" 
                          secondary={formatPercent(selectedResult.max_drawdown)}
                        />
                      </ListItem>
                      <ListItem>
                        <ListItemText 
                          primary="Sharpe Ratio" 
                          secondary={typeof selectedResult.sharpe_ratio === 'number' ? selectedResult.sharpe_ratio.toFixed(4) : '0.0000'}
                        />
                      </ListItem>
                    </List>
                  </CardContent>
                </Card>
              </Grid>

              {/* Последние сделки */}
              <Grid item xs={12} md={6}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Последние Сделки
                    </Typography>
                    <List dense>
                      {selectedResult.trades_data?.slice(-5).map((trade: any, index: number) => (
                        <ListItem key={index}>
                          <ListItemIcon>
                            {trade.side === 'BUY' ? 
                              <TrendingUp color="success" /> : 
                              <TrendingDown color="error" />
                            }
                          </ListItemIcon>
                          <ListItemText 
                            primary={`${trade.side} ${formatCurrency(trade.entry_price)} → ${formatCurrency(trade.exit_price)}`}
                            secondary={`${formatCurrency(trade.profit)} (${formatPercent(trade.profit_percent || 0)})`}
                            secondaryTypographyProps={{
                              color: getProfitColor(trade.profit)
                            }}
                          />
                        </ListItem>
                      ))}
                    </List>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          )}
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setDetailModalOpen(false)}>
            Закрыть
          </Button>
        </DialogActions>
      </Dialog>
        </>
      )}

      {activeTab === 1 && <BacktestTradingView />}
    </Box>
  );
};

export default Backtest;
