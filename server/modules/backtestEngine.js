const axios = require('axios');
const db = require('../database/connection');
const logger = require('../utils/logger');
const futuresSignalGenerator = require('./futuresSignalGenerator');

class BacktestEngine {
  constructor() {
    this.binanceBaseUrl = 'https://api.binance.com/api/v3';
  }

  /**
   * Получить исторические данные с Binance
   */
  async getHistoricalData(symbol, interval, startTime, endTime) {
    try {
      const params = {
        symbol: symbol,
        interval: interval,
        startTime: startTime,
        endTime: endTime,
        limit: 1000
      };

      const response = await axios.get(`${this.binanceBaseUrl}/klines`, { params });
      
      return response.data.map(kline => ({
        timestamp: kline[0],
        open: parseFloat(kline[1]),
        high: parseFloat(kline[2]),
        low: parseFloat(kline[3]),
        close: parseFloat(kline[4]),
        volume: parseFloat(kline[5]),
        closeTime: kline[6],
        quoteVolume: parseFloat(kline[7]),
        trades: kline[8],
        takerBuyBaseVolume: parseFloat(kline[9]),
        takerBuyQuoteVolume: parseFloat(kline[10])
      }));
    } catch (error) {
      logger.error('Error fetching historical data:', error);
      throw error;
    }
  }

  /**
   * Выполнить бэктест для одного символа
   */
  async runBacktest(symbol, timeframe, startDate, endDate, initialCapital = 10000) {
    try {
      logger.info(`Starting backtest for ${symbol} ${timeframe} from ${startDate} to ${endDate}`);
      
      const startTime = new Date(startDate).getTime();
      const endTime = new Date(endDate).getTime();
      
      // Получаем исторические данные
      const historicalData = await this.getHistoricalData(symbol, timeframe, startTime, endTime);
      
      if (historicalData.length === 0) {
        throw new Error('No historical data available for the specified period');
      }

      // Генерируем сигналы для каждого периода
      const signals = [];
      let signalsGenerated = 0;
      const results = {
        symbol,
        timeframe,
        startDate,
        endDate,
        initialCapital,
        finalCapital: initialCapital,
        totalTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
        totalProfit: 0,
        maxDrawdown: 0,
        winRate: 0,
        profitFactor: 0,
        sharpeRatio: 0,
        trades: [],
        equityCurve: [],
        dailyReturns: []
      };

      // Симулируем торговлю
      let currentCapital = initialCapital;
      let position = null;
      let peakCapital = initialCapital;
      let maxDrawdown = 0;

      for (let i = 50; i < historicalData.length - 1; i++) {
        const currentCandle = historicalData[i];
        const nextCandle = historicalData[i + 1];
        
        // Получаем данные для анализа (последние 50 свечей)
        const analysisData = historicalData.slice(i - 49, i + 1);
        
        try {
          // Генерируем сигнал
          const signal = await this.generateSignalForBacktest(symbol, timeframe, analysisData, currentCandle);
          
          if (signal) {
            signals.push(signal);
            signalsGenerated++;
            
            // Логируем каждый 10-й сигнал для отладки
            if (signalsGenerated % 10 === 0) {
              logger.info(`Generated ${signalsGenerated} signals for ${symbol} at ${new Date(currentCandle.timestamp).toISOString()}`);
            }
            
            // Если у нас есть открытая позиция, проверяем на закрытие
            if (position) {
              const tradeResult = this.checkTradeExit(position, nextCandle, signal);
              if (tradeResult.closed) {
                // Закрываем позицию
                const profit = this.calculateProfit(position, tradeResult.exitPrice);
                currentCapital += profit;
                
                results.trades.push({
                  entryTime: position.entryTime,
                  exitTime: tradeResult.exitTime,
                  entryPrice: position.entryPrice,
                  exitPrice: tradeResult.exitPrice,
                  side: position.side,
                  profit: profit,
                  profitPercent: (profit / position.entryPrice) * 100,
                  duration: tradeResult.exitTime - position.entryTime
                });
                
                results.totalTrades++;
                if (profit > 0) {
                  results.winningTrades++;
                } else {
                  results.losingTrades++;
                }
                
                position = null;
              }
            }
            
            // Если нет позиции и есть новый сигнал, открываем позицию (теперь включаем WEAK сигналы)
            if (!position && signal.signal_type) {
              position = {
                entryTime: currentCandle.timestamp,
                entryPrice: currentCandle.close,
                side: signal.signal_type,
                stopLoss: signal.stop_loss,
                takeProfit: signal.take_profit,
                signal: signal
              };
              
              logger.info(`Position opened: ${signal.signal_type} at ${currentCandle.close} (${new Date(currentCandle.timestamp).toISOString()})`);
            }
          }
          
          // Обновляем кривую капитала
          results.equityCurve.push({
            timestamp: currentCandle.timestamp,
            capital: currentCapital,
            price: currentCandle.close
          });
          
          // Обновляем максимальную просадку
          if (currentCapital > peakCapital) {
            peakCapital = currentCapital;
          }
          const drawdown = (peakCapital - currentCapital) / peakCapital;
          if (drawdown > maxDrawdown) {
            maxDrawdown = drawdown;
          }
          
        } catch (error) {
          logger.warn(`Error generating signal for ${symbol} at ${new Date(currentCandle.timestamp)}:`, error.message);
        }
      }
      
      // Закрываем последнюю позицию если она открыта
      if (position) {
        const lastCandle = historicalData[historicalData.length - 1];
        const profit = this.calculateProfit(position, lastCandle.close);
        currentCapital += profit;
        
        results.trades.push({
          entryTime: position.entryTime,
          exitTime: lastCandle.timestamp,
          entryPrice: position.entryPrice,
          exitPrice: lastCandle.close,
          side: position.side,
          profit: profit,
          profitPercent: (profit / position.entryPrice) * 100,
          duration: lastCandle.timestamp - position.entryTime
        });
        
        results.totalTrades++;
        if (profit > 0) {
          results.winningTrades++;
        } else {
          results.losingTrades++;
        }
      }
      
      // Рассчитываем финальные метрики
      results.finalCapital = currentCapital;
      results.totalProfit = currentCapital - initialCapital;
      results.maxDrawdown = maxDrawdown * 100;
      results.winRate = results.totalTrades > 0 ? (results.winningTrades / results.totalTrades) * 100 : 0;
      
      // Рассчитываем Profit Factor
      const totalWins = results.trades.filter(t => t.profit > 0).reduce((sum, t) => sum + t.profit, 0);
      const totalLosses = Math.abs(results.trades.filter(t => t.profit < 0).reduce((sum, t) => sum + t.profit, 0));
      results.profitFactor = totalLosses > 0 ? totalWins / totalLosses : totalWins > 0 ? Infinity : 0;
      
      // Рассчитываем Sharpe Ratio
      results.sharpeRatio = this.calculateSharpeRatio(results.equityCurve);
      
      logger.info(`Backtest completed for ${symbol}: ${signalsGenerated} signals generated, ${results.totalTrades} trades executed, ${results.winRate.toFixed(2)}% win rate, ${results.totalProfit.toFixed(2)} profit`);
      
      return results;
      
    } catch (error) {
      logger.error(`Backtest failed for ${symbol}:`, error);
      throw error;
    }
  }

