import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  CircularProgress,
  Alert,
  IconButton,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Button
} from '@mui/material';
import {
  Refresh,
  TrendingUp,
  TrendingDown,
  ShowChart,
  OpenInNew,
  Code
} from '@mui/icons-material';

interface TradingViewChartProps {
  symbol: string;
  timeframe?: string;
  height?: number;
  showIndicators?: boolean;
  signalData?: {
    entryPrice?: number;
    stopLoss?: number;
    takeProfit?: number;
    signalType?: 'BUY' | 'SELL';
    timestamp?: number;
  };
  onOpenEditor?: () => void;
}

declare global {
  interface Window {
    TradingView: any;
  }
}

const TradingViewChart: React.FC<TradingViewChartProps> = ({
  symbol,
  timeframe = '1h',
  height = 500,
  showIndicators = true,
  signalData,
  onOpenEditor
}) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [widgetLoaded, setWidgetLoaded] = useState(false);
  const [currentTimeframe, setCurrentTimeframe] = useState(timeframe);

  // Загрузка TradingView скрипта
  useEffect(() => {
    const loadTradingViewScript = () => {
      if (window.TradingView) {
        setWidgetLoaded(true);
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://s3.tradingview.com/tv.js';
      script.async = true;
      script.onload = () => {
        setWidgetLoaded(true);
      };
      script.onerror = () => {
        setError('Ошибка загрузки TradingView');
        setLoading(false);
      };
      document.head.appendChild(script);
    };

    loadTradingViewScript();
  }, []);

  // Инициализация виджета
  useEffect(() => {
    if (!widgetLoaded || !chartRef.current || widgetRef.current) return;

    try {
      const widget = new window.TradingView.widget({
        autosize: true,
        symbol: `BINANCE:${symbol}`,
        interval: currentTimeframe,
        timezone: "Etc/UTC",
        theme: "dark",
        style: "1",
        locale: "ru",
        toolbar_bg: "#1e1e1e",
        enable_publishing: false,
        hide_side_toolbar: false,
        allow_symbol_change: true,
        container_id: chartRef.current.id,
        studies: showIndicators ? [
          "RSI@tv-basicstudies",
          "MACD@tv-basicstudies",
          "BB@tv-basicstudies",
          "Volume@tv-basicstudies"
        ] : [],
        disabled_features: [
          "use_localstorage_for_settings",
          "volume_force_overlay",
          "create_volume_indicator_by_default",
          "study_templates"
        ],
        overrides: {
          "paneProperties.background": "#1e1e1e",
          "paneProperties.vertGridProperties.color": "#2a2a2a",
          "paneProperties.horzGridProperties.color": "#2a2a2a",
          "symbolWatermarkProperties.transparency": 90,
          "scalesProperties.textColor": "#d1d4dc",
          "mainSeriesProperties.candleStyle.upColor": "#00c853",
          "mainSeriesProperties.candleStyle.downColor": "#f44336",
          "mainSeriesProperties.candleStyle.borderUpColor": "#00c853",
          "mainSeriesProperties.candleStyle.borderDownColor": "#f44336",
          "mainSeriesProperties.candleStyle.wickUpColor": "#00c853",
          "mainSeriesProperties.candleStyle.wickDownColor": "#f44336"
        }
      });

      widgetRef.current = widget;

      // Простая проверка готовности
      const checkWidgetReady = () => {
        if (widget) {
          setLoading(false);
          
          // Добавляем маркеры для сигнала с задержкой
          setTimeout(() => {
            if (signalData) {
              addSignalMarkers(widget, signalData);
            }
          }, 2000);
        } else {
          // Повторяем проверку через 1 секунду
          setTimeout(checkWidgetReady, 1000);
        }
      };

      // Начинаем проверку готовности
      setTimeout(checkWidgetReady, 2000);

      // Fallback - скрываем загрузку через 15 секунд
      setTimeout(() => {
        setLoading(false);
        console.warn('TradingView widget fallback timeout');
      }, 15000);

    } catch (err) {
      console.error('Error initializing TradingView widget:', err);
      setError('Ошибка инициализации TradingView');
      setLoading(false);
    }
  }, [widgetLoaded, symbol, currentTimeframe, showIndicators, signalData]);

  // Добавление маркеров сигнала
  const addSignalMarkers = (widget: any, signal: typeof signalData) => {
    if (!signal || !signal.entryPrice) return;

    try {
      // Проверяем, что виджет готов
      if (!widget) {
        console.log('Widget not ready for markers');
        return;
      }

      // Пробуем разные способы доступа к API
      let chart = null;
      
      if (widget.chart && typeof widget.chart === 'function') {
        chart = widget.chart();
      } else if (widget.chart && widget.chart.createShape) {
        chart = widget.chart;
      } else if (widget.activeChart && widget.activeChart.createShape) {
        chart = widget.activeChart;
      }
      
      if (!chart || !chart.createShape) {
        console.log('Chart API not available for markers - will show in UI instead');
        return;
      }
      
      // Маркер входа
      try {
        chart.createShape(
          { time: signal.timestamp || Date.now() / 1000, price: signal.entryPrice },
          {
            shape: 'horizontal_line',
            text: `${signal.signalType} @ ${signal.entryPrice}`,
            overrides: {
              linecolor: signal.signalType === 'BUY' ? '#00c853' : '#f44336',
              linewidth: 2,
              linestyle: 0,
              textcolor: '#ffffff',
              fontsize: 12
            }
          }
        );
      } catch (markerErr) {
        console.log('Could not add entry marker:', markerErr);
      }

      // Маркер стоп-лосса
      if (signal.stopLoss) {
        try {
          chart.createShape(
            { time: signal.timestamp || Date.now() / 1000, price: signal.stopLoss },
            {
              shape: 'horizontal_line',
              text: `SL @ ${signal.stopLoss}`,
              overrides: {
                linecolor: '#f44336',
                linewidth: 1,
                linestyle: 2,
                textcolor: '#ffffff',
                fontsize: 10
              }
            }
          );
        } catch (markerErr) {
          console.log('Could not add stop loss marker:', markerErr);
        }
      }

      // Маркер тейк-профита
      if (signal.takeProfit) {
        try {
          chart.createShape(
            { time: signal.timestamp || Date.now() / 1000, price: signal.takeProfit },
            {
              shape: 'horizontal_line',
              text: `TP @ ${signal.takeProfit}`,
              overrides: {
                linecolor: '#4caf50',
                linewidth: 1,
                linestyle: 2,
                textcolor: '#ffffff',
                fontsize: 10
              }
            }
          );
        } catch (markerErr) {
          console.log('Could not add take profit marker:', markerErr);
        }
      }
    } catch (err) {
      console.error('Error adding signal markers:', err);
    }
  };

  // Обновление таймфрейма
  const handleTimeframeChange = (newTimeframe: string) => {
    setCurrentTimeframe(newTimeframe);
    if (widgetRef.current) {
      widgetRef.current.setSymbol(`BINANCE:${symbol}`, newTimeframe);
    }
  };

  // Обновление символа
  const handleSymbolChange = (newSymbol: string) => {
    if (widgetRef.current) {
      widgetRef.current.setSymbol(`BINANCE:${newSymbol}`, currentTimeframe);
    }
  };

  // Открытие в полном экране
  const openFullscreen = () => {
    if (widgetRef.current) {
      widgetRef.current.executeActionById('fullscreen');
    }
  };

  // Открытие Pine Script редактора
  const openPineEditor = () => {
    const url = `https://www.tradingview.com/chart/?symbol=BINANCE:${symbol}&interval=${currentTimeframe}`;
    window.open(url, '_blank');
    if (onOpenEditor) {
      onOpenEditor();
    }
  };

  if (error) {
    return (
      <Box sx={{ height: height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Alert 
          severity="error" 
          action={
            <IconButton color="inherit" size="small" onClick={() => window.location.reload()}>
              <Refresh />
            </IconButton>
          }
        >
          {error}
        </Alert>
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
              TradingView - {symbol}
            </Typography>
            <Chip 
              label={currentTimeframe} 
              size="small" 
              color="primary" 
              variant="outlined"
            />
            {signalData?.signalType && (
              <Chip
                icon={signalData.signalType === 'BUY' ? <TrendingUp /> : <TrendingDown />}
                label={signalData.signalType}
                size="small"
                color={signalData.signalType === 'BUY' ? 'success' : 'error'}
              />
            )}
          </Box>
          
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 100 }}>
              <InputLabel>Таймфрейм</InputLabel>
              <Select
                value={currentTimeframe}
                onChange={(e) => handleTimeframeChange(e.target.value)}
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
            
            <Tooltip title="Обновить">
              <IconButton onClick={() => window.location.reload()} size="small">
                <Refresh />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Полный экран">
              <IconButton onClick={openFullscreen} size="small">
                <OpenInNew />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Pine Script редактор">
              <IconButton onClick={openPineEditor} size="small">
                <Code />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        {loading && (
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
              Загрузка TradingView...
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', maxWidth: 300 }}>
              Если график не загружается, используйте кнопку "Открыть в TradingView" ниже
            </Typography>
          </Box>
        )}

        <Box 
          ref={chartRef}
          id={`tradingview_${symbol}_${Date.now()}`}
          sx={{ 
            height: height, 
            width: '100%',
            display: loading ? 'none' : 'block'
          }}
        />

        {signalData && (
          <Box sx={{ mt: 2, p: 2, backgroundColor: 'rgba(0, 0, 0, 0.1)', borderRadius: 1 }}>
            <Typography variant="subtitle2" gutterBottom>
              Контекст сигнала:
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <Chip 
                label={`Вход: $${signalData.entryPrice?.toFixed(2) || 'N/A'}`}
                color="primary"
                size="small"
              />
              {signalData.stopLoss && (
                <Chip 
                  label={`Стоп-лосс: $${signalData.stopLoss.toFixed(2)}`}
                  color="error"
                  size="small"
                />
              )}
              {signalData.takeProfit && (
                <Chip 
                  label={`Тейк-профит: $${signalData.takeProfit.toFixed(2)}`}
                  color="success"
                  size="small"
                />
              )}
              {signalData.signalType && (
                <Chip 
                  icon={signalData.signalType === 'BUY' ? <TrendingUp /> : <TrendingDown />}
                  label={signalData.signalType}
                  color={signalData.signalType === 'BUY' ? 'success' : 'error'}
                  size="small"
                />
              )}
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
              💡 Уровни торговли отображаются на графике как горизонтальные линии (если доступно API)
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
              📊 Используйте инструменты TradingView для ручного добавления уровней на график
            </Typography>
            <Box sx={{ mt: 1, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<TrendingUp />}
                onClick={() => {
                  // Попытка добавить маркеры вручную
                  if (widgetRef.current && signalData) {
                    addSignalMarkers(widgetRef.current, signalData);
                  }
                }}
              >
                Добавить маркеры
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<ShowChart />}
                onClick={() => {
                  // Открыть TradingView в новой вкладке
                  const url = `https://www.tradingview.com/chart/?symbol=BINANCE:${symbol}&interval=${currentTimeframe}`;
                  window.open(url, '_blank');
                }}
              >
                Открыть в TradingView
              </Button>
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default TradingViewChart;
