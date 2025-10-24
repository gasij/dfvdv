import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  CircularProgress,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Tooltip,
  IconButton
} from '@mui/material';
import {
  Refresh,
  TrendingUp,
  TrendingDown,
  ShowChart,
  Timeline
} from '@mui/icons-material';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  ReferenceLine,
  ReferenceDot
} from 'recharts';
import { apiService } from '../services/apiService';

interface PriceData {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface PriceChartProps {
  symbol: string;
  timeframe?: string;
  height?: number;
  showVolume?: boolean;
  showIndicators?: boolean;
  signalData?: {
    entryPrice?: number;
    stopLoss?: number;
    takeProfit?: number;
    signalType?: 'BUY' | 'SELL';
    timestamp?: number;
  };
}

const PriceChart: React.FC<PriceChartProps> = ({
  symbol,
  timeframe = '1h',
  height = 400,
  showVolume = true,
  showIndicators = true,
  signalData
}) => {
  const [priceData, setPriceData] = useState<PriceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chartType, setChartType] = useState<'line' | 'area'>('area');
  const [timeframeFilter, setTimeframeFilter] = useState(timeframe);

  // Загрузка данных о цене
  const loadPriceData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Получаем исторические данные для символа
      const response = await apiService.getHistoricalData(symbol, timeframeFilter, 100);
      const data = response.data.data || [];
      
      // Преобразуем данные в нужный формат
      const formattedData = data.map((item: any) => ({
        timestamp: new Date(item.timestamp).getTime(),
        open: parseFloat(item.open) || 0,
        high: parseFloat(item.high) || 0,
        low: parseFloat(item.low) || 0,
        close: parseFloat(item.close) || 0,
        volume: parseFloat(item.volume) || 0,
        date: new Date(item.timestamp).toLocaleString('ru-RU')
      }));
      