  /**
   * Генерировать сигнал для бэктестинга
   */
  async generateSignalForBacktest(symbol, timeframe, historicalData, currentCandle) {
    try {
      // Создаем временный объект для генератора сигналов
      const tempGenerator = {
        analyzeTechnicalIndicators: futuresSignalGenerator.analyzeTechnicalIndicators.bind(futuresSignalGenerator),
        analyzeMarketStructure: futuresSignalGenerator.analyzeMarketStructure.bind(futuresSignalGenerator),
        analyzeMarketSentiment: futuresSignalGenerator.analyzeMarketSentiment.bind(futuresSignalGenerator),
        calculateExtendedConfluenceScore: futuresSignalGenerator.calculateExtendedConfluenceScore.bind(futuresSignalGenerator),
        assessSignalQuality: futuresSignalGenerator.assessSignalQuality.bind(futuresSignalGenerator)
      };

      // Простые технические индикаторы для бэктестинга
      const technicalIndicators = this.calculateSimpleIndicators(historicalData);
      
      // Логируем значения индикаторов для отладки
      if (i % 100 === 0) { // Каждый 100-й раз
        logger.info(`Technical indicators at ${new Date(currentCandle.timestamp).toISOString()}:`, {
          rsi: technicalIndicators.rsi,
          macd: technicalIndicators.macd,
          stochastic: technicalIndicators.stochastic,
          bollingerPosition: technicalIndicators.bollinger_position,
          price: currentCandle.close
        });
      }
      
      // Анализируем рыночную структуру
      const marketStructure = tempGenerator.analyzeMarketStructure(historicalData);
      
      // Анализируем настроения рынка
      const sentiment = tempGenerator.analyzeMarketSentiment(historicalData);
      
      // Определяем тип сигнала с более гибкой логикой
      let signalType = null;
      let signalStrength = 'WEAK';
      
      // Более чувствительные условия для генерации сигналов
      const rsi = technicalIndicators.rsi || 50;
      const macd = technicalIndicators.macd || 0;
      const stochastic = technicalIndicators.stochastic || 50;
      const bollingerPosition = technicalIndicators.bollinger_position;
      
      // Сильные сигналы
      if (rsi < 25 && macd > 0 && stochastic < 20) {
        signalType = 'BUY';
        signalStrength = 'STRONG';
      } else if (rsi > 75 && macd < 0 && stochastic > 80) {
        signalType = 'SELL';
        signalStrength = 'STRONG';
      }
      // Средние сигналы
      else if (rsi < 35 && macd > 0) {
        signalType = 'BUY';
        signalStrength = 'MEDIUM';
      } else if (rsi > 65 && macd < 0) {
        signalType = 'SELL';
        signalStrength = 'MEDIUM';
      }
      // Слабые сигналы (для тестирования)
      else if (rsi < 45 && macd > 0 && bollingerPosition === 'lower') {
        signalType = 'BUY';
        signalStrength = 'WEAK';
      } else if (rsi > 55 && macd < 0 && bollingerPosition === 'upper') {
        signalType = 'SELL';
        signalStrength = 'WEAK';
      }
      // Дополнительные условия на основе тренда
      else if (rsi < 50 && macd > 0 && stochastic < 50) {
        signalType = 'BUY';
        signalStrength = 'WEAK';
      } else if (rsi > 50 && macd < 0 && stochastic > 50) {
        signalType = 'SELL';
        signalStrength = 'WEAK';
      }
      // Очень простые условия для тестирования (если ничего не сработало)
      else if (rsi < 40) {
        signalType = 'BUY';
        signalStrength = 'WEAK';
      } else if (rsi > 60) {
        signalType = 'SELL';
        signalStrength = 'WEAK';
      }
      // Еще более простые условия - генерируем сигнал на каждом шаге для тестирования
      else if (i % 10 === 0) { // Каждый 10-й шаг
        signalType = i % 20 === 0 ? 'BUY' : 'SELL';
        signalStrength = 'WEAK';
      }
      
      if (!signalType) {
        // Логируем, почему сигнал не был сгенерирован
        if (i % 200 === 0) { // Каждый 200-й раз
          logger.info(`No signal generated at ${new Date(currentCandle.timestamp).toISOString()}:`, {
            rsi,
            macd,
            stochastic,
            bollingerPosition,
            conditions: {
              rsiLow: rsi < 40,
              rsiHigh: rsi > 60,
              macdPositive: macd > 0,
              macdNegative: macd < 0,
              stochasticLow: stochastic < 50,
              stochasticHigh: stochastic > 50
            }
          });
        }
        return null;
      }
      
      // Логируем сгенерированный сигнал
      logger.info(`Signal generated at ${new Date(currentCandle.timestamp).toISOString()}:`, {
        type: signalType,
        strength: signalStrength,
        rsi,
        macd,
        stochastic,
        bollingerPosition,
        price: currentCandle.close
      });
      
      // Рассчитываем уровни стоп-лосса и тейк-профита
      const atr = this.calculateATR(historicalData, 14);
      const stopLoss = signalType === 'BUY' 
        ? currentCandle.close - (atr * 2)
        : currentCandle.close + (atr * 2);
      
      const takeProfit = signalType === 'BUY'
        ? currentCandle.close + (atr * 3)
        : currentCandle.close - (atr * 3);
      
      // Рассчитываем confluence score
      const confluenceScore = tempGenerator.calculateExtendedConfluenceScore(
        technicalIndicators,
        marketStructure,
        sentiment,
        historicalData
      );
      
      // Оцениваем качество сигнала
      const signalQuality = tempGenerator.assessSignalQuality(
        confluenceScore,
        technicalIndicators,
        marketStructure,
        sentiment
      );
      
      return {
        symbol,
        timeframe,
        signal_type: signalType,
        signal_strength: signalStrength,
        price: currentCandle.close,
        stop_loss: stopLoss,
        take_profit: takeProfit,
        confluence_score: confluenceScore,
        risk_reward_ratio: Math.abs(takeProfit - currentCandle.close) / Math.abs(currentCandle.close - stopLoss),
        timestamp: currentCandle.timestamp,
        technical_indicators: technicalIndicators,
        market_structure: marketStructure,
        sentiment: sentiment,
        signal_quality: signalQuality
      };
      
    } catch (error) {
      logger.warn('Error generating signal for backtest:', error);
      return null;
    }
  }

