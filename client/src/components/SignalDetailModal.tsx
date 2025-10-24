import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  Tab,
  Tabs,
  Paper,
  LinearProgress,
  Alert,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
} from '@mui/material';
import PriceChart from './PriceChart';
import TradingViewChart from './TradingViewChart';
import {
  Close,
  TrendingUp,
  TrendingDown,
  SignalCellularAlt,
  Analytics,
  Warning,
  CheckCircle,
  Error,
  Timeline,
  BarChart,
  Psychology,
  Security,
  ShowChart,
} from '@mui/icons-material';
import { BarChart as RechartsBarChart, Bar, ResponsiveContainer, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';

interface SignalDetailModalProps {
  open: boolean;
  onClose: () => void;
  signal: any;
  onActivate?: (signalId: number) => void;
  onDeactivate?: (signalId: number) => void;
  onTrade?: (signal: any) => void;
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`signal-tabpanel-${index}`}
      aria-labelledby={`signal-tab-${index}`}
      {...other}
    >
      {value === index && (
        <Box sx={{ p: 3 }}>
          {children}
        </Box>
      )}
    </div>
  );
}

const SignalDetailModal: React.FC<SignalDetailModalProps> = ({
  open,
  onClose,
  signal,
  onActivate,
  onDeactivate,
  onTrade,
}) => {
  const [tabValue, setTabValue] = React.useState(0);

  if (!signal) {
    return null;
  }

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const getSideIcon = (side: string) => {
    return side === 'BUY' ? <TrendingUp color="success" /> : <TrendingDown color="error" />;
  };

  const getSideColor = (side: string) => {
    return side === 'BUY' ? 'success' : 'error';
  };

  const getQualityColor = (grade: string) => {
    switch (grade) {
      case 'EXCELLENT': return 'success';
      case 'VERY_GOOD': return 'success';
      case 'GOOD': return 'warning';
      case 'FAIR': return 'default';
      case 'POOR': return 'error';
      default: return 'default';
    }
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'LOW': return 'success';
      case 'MEDIUM': return 'warning';
      case 'HIGH': return 'error';
      case 'VERY_HIGH': return 'error';
      default: return 'default';
    }
  };

  // Helper function to safely convert to number
  const safeNumber = (value: any, defaultValue: number = 0): number => {
    if (typeof value === 'number' && !isNaN(value)) return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      return isNaN(parsed) ? defaultValue : parsed;
    }
    return defaultValue;
  };

  const currentPrice = safeNumber(signal.price, 0);


  const confluenceScore = safeNumber(signal.confluence_score);
  const confluenceData = [
    { factor: 'Тренд', score: confluenceScore * 0.3 },
    { factor: 'Объем', score: confluenceScore * 0.2 },
    { factor: 'Технические', score: confluenceScore * 0.25 },
    { factor: 'Структура', score: confluenceScore * 0.15 },
    { factor: 'Настроения', score: confluenceScore * 0.1 },
  ];

  return (
    <Dialog 
      open={open} 
      onClose={onClose} 
      maxWidth="lg" 
      fullWidth
      PaperProps={{
        sx: { minHeight: '80vh' }
      }}
    >
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {getSideIcon(signal.signal_type)}
            <Typography variant="h6">
              Детальный Анализ Сигнала
            </Typography>
            <Chip 
              label={signal.symbol} 
              color="primary" 
              size="small"
            />
            <Chip 
              label={signal.timeframe} 
              color="secondary" 
              size="small"
            />
          </Box>
          <IconButton onClick={onClose} size="small">
            <Close />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={tabValue} onChange={handleTabChange}>
            <Tab icon={<Analytics />} label="Обзор" />
            <Tab icon={<Timeline />} label="График" />
            <Tab icon={<ShowChart />} label="TradingView" />
            <Tab icon={<BarChart />} label="Технический Анализ" />
            <Tab icon={<Psychology />} label="Настроения" />
            <Tab icon={<Security />} label="Риски" />
          </Tabs>
        </Box>

        {/* Обзор */}
        <TabPanel value={tabValue} index={0}>
          <Grid container spacing={3}>
            {/* Основная информация */}
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Основная Информация
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Направление:</Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {getSideIcon(signal.signal_type)}
                        <Typography variant="body2" fontWeight="bold">
                          {signal.forecast?.direction || signal.signal_type}
                        </Typography>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Цена:</Typography>
                      <Typography variant="body2" fontWeight="bold">
                        ${currentPrice > 0 ? currentPrice.toFixed(2) : 'N/A'}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Стоп-Лосс:</Typography>
                      <Typography variant="body2" fontWeight="bold" color="error">
                        ${safeNumber(signal.stop_loss) > 0 ? safeNumber(signal.stop_loss).toFixed(2) : 'N/A'}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Тейк-Профит:</Typography>
                      <Typography variant="body2" fontWeight="bold" color="success">
                        ${safeNumber(signal.take_profit) > 0 ? safeNumber(signal.take_profit).toFixed(2) : 'N/A'}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Confluence:</Typography>
                      <Typography variant="body2" fontWeight="bold">
                        {(safeNumber(signal.confluence_score) * 100).toFixed(1)}%
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">R/R Соотношение:</Typography>
                      <Typography variant="body2" fontWeight="bold">
                        1:{safeNumber(signal.risk_reward_ratio).toFixed(1)}
                      </Typography>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Прогноз */}
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Прогноз
                  </Typography>
                  {signal.forecast ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" color="text.secondary">Уверенность:</Typography>
                        <Chip 
                          label={`${safeNumber(signal.forecast.confidence)}%`} 
                          color={safeNumber(signal.forecast.confidence) >= 80 ? 'success' : safeNumber(signal.forecast.confidence) >= 60 ? 'warning' : 'default'}
                          size="small"
                        />
                      </Box>
                      <Box>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                          Обоснование:
                        </Typography>
                        <Typography variant="body2">
                          {signal.forecast.reasoning}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" color="text.secondary">Уровень риска:</Typography>
                        <Chip 
                          label={signal.forecast.risk_level} 
                          color={getRiskColor(signal.forecast.risk_level)}
                          size="small"
                        />
                      </Box>
                      <Box>
                        <Typography variant="body2" color="text.secondary">
                          Временной горизонт: {signal.forecast.timeframe_horizon}
                        </Typography>
                      </Box>
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Информация о прогнозе недоступна
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>

            {/* Качество сигнала */}
            {signal.signal_quality && (
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Качество Сигнала
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                      <Chip 
                        label={signal.signal_quality.grade} 
                        color={getQualityColor(signal.signal_quality.grade)}
                        size="medium"
                      />
                      <Typography variant="body2">
                        Оценка: {(safeNumber(signal.signal_quality.score) * 100).toFixed(1)}%
                      </Typography>
                    </Box>
                    {signal.signal_quality.factors && signal.signal_quality.factors.length > 0 && (
                      <Box>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                          Факторы качества:
                        </Typography>
                        <List dense>
                          {signal.signal_quality.factors.map((factor: string, index: number) => (
                            <ListItem key={index} sx={{ py: 0.5 }}>
                              <ListItemIcon sx={{ minWidth: 32 }}>
                                <CheckCircle color="success" fontSize="small" />
                              </ListItemIcon>
                              <ListItemText 
                                primary={factor} 
                                primaryTypographyProps={{ variant: 'body2' }}
                              />
                            </ListItem>
                          ))}
                        </List>
                      </Box>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            )}
          </Grid>
        </TabPanel>

        {/* График */}
        <TabPanel value={tabValue} index={1}>
          <PriceChart
            symbol={signal.symbol}
            timeframe="1h"
            height={500}
            showVolume={true}
            showIndicators={true}
            signalData={{
              entryPrice: safeNumber(signal.price),
              stopLoss: safeNumber(signal.stop_loss),
              takeProfit: safeNumber(signal.take_profit),
              signalType: signal.signal_type,
              timestamp: signal.timestamp
            }}
          />
        </TabPanel>

        {/* TradingView */}
        <TabPanel value={tabValue} index={2}>
          <TradingViewChart
            symbol={signal.symbol}
            timeframe="1h"
            height={600}
            showIndicators={true}
            signalData={{
              entryPrice: safeNumber(signal.price),
              stopLoss: safeNumber(signal.stop_loss),
              takeProfit: safeNumber(signal.take_profit),
              signalType: signal.signal_type,
              timestamp: signal.timestamp
            }}
            onOpenEditor={() => {
              const url = `https://www.tradingview.com/chart/?symbol=BINANCE:${signal.symbol}&interval=1h`;
              window.open(url, '_blank');
            }}
          />
        </TabPanel>

        {/* Технический анализ */}
        <TabPanel value={tabValue} index={3}>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Технические Индикаторы
                  </Typography>
                  {signal.technical_indicators ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">RSI:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {safeNumber(signal.technical_indicators?.rsi) > 0 ? safeNumber(signal.technical_indicators.rsi).toFixed(1) : 'N/A'}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">MACD:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {safeNumber(signal.technical_indicators?.macd) !== 0 ? safeNumber(signal.technical_indicators.macd).toFixed(4) : 'N/A'}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Bollinger:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {signal.technical_indicators?.bollinger_position || 'N/A'}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Stochastic:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {safeNumber(signal.technical_indicators?.stochastic) > 0 ? safeNumber(signal.technical_indicators.stochastic).toFixed(1) : 'N/A'}
                        </Typography>
                      </Box>
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Технические индикаторы недоступны
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Confluence Анализ
                  </Typography>
                  <Box sx={{ height: 300 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsBarChart data={confluenceData} layout="horizontal">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" domain={[0, 1]} />
                        <YAxis dataKey="factor" type="category" width={100} />
                        <Tooltip 
                          formatter={(value: any) => [(value * 100).toFixed(1) + '%', 'Вклад']}
                        />
                        <Bar dataKey="score" fill="#00d4aa" />
                      </RechartsBarChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </TabPanel>

        {/* Настроения */}
        <TabPanel value={tabValue} index={4}>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Настроения Рынка
                  </Typography>
                  {signal.sentiment ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" color="text.secondary">Индекс:</Typography>
                        <Chip 
                          label={`${safeNumber(signal.sentiment?.score)}/100`} 
                          color={safeNumber(signal.sentiment?.score) >= 80 ? 'success' : safeNumber(signal.sentiment?.score) >= 60 ? 'warning' : 'default'}
                          size="small"
                        />
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" color="text.secondary">Метка:</Typography>
                        <Chip 
                          label={signal.sentiment.label || 'N/A'} 
                          color="primary"
                          size="small"
                        />
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Сила тренда:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {safeNumber(signal.sentiment?.trend_strength).toFixed(4)}
                        </Typography>
                      </Box>
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Данные о настроениях недоступны
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Рыночная Структура
                  </Typography>
                  {signal.market_structure ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Фаза:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {signal.market_structure.phase || 'N/A'}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Структура тренда:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {signal.market_structure.trend_structure || 'N/A'}
                        </Typography>
                      </Box>
                      <Box>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                          Ключевые уровни:
                        </Typography>
                        {signal.market_structure.key_levels && signal.market_structure.key_levels.length > 0 ? (
                          <List dense>
                            {signal.market_structure.key_levels.slice(0, 3).map((level: any, index: number) => (
                              <ListItem key={index} sx={{ py: 0.5 }}>
                                <ListItemText 
                                  primary={`${level.type}: $${safeNumber(level.price) > 0 ? safeNumber(level.price).toFixed(2) : 'N/A'}`}
                                  secondary={`Сила: ${safeNumber(level.strength) > 0 ? safeNumber(level.strength).toFixed(2) : 'N/A'}`}
                                  primaryTypographyProps={{ variant: 'body2' }}
                                  secondaryTypographyProps={{ variant: 'caption' }}
                                />
                              </ListItem>
                            ))}
                          </List>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            Ключевые уровни не найдены
                          </Typography>
                        )}
                      </Box>
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Данные о рыночной структуре недоступны
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </TabPanel>

        {/* Риски */}
        <TabPanel value={tabValue} index={5}>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Метрики Риска
                  </Typography>
                  {signal.risk_metrics ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Волатильность:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {(safeNumber(signal.risk_metrics?.volatility) * 100).toFixed(2)}%
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">ATR:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          ${safeNumber(signal.risk_metrics?.atr) > 0 ? safeNumber(signal.risk_metrics.atr).toFixed(2) : 'N/A'}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Соотношение объемов:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {safeNumber(signal.risk_metrics?.volume_ratio) > 0 ? safeNumber(signal.risk_metrics.volume_ratio).toFixed(2) : 'N/A'}x
                        </Typography>
                      </Box>
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Метрики риска недоступны
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Управление Рисками
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Alert severity="info">
                      <Typography variant="body2">
                        Рекомендуемый размер позиции: 1-2% от депозита
                      </Typography>
                    </Alert>
                    <Alert severity="warning">
                      <Typography variant="body2">
                        Всегда используйте стоп-лосс для ограничения рисков
                      </Typography>
                    </Alert>
                    <Alert severity="success">
                      <Typography variant="body2">
                        Соотношение риск/прибыль: 1:{safeNumber(signal.risk_reward_ratio).toFixed(1)}
                      </Typography>
                    </Alert>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </TabPanel>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>
          Закрыть
        </Button>
        {onDeactivate && (
          <Button 
            onClick={() => onDeactivate(signal.id)} 
            color="warning"
            variant="outlined"
          >
            Деактивировать
          </Button>
        )}
        {onActivate && (
          <Button 
            onClick={() => onActivate(signal.id)} 
            color="success"
            variant="outlined"
          >
            Активировать
          </Button>
        )}
        {onTrade && (
          <Button 
            onClick={() => onTrade(signal)} 
            color="primary"
            variant="contained"
            startIcon={<TrendingUp />}
          >
            Торговать
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default SignalDetailModal;