      setPriceData(formattedData);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Ошибка загрузки данных');
      console.error('Error loading price data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPriceData();
  }, [symbol, timeframeFilter]);

  // Форматирование цены
  const formatPrice = (value: any) => {
    const numValue = parseFloat(String(value)) || 0;
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 8
    }).format(numValue);
  };

  // Форматирование времени
  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('ru-RU', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Расчет простых технических индикаторов
  const calculateIndicators = (data: PriceData[]) => {
    if (data.length < 20) return data;
    
    return data.map((item, index) => {
      if (index < 19) return item;
      
      // SMA 20
      const sma20 = data.slice(index - 19, index + 1)
        .reduce((sum, d) => sum + d.close, 0) / 20;
      
      // RSI (упрощенный)
      let gains = 0;
      let losses = 0;
      for (let i = Math.max(0, index - 13); i < index + 1; i++) {
        const change = data[i].close - data[i - 1]?.close || 0;
        if (change > 0) gains += change;
        else losses += Math.abs(change);
      }
      const rsi = losses === 0 ? 100 : 100 - (100 / (1 + gains / losses));
      
      return {
        ...item,
        sma20,
        rsi: Math.round(rsi * 100) / 100
      };
    });
  };

  const dataWithIndicators = calculateIndicators(priceData);

  // Получение цвета линии на основе тренда
  const getLineColor = () => {
    if (dataWithIndicators.length < 2) return '#8884d8';
    const first = dataWithIndicators[0].close;
    const last = dataWithIndicators[dataWithIndicators.length - 1].close;
    return last > first ? '#00c853' : '#f44336';
  };

  // Кастомный тултип
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <Box sx={{ 
          backgroundColor: 'rgba(0, 0, 0, 0.8)', 
          color: 'white', 
          p: 1, 
          borderRadius: 1,
          fontSize: '0.875rem'
        }}>
          <Typography variant="body2" sx={{ fontWeight: 'bold', mb: 0.5 }}>
            {formatTime(label)}
          </Typography>
          <Typography variant="body2">
            Цена: {formatPrice(data.close)}
          </Typography>
          <Typography variant="body2">
            Объем: {data.volume.toLocaleString('ru-RU')}
          </Typography>
          {data.sma20 && (
            <Typography variant="body2">
              SMA 20: {formatPrice(data.sma20)}
            </Typography>
          )}
          {data.rsi && (
            <Typography variant="body2">
              RSI: {data.rsi.toFixed(2)}
            </Typography>
          )}
        </Box>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: height,
        flexDirection: 'column',
        gap: 2
      }}>
        <CircularProgress />
        <Typography variant="body2" color="text.secondary">
          Загрузка данных...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ height: height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Alert 
          severity="error" 
          action={
            <IconButton color="inherit" size="small" onClick={loadPriceData}>
              <Refresh />
            </IconButton>
          }
        >
          {error}
        </Alert>
      </Box>
    );
  }

  if (priceData.length === 0) {
    return (
      <Box sx={{ 
        height: height, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        flexDirection: 'column',
        gap: 2
      }}>
        <ShowChart sx={{ fontSize: 48, color: 'text.secondary' }} />
        <Typography variant="body1" color="text.secondary">
          Нет данных для отображения
        </Typography>
      </Box>
    );
  }

  return (
    <Card>
      <CardContent>
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          mb: 2 
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="h6">
              График {symbol}
            </Typography>
            <Chip 
              label={timeframeFilter} 
              size="small" 
              color="primary" 
              variant="outlined"
            />
            {dataWithIndicators.length > 0 && (
              <Chip
                icon={dataWithIndicators[dataWithIndicators.length - 1].close > dataWithIndicators[0].close ? 
                  <TrendingUp /> : <TrendingDown />}
                label={formatPrice(dataWithIndicators[dataWithIndicators.length - 1].close)}
                size="small"
                color={dataWithIndicators[dataWithIndicators.length - 1].close > dataWithIndicators[0].close ? 
                  'success' : 'error'}
              />
            )}
          </Box>
          
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 100 }}>
              <InputLabel>Таймфрейм</InputLabel>
              <Select
                value={timeframeFilter}
                onChange={(e) => setTimeframeFilter(e.target.value)}
                label="Таймфрейм"
              >
                <MenuItem value="1m">1 минута</MenuItem>
                <MenuItem value="5m">5 минут</MenuItem>
                <MenuItem value="15m">15 минут</MenuItem>
                <MenuItem value="1h">1 час</MenuItem>
                <MenuItem value="4h">4 часа</MenuItem>
                <MenuItem value="1d">1 день</MenuItem>
              </Select>
            </FormControl>
            
            <Tooltip title="Обновить данные">
              <IconButton onClick={loadPriceData} size="small">
                <Refresh />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        <Box sx={{ height: height }}>
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'area' ? (
              <AreaChart data={dataWithIndicators}>
                <defs>
                  <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={getLineColor()} stopOpacity={0.3}/>
                    <stop offset="95%" stopColor={getLineColor()} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#666" />
                <XAxis 
                  dataKey="timestamp" 
                  tickFormatter={formatTime}
                  stroke="#999"
                  fontSize={12}
                />
                <YAxis 
                  tickFormatter={(value) => formatPrice(value)}
                  stroke="#999"
                  fontSize={12}
                />
                <RechartsTooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="close"
                  stroke={getLineColor()}
                  strokeWidth={2}
                  fill="url(#colorPrice)"
                />
                {showIndicators && (
                  <Line
                    type="monotone"
                    dataKey="sma20"
                    stroke="#ff9800"
                    strokeWidth={1}
                    strokeDasharray="5 5"
                    dot={false}
                  />
                )}
                {signalData?.entryPrice && (
                  <ReferenceLine 
                    y={signalData.entryPrice} 
                    stroke="#2196f3" 
                    strokeDasharray="3 3"
                    label="Вход"
                  />
                )}
                {signalData?.stopLoss && (
                  <ReferenceLine 
                    y={signalData.stopLoss} 
                    stroke="#f44336" 
                    strokeDasharray="3 3"
                    label="Стоп-лосс"
                  />
                )}
                {signalData?.takeProfit && (
                  <ReferenceLine 
                    y={signalData.takeProfit} 
                    stroke="#4caf50" 
                    strokeDasharray="3 3"
                    label="Тейк-профит"
                  />
                )}
              </AreaChart>
            ) : (
              <LineChart data={dataWithIndicators}>
                <CartesianGrid strokeDasharray="3 3" stroke="#666" />
                <XAxis 
                  dataKey="timestamp" 
                  tickFormatter={formatTime}
                  stroke="#999"
                  fontSize={12}
                />
                <YAxis 
                  tickFormatter={(value) => formatPrice(value)}
                  stroke="#999"
                  fontSize={12}
                />
                <RechartsTooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="close"
                  stroke={getLineColor()}
                  strokeWidth={2}
                  dot={false}
                />
                {showIndicators && (
                  <Line
                    type="monotone"
                    dataKey="sma20"
                    stroke="#ff9800"
                    strokeWidth={1}
                    strokeDasharray="5 5"
                    dot={false}
                  />
                )}
                {signalData?.entryPrice && (
                  <ReferenceLine 
                    y={signalData.entryPrice} 
                    stroke="#2196f3" 
                    strokeDasharray="3 3"
                    label="Вход"
                  />
                )}
                {signalData?.stopLoss && (
                  <ReferenceLine 
                    y={signalData.stopLoss} 
                    stroke="#f44336" 
                    strokeDasharray="3 3"
                    label="Стоп-лосс"
                  />
                )}
                {signalData?.takeProfit && (
                  <ReferenceLine 
                    y={signalData.takeProfit} 
                    stroke="#4caf50" 
                    strokeDasharray="3 3"
                    label="Тейк-профит"
                  />
                )}
              </LineChart>
            )}
          </ResponsiveContainer>
        </Box>

        {showVolume && (
          <Box sx={{ height: 100, mt: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Объем торгов
            </Typography>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dataWithIndicators}>
                <CartesianGrid strokeDasharray="3 3" stroke="#666" />
                <XAxis 
                  dataKey="timestamp" 
                  tickFormatter={formatTime}
                  stroke="#999"
                  fontSize={10}
                />
                <YAxis stroke="#999" fontSize={10} />
                <RechartsTooltip 
                  formatter={(value: any) => [value.toLocaleString('ru-RU'), 'Объем']}
                  labelFormatter={formatTime}
                />
                <Area
                  type="monotone"
                  dataKey="volume"
                  stroke="#9c27b0"
                  fill="#9c27b0"
                  fillOpacity={0.3}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default PriceChart;