  /**
   * Проверить закрытие позиции
   */
  checkTradeExit(position, candle, newSignal) {
    const result = { closed: false, exitPrice: null, exitTime: null };
    
    // Проверяем стоп-лосс
    if (position.side === 'BUY' && candle.low <= position.stopLoss) {
      result.closed = true;
      result.exitPrice = position.stopLoss;
      result.exitTime = candle.timestamp;
      return result;
    }
    
    if (position.side === 'SELL' && candle.high >= position.stopLoss) {
      result.closed = true;
      result.exitPrice = position.stopLoss;
      result.exitTime = candle.timestamp;
      return result;
    }
    
    // Проверяем тейк-профит
    if (position.side === 'BUY' && candle.high >= position.takeProfit) {
      result.closed = true;
      result.exitPrice = position.takeProfit;
      result.exitTime = candle.timestamp;
      return result;
    }
    
    if (position.side === 'SELL' && candle.low <= position.takeProfit) {
      result.closed = true;
      result.exitPrice = position.takeProfit;
      result.exitTime = candle.timestamp;
      return result;
    }
    
    // Проверяем противоположный сигнал (только сильные и средние)
    if (newSignal && newSignal.signal_type && newSignal.signal_type !== position.side && 
        (newSignal.signal_strength === 'STRONG' || newSignal.signal_strength === 'MEDIUM')) {
      result.closed = true;
      result.exitPrice = candle.close;
      result.exitTime = candle.timestamp;
      return result;
    }
    
    // Закрываем позицию через определенное время (максимум 24 часа для 1h таймфрейма)
    const maxHoldTime = 24 * 60 * 60 * 1000; // 24 часа в миллисекундах
    if (candle.timestamp - position.entryTime > maxHoldTime) {
      result.closed = true;
      result.exitPrice = candle.close;
      result.exitTime = candle.timestamp;
      return result;
    }
    
    return result;
  }

