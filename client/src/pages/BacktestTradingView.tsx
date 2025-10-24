import React, { useState, useEffect, useRef } from 'react';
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
  Tabs,
  Tab,
  Accordion,
  AccordionSummary,
  AccordionDetails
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
  Code,
  ExpandMore,
  OpenInNew,
  Close
} from '@mui/icons-material';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart as RechartsBarChart, Bar } from 'recharts';
import { apiService } from '../services/apiService';

// Интерфейсы
interface BacktestResult {
  id: number;
  symbol: string;
  timeframe: string;
  start_date: string;
  end_date: string;
  initial_capital: number;
  final_capital: number;
  total_profit: number;
  profit_percent: number;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  win_rate: number;
  profit_factor: number;
  max_drawdown: number;
  sharpe_ratio: number;
  trades_data: any[];
  equity_curve: any[];
  created_at: string;
}

interface BacktestStats {
  totalBacktests: number;
  avgWinRate: number;
  avgProfitFactor: number;
  profitableBacktests: number;
  profitabilityRate: number;
}

interface PineScriptStrategy {
  id: string;
  name: string;
  description: string;
  code: string;
  category: string;
}

const BacktestTradingView: React.FC = () => {
  // Состояние
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [backtestResults, setBacktestResults] = useState<BacktestResult[]>([]);
  const [stats, setStats] = useState<BacktestStats | null>(null);
  const [selectedResult, setSelectedResult] = useState<BacktestResult | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [tradingViewWidget, setTradingViewWidget] = useState<any>(null);
  const [pineScripts, setPineScripts] = useState<PineScriptStrategy[]>([]);
  const [selectedStrategy, setSelectedStrategy] = useState<string>('');

  // Refs
  const tradingViewRef = useRef<HTMLDivElement>(null);

  // Форма бэктестинга
  const [formData, setFormData] = useState({
    symbol: 'BTCUSDT',
    timeframe: '1h',
    startDate: '2024-01-01',
    endDate: '2024-01-31',
    initialCapital: 10000,
    strategy: ''
  });

  // Предустановленные Pine Script стратегии
  const defaultStrategies: PineScriptStrategy[] = [
    {
      id: 'rsi_strategy',
      name: 'RSI Strategy',
      description: 'Простая стратегия на основе RSI',
      category: 'Technical',
      code: `//@version=5
strategy("RSI Strategy", overlay=true)

// Параметры
rsi_length = input.int(14, "RSI Length")
rsi_oversold = input.int(30, "RSI Oversold")
rsi_overbought = input.int(70, "RSI Overbought")

// RSI
rsi = ta.rsi(close, rsi_length)

// Условия входа
long_condition = ta.crossover(rsi, rsi_oversold)
short_condition = ta.crossunder(rsi, rsi_overbought)

// Условия выхода
long_exit = ta.crossunder(rsi, rsi_overbought)
short_exit = ta.crossover(rsi, rsi_oversold)

// Исполнение стратегии
if long_condition
    strategy.entry("Long", strategy.long)

if short_condition
    strategy.entry("Short", strategy.short)

if long_exit
    strategy.close("Long")

if short_exit
    strategy.close("Short")`
    },
    {
      id: 'macd_strategy',
      name: 'MACD Strategy',
      description: 'Стратегия на основе MACD',
      category: 'Technical',
      code: `//@version=5
strategy("MACD Strategy", overlay=true)

// Параметры
fast_length = input.int(12, "Fast Length")
slow_length = input.int(26, "Slow Length")
signal_length = input.int(9, "Signal Length")

// MACD
[macd_line, signal_line, hist] = ta.macd(close, fast_length, slow_length, signal_length)

// Условия входа
long_condition = ta.crossover(macd_line, signal_line)
short_condition = ta.crossunder(macd_line, signal_line)

// Условия выхода
long_exit = ta.crossunder(macd_line, signal_line)
short_exit = ta.crossover(macd_line, signal_line)

// Исполнение стратегии
if long_condition
    strategy.entry("Long", strategy.long)

if short_condition
    strategy.entry("Short", strategy.short)

if long_exit
    strategy.close("Long")

if short_exit
    strategy.close("Short")`
    },
    {
      id: 'bollinger_strategy',
      name: 'Bollinger Bands Strategy',
      description: 'Стратегия на основе полос Боллинджера',
      category: 'Technical',
      code: `//@version=5
strategy("Bollinger Bands Strategy", overlay=true)

// Параметры
bb_length = input.int(20, "BB Length")
bb_mult = input.float(2.0, "BB Multiplier")

// Bollinger Bands
basis = ta.sma(close, bb_length)
dev = bb_mult * ta.stdev(close, bb_length)
upper = basis + dev
lower = basis - dev

// Условия входа
long_condition = ta.crossover(close, lower)
short_condition = ta.crossunder(close, upper)

// Условия выхода
long_exit = ta.crossunder(close, basis)
short_exit = ta.crossover(close, basis)

// Исполнение стратегии
if long_condition
    strategy.entry("Long", strategy.long)

if short_condition
    strategy.entry("Short", strategy.short)

if long_exit
    strategy.close("Long")

if short_exit
    strategy.close("Short")`
    },
    {
      id: 'ema_crossover',
      name: 'EMA Crossover Strategy',
      description: 'Стратегия пересечения EMA',
      category: 'Trend',
      code: `//@version=5
strategy("EMA Crossover Strategy", overlay=true)

// Параметры
ema_fast = input.int(9, "Fast EMA")
ema_slow = input.int(21, "Slow EMA")

// EMA
fast_ema = ta.ema(close, ema_fast)
slow_ema = ta.ema(close, ema_slow)

// Условия входа
long_condition = ta.crossover(fast_ema, slow_ema)
short_condition = ta.crossunder(fast_ema, slow_ema)

// Условия выхода
long_exit = ta.crossunder(fast_ema, slow_ema)
short_exit = ta.crossover(fast_ema, slow_ema)

// Исполнение стратегии
if long_condition
    strategy.entry("Long", strategy.long)

if short_condition
    strategy.entry("Short", strategy.short)

if long_exit
    strategy.close("Long")

if short_exit
    strategy.close("Short")`
    }
  ];

  // Загрузка данных
  useEffect(() => {
    loadBacktestStats();
    loadBacktestResults();
    setPineScripts(defaultStrategies);
  }, []);

  // Инициализация TradingView виджета
  useEffect(() => {
    if (tradingViewRef.current && !tradingViewWidget) {
      initializeTradingView();
    }
  }, [tradingViewRef.current]);

  const initializeTradingView = () => {
    if (typeof window !== 'undefined' && (window as any).TradingView) {
      const widget = new (window as any).TradingView.widget({
        autosize: true,
        symbol: "BINANCE:BTCUSDT",
        interval: "60",
        timezone: "Etc/UTC",
        theme: "dark",
        style: "1",
        locale: "ru",
        toolbar_bg: "#f1f3f6",
        enable_publishing: false,
        hide_side_toolbar: false,
        allow_symbol_change: true,
        container_id: "tradingview_widget",
        studies: [
          "RSI@tv-basicstudies",
          "MACD@tv-basicstudies",
          "BB@tv-basicstudies"
        ],
        disabled_features: [
          "use_localstorage_for_settings",
          "volume_force_overlay",
          "create_volume_indicator_by_default"
        ],
        enabled_features: [
          "study_templates"
        ]
      });

      setTradingViewWidget(widget);
    } else {
      // Загружаем TradingView скрипт
      const script = document.createElement('script');
      script.src = 'https://s3.tradingview.com/tv.js';
      script.async = true;
      script.onload = () => {
        setTimeout(initializeTradingView, 1000);
      };
      document.head.appendChild(script);
    }
  };

  const loadBacktestStats = async () => {
    try {
      const response = await apiService.getBacktestStats();
      const statsData = response.data.data;
      // Убеждаемся, что все числовые поля корректны
      if (statsData) {
        setStats({
          ...statsData,
          avgWinRate: safeNumber(statsData.avgWinRate),
          avgProfitFactor: safeNumber(statsData.avgProfitFactor),
          profitabilityRate: safeNumber(statsData.profitabilityRate)
        });
      }
    } catch (error) {
      console.error('Error loading backtest stats:', error);
    }
  };

  const loadBacktestResults = async () => {
    try {
      const response = await apiService.getBacktestResults(50);
      setBacktestResults(response.data.data);
    } catch (error) {
      console.error('Error loading backtest results:', error);
    }
  };

  const runBacktest = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiService.runBacktest(formData);
      const result = response.data.data;
      
      // Обновляем список результатов
      await loadBacktestResults();
      await loadBacktestStats();
      
      // Показываем результат
      setSelectedResult(result);
      setDetailModalOpen(true);
      
    } catch (error: any) {
      setError(error.response?.data?.message || 'Ошибка при запуске бэктестинга');
    } finally {
      setLoading(false);
    }
  };

  const viewBacktestDetails = async (id: number) => {
    try {
      const response = await apiService.getBacktestResult(id);
      setSelectedResult(response.data.data);
      setDetailModalOpen(true);
    } catch (error) {
      console.error('Error loading backtest details:', error);
    }
  };

  const deleteBacktestResult = async (id: number) => {
    if (window.confirm('Вы уверены, что хотите удалить этот результат бэктестинга?')) {
      try {
        await apiService.deleteBacktestResult(id);
        await loadBacktestResults();
        await loadBacktestStats();
      } catch (error) {
        console.error('Error deleting backtest result:', error);
      }
    }
  };

  const formatCurrency = (value: any) => {
    const numValue = typeof value === 'number' ? value : parseFloat(value) || 0;
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(numValue);
  };

  const formatPercent = (value: any) => {
    const numValue = typeof value === 'number' ? value : parseFloat(String(value)) || 0;
    return `${numValue.toFixed(2)}%`;
  };

  const safeNumber = (value: any, defaultValue: number = 0): number => {
    if (typeof value === 'number' && !isNaN(value)) return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      return isNaN(parsed) ? defaultValue : parsed;
    }
    return defaultValue;
  };

  const getProfitColor = (profit: any) => {
    const numProfit = parseFloat(String(profit)) || 0;
    return numProfit >= 0 ? 'success' : 'error';
  };

  const getWinRateColor = (winRate: any) => {
    const numWinRate = parseFloat(String(winRate)) || 0;
    if (numWinRate >= 60) return 'success';
    if (numWinRate >= 40) return 'warning';
    return 'error';
  };

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const openTradingViewEditor = () => {
    const selectedStrategyData = pineScripts.find(s => s.id === selectedStrategy);
    if (selectedStrategyData) {
      const url = `https://www.tradingview.com/chart/?symbol=BINANCE:${formData.symbol}&interval=${formData.timeframe}&studies=${selectedStrategyData.code}`;
      window.open(url, '_blank');
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Бэктестинг с TradingView
      </Typography>
      
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Используйте TradingView для профессионального бэктестинга ваших торговых стратегий
      </Typography>

      <Grid container spacing={3}>
        {/* Форма бэктестинга */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Настройки бэктестинга
              </Typography>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <FormControl fullWidth>
                  <InputLabel>Символ</InputLabel>
                  <Select
                    value={formData.symbol}
                    onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                  >
                    <MenuItem value="BTCUSDT">BTCUSDT</MenuItem>
                    <MenuItem value="ETHUSDT">ETHUSDT</MenuItem>
                    <MenuItem value="ADAUSDT">ADAUSDT</MenuItem>
                    <MenuItem value="SOLUSDT">SOLUSDT</MenuItem>
                    <MenuItem value="DOTUSDT">DOTUSDT</MenuItem>
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <InputLabel>Таймфрейм</InputLabel>
                  <Select
                    value={formData.timeframe}
                    onChange={(e) => setFormData({ ...formData, timeframe: e.target.value })}
                  >
                    <MenuItem value="1m">1 минута</MenuItem>
                    <MenuItem value="5m">5 минут</MenuItem>
                    <MenuItem value="15m">15 минут</MenuItem>
                    <MenuItem value="1h">1 час</MenuItem>
                    <MenuItem value="4h">4 часа</MenuItem>
                    <MenuItem value="1d">1 день</MenuItem>
                  </Select>
                </FormControl>

                <TextField
                  label="Начальная дата"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                />

                <TextField
                  label="Конечная дата"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                />

                <TextField
                  label="Начальный капитал ($)"
                  type="number"
                  value={formData.initialCapital}
                  onChange={(e) => setFormData({ ...formData, initialCapital: Number(e.target.value) })}
                />

                <FormControl fullWidth>
                  <InputLabel>Стратегия</InputLabel>
                  <Select
                    value={selectedStrategy}
                    onChange={(e) => setSelectedStrategy(e.target.value)}
                  >
                    {pineScripts.map((strategy) => (
                      <MenuItem key={strategy.id} value={strategy.id}>
                        {strategy.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <Button
                  variant="contained"
                  onClick={runBacktest}
                  disabled={loading}
                  startIcon={loading ? <CircularProgress size={20} /> : <PlayArrow />}
                  fullWidth
                >
                  {loading ? 'Запуск...' : 'Запустить бэктестинг'}
                </Button>

                {selectedStrategy && (
                  <Button
                    variant="outlined"
                    onClick={openTradingViewEditor}
                    startIcon={<OpenInNew />}
                    fullWidth
                  >
                    Открыть в TradingView
                  </Button>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* TradingView виджет */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                График TradingView
              </Typography>
              <Box
                ref={tradingViewRef}
                id="tradingview_widget"
                sx={{ height: 500, width: '100%' }}
              />
            </CardContent>
          </Card>
        </Grid>

        {/* Статистика */}
        {stats && stats.avgProfitFactor !== undefined && (
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Общая статистика
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={6} sm={3}>
                    <Box textAlign="center">
                      <Typography variant="h4" color="primary">
                        {stats.totalBacktests}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Всего бэктестов
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Box textAlign="center">
                      <Typography variant="h4" color="success.main">
                        {formatPercent(safeNumber(stats.avgWinRate))}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Средний Win Rate
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Box textAlign="center">
                      <Typography variant="h4" color="info.main">
                        {safeNumber(stats.avgProfitFactor).toFixed(2)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Средний Profit Factor
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Box textAlign="center">
                      <Typography variant="h4" color="warning.main">
                        {formatPercent(safeNumber(stats.profitabilityRate))}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Прибыльных бэктестов
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Список результатов */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">
                  Результаты бэктестинга
                </Typography>
                <Button
                  variant="outlined"
                  startIcon={<Refresh />}
                  onClick={loadBacktestResults}
                >
                  Обновить
                </Button>
              </Box>

              <TableContainer component={Paper}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Символ</TableCell>
                      <TableCell>Период</TableCell>
                      <TableCell>Прибыль</TableCell>
                      <TableCell>Сделки</TableCell>
                      <TableCell>Win Rate</TableCell>
                      <TableCell>Profit Factor</TableCell>
                      <TableCell>Создан</TableCell>
                      <TableCell>Действия</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {backtestResults.map((result) => (
                      <TableRow key={result.id}>
                        <TableCell>{result.symbol}</TableCell>
                        <TableCell>
                          {result.timeframe} ({result.start_date} - {result.end_date})
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={formatCurrency(result.total_profit)}
                            color={getProfitColor(result.total_profit)}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>{result.total_trades}</TableCell>
                        <TableCell>
                          <Chip
                            label={formatPercent(result.win_rate)}
                            color={getWinRateColor(result.win_rate)}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>{safeNumber(result.profit_factor).toFixed(2)}</TableCell>
                        <TableCell>
                          {new Date(result.created_at).toLocaleDateString('ru-RU')}
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', gap: 1 }}>
                            <Tooltip title="Просмотр деталей">
                              <IconButton
                                size="small"
                                onClick={() => viewBacktestDetails(result.id)}
                                color="primary"
                              >
                                <Visibility />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Удалить">
                              <IconButton
                                size="small"
                                onClick={() => deleteBacktestResult(result.id)}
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
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Модальное окно с деталями */}
      <Dialog
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>
          Детали бэктестинга
          <IconButton
            onClick={() => setDetailModalOpen(false)}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {selectedResult && selectedResult.profit_factor !== undefined && (
            <Box>
              <Tabs value={activeTab} onChange={handleTabChange} sx={{ mb: 2 }}>
                <Tab label="Обзор" icon={<Assessment />} />
                <Tab label="График капитала" icon={<Timeline />} />
                <Tab label="Сделки" icon={<BarChart />} />
                <Tab label="Pine Script" icon={<Code />} />
              </Tabs>

              {activeTab === 0 && (
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <Card>
                      <CardContent>
                        <Typography variant="h6" gutterBottom>
                          Основные метрики
                        </Typography>
                        <List>
                          <ListItem>
                            <ListItemText
                              primary="Начальный капитал"
                              secondary={formatCurrency(selectedResult.initial_capital)}
                            />
                          </ListItem>
                          <ListItem>
                            <ListItemText
                              primary="Финальный капитал"
                              secondary={formatCurrency(selectedResult.final_capital)}
                            />
                          </ListItem>
                          <ListItem>
                            <ListItemText
                              primary="Общая прибыль"
                              secondary={
                                <Chip
                                  label={formatCurrency(selectedResult.total_profit)}
                                  color={getProfitColor(selectedResult.total_profit)}
                                  size="small"
                                />
                              }
                            />
                          </ListItem>
                          <ListItem>
                            <ListItemText
                              primary="Процент прибыли"
                              secondary={formatPercent(selectedResult.profit_percent)}
                            />
                          </ListItem>
                        </List>
                      </CardContent>
                    </Card>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Card>
                      <CardContent>
                        <Typography variant="h6" gutterBottom>
                          Торговые метрики
                        </Typography>
                        <List>
                          <ListItem>
                            <ListItemText
                              primary="Всего сделок"
                              secondary={selectedResult.total_trades}
                            />
                          </ListItem>
                          <ListItem>
                            <ListItemText
                              primary="Прибыльных сделок"
                              secondary={selectedResult.winning_trades}
                            />
                          </ListItem>
                          <ListItem>
                            <ListItemText
                              primary="Убыточных сделок"
                              secondary={selectedResult.losing_trades}
                            />
                          </ListItem>
                          <ListItem>
                            <ListItemText
                              primary="Win Rate"
                              secondary={
                                <Chip
                                  label={formatPercent(selectedResult.win_rate)}
                                  color={getWinRateColor(selectedResult.win_rate)}
                                  size="small"
                                />
                              }
                            />
                          </ListItem>
                          <ListItem>
                            <ListItemText
                              primary="Profit Factor"
                              secondary={safeNumber(selectedResult.profit_factor).toFixed(2)}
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
                              secondary={safeNumber(selectedResult.sharpe_ratio).toFixed(4)}
                            />
                          </ListItem>
                        </List>
                      </CardContent>
                    </Card>
                  </Grid>
                </Grid>
              )}

              {activeTab === 1 && selectedResult.equity_curve && (
                <Box sx={{ height: 400 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={selectedResult.equity_curve}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis 
                        dataKey="timestamp" 
                        tickFormatter={(value) => new Date(value).toLocaleDateString('ru-RU')}
                      />
                      <YAxis tickFormatter={(value) => formatCurrency(value)} />
                      <RechartsTooltip 
                        formatter={(value: any) => [formatCurrency(value), 'Капитал']}
                        labelFormatter={(value) => new Date(value).toLocaleString('ru-RU')}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="capital" 
                        stroke="#8884d8" 
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              )}

              {activeTab === 2 && selectedResult.trades_data && (
                <TableContainer component={Paper}>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Время входа</TableCell>
                        <TableCell>Тип</TableCell>
                        <TableCell>Цена входа</TableCell>
                        <TableCell>Цена выхода</TableCell>
                        <TableCell>Прибыль</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {selectedResult.trades_data.slice(0, 20).map((trade: any, index: number) => (
                        <TableRow key={index}>
                          <TableCell>
                            {new Date(trade.entry_time).toLocaleString('ru-RU')}
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={trade.side}
                              color={trade.side === 'BUY' ? 'success' : 'error'}
                              size="small"
                            />
                          </TableCell>
                          <TableCell>{formatCurrency(trade.entry_price)}</TableCell>
                          <TableCell>{formatCurrency(trade.exit_price)}</TableCell>
                          <TableCell>
                            <Chip
                              label={formatCurrency(trade.profit)}
                              color={getProfitColor(trade.profit)}
                              size="small"
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {activeTab === 3 && (
                <Box>
                  <Typography variant="h6" gutterBottom>
                    Pine Script стратегии
                  </Typography>
                  {pineScripts.map((strategy) => (
                    <Accordion key={strategy.id}>
                      <AccordionSummary expandIcon={<ExpandMore />}>
                        <Typography variant="h6">{strategy.name}</Typography>
                      </AccordionSummary>
                      <AccordionDetails>
                        <Typography variant="body2" color="text.secondary" paragraph>
                          {strategy.description}
                        </Typography>
                        <Box sx={{ 
                          backgroundColor: '#f5f5f5', 
                          p: 2, 
                          borderRadius: 1,
                          fontFamily: 'monospace',
                          fontSize: '0.875rem',
                          overflow: 'auto',
                          maxHeight: 300
                        }}>
                          <pre>{strategy.code}</pre>
                        </Box>
                        <Button
                          variant="outlined"
                          startIcon={<OpenInNew />}
                          onClick={() => {
                            const url = `https://www.tradingview.com/chart/?symbol=BINANCE:${selectedResult.symbol}&interval=${selectedResult.timeframe}&studies=${strategy.code}`;
                            window.open(url, '_blank');
                          }}
                          sx={{ mt: 2 }}
                        >
                          Открыть в TradingView
                        </Button>
                      </AccordionDetails>
                    </Accordion>
                  ))}
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailModalOpen(false)}>
            Закрыть
          </Button>
        </DialogActions>
      </Dialog>

      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}
    </Box>
  );
};

export default BacktestTradingView;