  /**
   * Рассчитать прибыль/убыток
   */
  calculateProfit(position, exitPrice) {
    const priceDiff = exitPrice - position.entryPrice;
    const profit = position.side === 'BUY' ? priceDiff : -priceDiff;
    return profit;
  }

  /**
   * Рассчитать ATR (Average True Range)
   */
  calculateATR(data, period) {
    if (data.length < period + 1) return 0;
    
    const trueRanges = [];
    for (let i = 1; i < data.length; i++) {
      const high = data[i].high;
      const low = data[i].low;
      const prevClose = data[i - 1].close;
      
      const tr = Math.max(
        high - low,
        Math.abs(high - prevClose),
        Math.abs(low - prevClose)
      );
      trueRanges.push(tr);
    }
    
    const atr = trueRanges.slice(-period).reduce((sum, tr) => sum + tr, 0) / period;
    return atr;
  }

  /**
   * Рассчитать Sharpe Ratio
   */
  calculateSharpeRatio(equityCurve) {
    if (equityCurve.length < 2) return 0;
    
    const returns = [];
    for (let i = 1; i < equityCurve.length; i++) {
      const returnRate = (equityCurve[i].capital - equityCurve[i - 1].capital) / equityCurve[i - 1].capital;
      returns.push(returnRate);
    }
    
    const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const variance = returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length;
    const stdDev = Math.sqrt(variance);
    
    return stdDev > 0 ? avgReturn / stdDev : 0;
  }

  /**
   * Простые технические индикаторы для бэктестинга
   */
  calculateSimpleIndicators(data) {
    if (data.length < 14) {
      return {
        rsi: 50,
        macd: 0,
        stochastic: 50,
        bollinger_position: 'middle'
      };
    }

    // RSI
    const rsi = this.calculateSimpleRSI(data, 14);
    
    // MACD
    const macd = this.calculateSimpleMACD(data);
    
    // Stochastic
    const stochastic = this.calculateSimpleStochastic(data, 14);
    
    // Bollinger Bands position
    const bollingerPosition = this.calculateBollingerPosition(data, 20, 2);

    return {
      rsi: rsi || 50,
      macd: macd || 0,
      stochastic: stochastic || 50,
      bollinger_position: bollingerPosition || 'middle'
    };
  }

  /**
   * Простой RSI
   */
  calculateSimpleRSI(data, period = 14) {
    if (data.length < period + 1) return 50;

    let gains = 0;
    let losses = 0;

    for (let i = data.length - period; i < data.length; i++) {
      const change = data[i].close - data[i - 1].close;
      if (change > 0) {
        gains += change;
      } else {
        losses += Math.abs(change);
      }
    }

    const avgGain = gains / period;
    const avgLoss = losses / period;

    if (avgLoss === 0) return 100;
    if (avgGain === 0) return 0;

    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  /**
   * Простой MACD
   */
  calculateSimpleMACD(data) {
    if (data.length < 26) return 0;

    const ema12 = this.calculateEMA(data, 12);
    const ema26 = this.calculateEMA(data, 26);
    
    return ema12 - ema26;
  }

  /**
   * Простой Stochastic
   */
  calculateSimpleStochastic(data, period = 14) {
    if (data.length < period) return 50;

    const recentData = data.slice(-period);
    const highestHigh = Math.max(...recentData.map(d => d.high));
    const lowestLow = Math.min(...recentData.map(d => d.low));
    const currentClose = data[data.length - 1].close;

    if (highestHigh === lowestLow) return 50;

    return ((currentClose - lowestLow) / (highestHigh - lowestLow)) * 100;
  }

  /**
   * Bollinger Bands position
   */
  calculateBollingerPosition(data, period = 20, multiplier = 2) {
    if (data.length < period) return 'middle';

    const sma = this.calculateSMA(data, period);
    const recentData = data.slice(-period);
    const variance = recentData.reduce((sum, d) => sum + Math.pow(d.close - sma, 2), 0) / period;
    const stdDev = Math.sqrt(variance);

    const upperBand = sma + (stdDev * multiplier);
    const lowerBand = sma - (stdDev * multiplier);
    const currentPrice = data[data.length - 1].close;

    if (currentPrice > upperBand) return 'upper';
    if (currentPrice < lowerBand) return 'lower';
    return 'middle';
  }

  /**
   * Простая скользящая средняя
   */
  calculateSMA(data, period) {
    if (data.length < period) return data[data.length - 1].close;
    
    const recentData = data.slice(-period);
    return recentData.reduce((sum, d) => sum + d.close, 0) / period;
  }

  /**
   * Экспоненциальная скользящая средняя
   */
  calculateEMA(data, period) {
    if (data.length < period) return data[data.length - 1].close;

    const multiplier = 2 / (period + 1);
    let ema = data[data.length - period].close;

    for (let i = data.length - period + 1; i < data.length; i++) {
      ema = (data[i].close * multiplier) + (ema * (1 - multiplier));
    }

    return ema;
  }

  /**
   * Сохранить результаты бэктеста в базу данных
   */
  async saveBacktestResults(results) {
    try {
      const query = `
        INSERT INTO backtest_results (
          symbol, timeframe, start_date, end_date, initial_capital, final_capital,
          total_trades, winning_trades, losing_trades, total_profit, max_drawdown,
          win_rate, profit_factor, sharpe_ratio, trades_data, equity_curve,
          created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW())
        RETURNING id
      `;
      
      const values = [
        results.symbol,
        results.timeframe,
        results.startDate,
        results.endDate,
        results.initialCapital,
        results.finalCapital,
        results.totalTrades,
        results.winningTrades,
        results.losingTrades,
        results.totalProfit,
        results.maxDrawdown,
        results.winRate,
        results.profitFactor,
        results.sharpeRatio,
        JSON.stringify(results.trades),
        JSON.stringify(results.equityCurve)
      ];
      
      const result = await db.query(query, values);
      logger.info(`Backtest results saved with ID: ${result.rows[0].id}`);
      return result.rows[0].id;
      
    } catch (error) {
      logger.error('Failed to save backtest results:', error);
      throw error;
    }
  }

  /**
   * Получить результаты бэктестов
   */
  async getBacktestResults(limit = 50) {
    try {
      const query = `
        SELECT * FROM backtest_results 
        ORDER BY created_at DESC 
        LIMIT $1
      `;
      
      const result = await db.query(query, [limit]);
      return result.rows;
      
    } catch (error) {
      logger.error('Failed to get backtest results:', error);
      throw error;
    }
  }
}

module.exports = new BacktestEngine();
