const logger = require('../utils/logger');
const db = require('../database/connection');
const fibonacciModule = require('./fibonacciModule');
const smartMoneyModule = require('./smartMoneyModule');

class FuturesSignalGenerator {
    constructor() {
        // Более строгие параметры для фьючерсной торговли
        this.minConfluence = 0.85; // Минимальный confluence для фьючерсов
        this.strongConfluence = 0.95; // Сильный confluence для фьючерсов
        this.riskRewardRatio = parseFloat(process.env.FUTURES_RISK_REWARD_RATIO) || 3.0; // 1:3 для фьючерсов
        this.maxStopLoss = parseFloat(process.env.FUTURES_MAX_STOP_LOSS) || 0.02; // 2% max stop loss для фьючерсов
        this.signalExpiry = 2 * 60 * 60 * 1000; // 2 часа для фьючерсов
        this.leverage = parseInt(process.env.FUTURES_LEVERAGE) || 10;
        
        // Специфичные для фьючерсов параметры
        this.volumeThreshold = 1.5; // Минимальный объем для фьючерсов
        this.trendConfirmation = true; // Требуем подтверждение тренда
        this.supportResistanceLevels = true; // Используем уровни поддержки/сопротивления
    }

    /**
     * Приоритизирует сигналы и разрешает конфликты
     */
    async prioritizeSignals(signals, symbol, currentTimeframe) {
        if (signals.length === 0) return signals;

        // Получаем существующие активные сигналы для этого символа
        const existingSignals = await this.getActiveFuturesSignals(symbol);
        
        // Приоритет таймфреймов (больше = выше приоритет)
        const timeframePriority = {
            '1d': 3,
            '4h': 2,
            '1h': 1
        };

        // Проверяем конфликты с существующими сигналами
        const conflictingSignals = this.findConflictingSignals(signals, existingSignals);
        
        if (conflictingSignals.length > 0) {
            logger.info(`Found ${conflictingSignals.length} conflicting signals for ${symbol}`);
            
            // Деактивируем конфликтующие сигналы
            await this.deactivateConflictingSignals(conflictingSignals);
        }

        // Группируем новые сигналы по типу
        const buySignals = signals.filter(s => s.signal_type === 'BUY');
        const sellSignals = signals.filter(s => s.signal_type === 'SELL');

        // Если есть конфликтующие новые сигналы (BUY и SELL)
        if (buySignals.length > 0 && sellSignals.length > 0) {
            logger.info(`Conflicting BUY/SELL signals for ${symbol} ${currentTimeframe}`);
            
            // Выбираем сигнал с более высоким confluence
            const bestBuy = buySignals.reduce((best, current) => 
                current.confluence_score > best.confluence_score ? current : best
            );
            const bestSell = sellSignals.reduce((best, current) => 
                current.confluence_score > best.confluence_score ? current : best
            );

            // Если confluence примерно одинаковый, приоритет у более длинного таймфрейма
            if (Math.abs(bestBuy.confluence_score - bestSell.confluence_score) < 0.1) {
                const currentPriority = timeframePriority[currentTimeframe] || 0;
                
                // Проверяем приоритет существующих сигналов
                const existingBuy = existingSignals.find(s => s.signal_type === 'BUY');
                const existingSell = existingSignals.find(s => s.signal_type === 'SELL');
                
                if (existingBuy && existingSell) {
                    const existingBuyPriority = timeframePriority[existingBuy.timeframe] || 0;
                    const existingSellPriority = timeframePriority[existingSell.timeframe] || 0;
                    
                    // Если существующий сигнал имеет более высокий приоритет, не создаем новый
                    if (existingBuyPriority >= currentPriority) {
                        logger.info(`Existing BUY signal has higher priority for ${symbol}`);
                        return [];
                    }
                    if (existingSellPriority >= currentPriority) {
                        logger.info(`Existing SELL signal has higher priority for ${symbol}`);
                        return [];
                    }
                }
                
                // Выбираем по приоритету таймфрейма
                return currentPriority >= 2 ? [bestBuy] : [bestSell];
            }

            // Иначе выбираем по confluence
            return bestBuy.confluence_score > bestSell.confluence_score ? [bestBuy] : [bestSell];
        }

        // Если нет конфликтов, возвращаем все сигналы
        return signals;
    }

    /**
     * Находит конфликтующие сигналы
     */
    findConflictingSignals(newSignals, existingSignals) {
        const conflicts = [];
        
        for (const newSignal of newSignals) {
            for (const existingSignal of existingSignals) {
                // Проверяем конфликт по типу сигнала
                if (newSignal.signal_type !== existingSignal.signal_type) {
                    // Проверяем, что сигналы не слишком старые (в пределах 24 часов)
                    const timeDiff = Math.abs(new Date(newSignal.timestamp) - new Date(existingSignal.timestamp));
                    const maxConflictTime = 24 * 60 * 60 * 1000; // 24 часа
                    
                    if (timeDiff < maxConflictTime) {
                        conflicts.push(existingSignal);
                    }
                }
            }
        }
        
        return conflicts;
    }

    /**
     * Деактивирует конфликтующие сигналы
     */
    async deactivateConflictingSignals(conflictingSignals) {
        try {
            const signalIds = conflictingSignals.map(s => s.id);
            if (signalIds.length === 0) return;
            
            const query = `
                UPDATE trading_signals 
                SET is_active = false
                WHERE id = ANY($1)
            `;
            
            await db.query(query, [signalIds]);
            logger.info(`Deactivated ${signalIds.length} conflicting signals`);
        } catch (error) {
            logger.error('Failed to deactivate conflicting signals:', error);
        }
    }

    /**
     * Получает активные фьючерсные сигналы для символа
     */
    async getActiveFuturesSignals(symbol) {
        try {
            const query = `
                SELECT ts.*, s.symbol 
                FROM trading_signals ts
                JOIN symbols s ON ts.symbol_id = s.id
                WHERE s.symbol = $1 AND ts.is_active = true
                ORDER BY ts.timestamp DESC
            `;
            
            const result = await db.query(query, [symbol]);
            return result.rows;
        } catch (error) {
            logger.error('Failed to get active futures signals:', error);
            return [];
        }
    }

    /**
     * Получает адаптивные параметры для разных таймфреймов
     */
    getTimeframeParams(timeframe) {
        const params = {
            '1h': {
                minConfluence: 0.75,
                strongConfluence: 0.90,
                riskRewardRatio: 2.0,
                maxStopLoss: 0.015, // 1.5%
                emaPeriods: { short: 12, long: 26 },
                volumeThreshold: 1.3,
                trendConfirmation: true
            },
            '4h': {
                minConfluence: 0.80,
                strongConfluence: 0.92,
                riskRewardRatio: 2.5,
                maxStopLoss: 0.020, // 2%
                emaPeriods: { short: 20, long: 50 },
                volumeThreshold: 1.5,
                trendConfirmation: true
            },
            '1d': {
                minConfluence: 0.85,
                strongConfluence: 0.95,
                riskRewardRatio: 3.0,
                maxStopLoss: 0.025, // 2.5%
                emaPeriods: { short: 20, long: 50 },
                volumeThreshold: 1.8,
                trendConfirmation: true
            }
        };
        
        return params[timeframe] || params['4h']; // По умолчанию 4h
    }

    /**
     * Генерирует сигналы для фьючерсной торговли
     */
    async generateFuturesSignals(symbol, timeframe) {
        try {
            logger.info(`Generating futures signals for ${symbol} ${timeframe}`);

            // Адаптивные параметры для разных таймфреймов
            const timeframeParams = this.getTimeframeParams(timeframe);

            // Проверяем недавние сигналы
            const recentSignals = await this.getRecentFuturesSignals(symbol, timeframe, 30); // 30 минут
            if (recentSignals.length > 0) {
                logger.info(`Skipping futures signal generation for ${symbol} ${timeframe} - recent signal exists`);
                return [];
            }

            // Получаем данные для анализа
            const analysisData = await this.getAnalysisData(symbol, timeframe);
            if (!analysisData) {
                logger.warn(`No analysis data available for ${symbol} ${timeframe}`);
                return [];
            }

            const signals = [];

            // 1. Анализ тренда
            const trendAnalysis = await this.analyzeTrend(analysisData, timeframeParams);
            
            // 2. Анализ объемов
            const volumeAnalysis = await this.analyzeVolume(analysisData, timeframeParams);
            
            // 3. Анализ уровней поддержки/сопротивления
            const supportResistanceAnalysis = await this.analyzeSupportResistance(analysisData);
            
            // 4. Анализ Smart Money
            const smartMoneyAnalysis = await this.analyzeSmartMoney(analysisData);
            
            // 5. Анализ волатильности
            const volatilityAnalysis = await this.analyzeVolatility(analysisData);

            // 6. Дополнительные технические индикаторы
            const technicalAnalysis = await this.analyzeTechnicalIndicators(analysisData, timeframeParams);

            // 7. Анализ рыночной структуры
            const marketStructureAnalysis = await this.analyzeMarketStructure(analysisData);

            // 8. Анализ настроений рынка
            const sentimentAnalysis = await this.analyzeMarketSentiment(analysisData);

            // Генерируем BUY сигналы
            const buySignals = await this.generateBuySignals(symbol, timeframe, {
                trendAnalysis,
                volumeAnalysis,
                supportResistanceAnalysis,
                smartMoneyAnalysis,
                volatilityAnalysis,
                technicalAnalysis,
                marketStructureAnalysis,
                sentimentAnalysis,
                analysisData,
                timeframeParams
            });

            // Генерируем SELL сигналы
            const sellSignals = await this.generateSellSignals(symbol, timeframe, {
                trendAnalysis,
                volumeAnalysis,
                supportResistanceAnalysis,
                smartMoneyAnalysis,
                volatilityAnalysis,
                technicalAnalysis,
                marketStructureAnalysis,
                sentimentAnalysis,
                analysisData,
                timeframeParams
            });

            signals.push(...buySignals, ...sellSignals);

            // Проверяем конфликты и приоритизируем сигналы
            const prioritizedSignals = await this.prioritizeSignals(signals, symbol, timeframe);

            // Сохраняем только приоритетные сигналы
            for (const signal of prioritizedSignals) {
                await this.saveFuturesSignal(signal);
            }

            logger.info(`Generated ${signals.length} futures signals for ${symbol} ${timeframe}`);
            return signals;

        } catch (error) {
            logger.error(`Futures signal generation failed for ${symbol}:`, error);
            throw error;
        }
    }

    /**
     * Анализ тренда для фьючерсов
     */
    async analyzeTrend(analysisData, timeframeParams) {
        const { ohlcvData } = analysisData;
        const prices = ohlcvData.map(candle => parseFloat(candle.close));
        
        // Адаптивные EMA периоды для разных таймфреймов
        const shortPeriod = timeframeParams.emaPeriods.short;
        const longPeriod = timeframeParams.emaPeriods.long;
        
        // EMA для определения тренда
        const emaShort = this.calculateEMA(prices, shortPeriod);
        const emaLong = this.calculateEMA(prices, longPeriod);
        
        const currentPrice = prices[prices.length - 1];
        const currentEmaShort = emaShort[emaShort.length - 1];
        const currentEmaLong = emaLong[emaLong.length - 1];
        
        // Определяем силу тренда
        const trendStrength = Math.abs(currentEmaShort - currentEmaLong) / currentPrice;
        const isUptrend = currentEmaShort > currentEmaLong && currentPrice > currentEmaShort;
        const isDowntrend = currentEmaShort < currentEmaLong && currentPrice < currentEmaShort;
        
        return {
            isUptrend,
            isDowntrend,
            trendStrength,
            emaShort: currentEmaShort,
            emaLong: currentEmaLong,
            price: currentPrice,
            timeframe: timeframeParams
        };
    }

    /**
     * Анализ объемов для фьючерсов
     */
    async analyzeVolume(analysisData, timeframeParams) {
        const { ohlcvData } = analysisData;
        const volumes = ohlcvData.map(candle => parseFloat(candle.volume));
        const avgVolume = volumes.reduce((sum, vol) => sum + vol, 0) / volumes.length;
        
        const currentVolume = volumes[volumes.length - 1];
        const volumeRatio = currentVolume / avgVolume;
        
        // Анализ накопления/распределения
        const accumulation = this.calculateAccumulation(ohlcvData);
        
        return {
            volumeRatio,
            isHighVolume: volumeRatio > timeframeParams.volumeThreshold,
            accumulation,
            currentVolume,
            avgVolume,
            timeframe: timeframeParams
        };
    }

    /**
     * Анализ уровней поддержки/сопротивления
     */
    async analyzeSupportResistance(analysisData) {
        const { ohlcvData } = analysisData;
        const highs = ohlcvData.map(candle => parseFloat(candle.high));
        const lows = ohlcvData.map(candle => parseFloat(candle.low));
        const closes = ohlcvData.map(candle => parseFloat(candle.close));
        
        const currentPrice = closes[closes.length - 1];
        
        // Находим ключевые уровни
        const resistanceLevels = this.findResistanceLevels(highs);
        const supportLevels = this.findSupportLevels(lows);
        
        // Определяем ближайшие уровни
        const nearestResistance = this.findNearestLevel(currentPrice, resistanceLevels, 'above');
        const nearestSupport = this.findNearestLevel(currentPrice, supportLevels, 'below');
        
        return {
            resistanceLevels,
            supportLevels,
            nearestResistance,
            nearestSupport,
            currentPrice
        };
    }

    /**
     * Анализ Smart Money для фьючерсов
     */
    async analyzeSmartMoney(analysisData) {
        const { smartMoneyData } = analysisData;
        if (!smartMoneyData || smartMoneyData.length === 0) {
            return { score: 0, confidence: 0 };
        }
        
        const latest = smartMoneyData[smartMoneyData.length - 1];
        const currentPrice = parseFloat(latest.current_price);
        const smartMoneyPrice = parseFloat(latest.smart_money_price);
        const volumeRatio = parseFloat(latest.volume_ratio);
        const accumulationScore = parseFloat(latest.accumulation_score);
        
        // Smart Money анализ для фьючерсов
        const priceAboveSmartMoney = currentPrice > smartMoneyPrice;
        const strongVolume = volumeRatio > 1.5;
        const accumulation = accumulationScore > 0.3;
        
        const score = (priceAboveSmartMoney ? 0.3 : 0) + 
                     (strongVolume ? 0.3 : 0) + 
                     (accumulation ? 0.4 : 0);
        
        return {
            score,
            confidence: Math.min(score * 2, 1),
            priceAboveSmartMoney,
            strongVolume,
            accumulation,
            currentPrice,
            smartMoneyPrice
        };
    }

    /**
     * Анализ волатильности для фьючерсов
     */
    async analyzeVolatility(analysisData) {
        const { ohlcvData } = analysisData;
        const closes = ohlcvData.map(candle => parseFloat(candle.close));
        
        // ATR для измерения волатильности
        const atr = this.calculateATR(ohlcvData, 14);
        const currentATR = atr[atr.length - 1];
        const avgATR = atr.reduce((sum, val) => sum + val, 0) / atr.length;
        
        const volatilityRatio = currentATR / avgATR;
        const isHighVolatility = volatilityRatio > 1.2;
        
        return {
            atr: currentATR,
            volatilityRatio,
            isHighVolatility,
            avgATR
        };
    }

    /**
     * Генерация BUY сигналов для фьючерсов
     */
    async generateBuySignals(symbol, timeframe, analysis) {
        const signals = [];
        const {
            trendAnalysis,
            volumeAnalysis,
            supportResistanceAnalysis,
            smartMoneyAnalysis,
            volatilityAnalysis,
            technicalAnalysis,
            marketStructureAnalysis,
            sentimentAnalysis,
            analysisData,
            timeframeParams
        } = analysis;

        // Расширенные условия для BUY сигнала
        const conditions = {
            // Основные условия
            uptrend: trendAnalysis.isUptrend && trendAnalysis.trendStrength > 0.01,
            volume: volumeAnalysis.isHighVolume,
            support: supportResistanceAnalysis.nearestSupport && 
                    supportResistanceAnalysis.currentPrice > supportResistanceAnalysis.nearestSupport * 1.001,
            smartMoney: smartMoneyAnalysis.score > 0.6,
            volatility: volatilityAnalysis.isHighVolatility,
            
            // Технические индикаторы
            rsi: technicalAnalysis.rsi.isOversold || (technicalAnalysis.rsi.isNeutral && technicalAnalysis.rsi.value < 50),
            macd: technicalAnalysis.macd.isBullish,
            bollinger: technicalAnalysis.bollinger.isBelowLower || technicalAnalysis.bollinger.isInMiddle,
            stochastic: technicalAnalysis.stochastic.isOversold || technicalAnalysis.stochastic.k < 50,
            
            // Рыночная структура
            marketStructure: marketStructureAnalysis.trendStructure === 'UPTREND' || marketStructureAnalysis.marketPhase === 'ACCUMULATION',
            higherHigh: marketStructureAnalysis.isHigherHigh,
            
            // Настроения
            sentiment: sentimentAnalysis.sentiment === 'BULLISH' || sentimentAnalysis.sentiment === 'VERY_BULLISH'
        };

        // Рассчитываем расширенный confluence score
        const confluenceScore = this.calculateExtendedConfluenceScore(conditions);
        
        // Дополнительная проверка качества сигнала
        const signalQuality = this.assessSignalQuality(analysis, 'BUY');
        
        if (confluenceScore >= timeframeParams.minConfluence && signalQuality.score >= 0.7) {
            const signal = await this.createEnhancedFuturesSignal({
                symbol,
                timeframe,
                signalType: 'BUY',
                analysisData,
                analysis,
                confluenceScore,
                signalQuality,
                timeframeParams
            });
            
            if (signal) {
                signals.push(signal);
            }
        }

        return signals;
    }

    /**
     * Генерация SELL сигналов для фьючерсов
     */
    async generateSellSignals(symbol, timeframe, analysis) {
        const signals = [];
        const {
            trendAnalysis,
            volumeAnalysis,
            supportResistanceAnalysis,
            smartMoneyAnalysis,
            volatilityAnalysis,
            technicalAnalysis,
            marketStructureAnalysis,
            sentimentAnalysis,
            analysisData,
            timeframeParams
        } = analysis;

        // Расширенные условия для SELL сигнала
        const conditions = {
            // Основные условия
            downtrend: trendAnalysis.isDowntrend && trendAnalysis.trendStrength > 0.01,
            volume: volumeAnalysis.isHighVolume,
            resistance: supportResistanceAnalysis.nearestResistance && 
                       supportResistanceAnalysis.currentPrice < supportResistanceAnalysis.nearestResistance * 0.999,
            smartMoney: smartMoneyAnalysis.score < 0.4, // Обратная логика для SELL
            volatility: volatilityAnalysis.isHighVolatility,
            
            // Технические индикаторы
            rsi: technicalAnalysis.rsi.isOverbought || (technicalAnalysis.rsi.isNeutral && technicalAnalysis.rsi.value > 50),
            macd: technicalAnalysis.macd.isBearish,
            bollinger: technicalAnalysis.bollinger.isAboveUpper || technicalAnalysis.bollinger.isInMiddle,
            stochastic: technicalAnalysis.stochastic.isOverbought || technicalAnalysis.stochastic.k > 50,
            
            // Рыночная структура
            marketStructure: marketStructureAnalysis.trendStructure === 'DOWNTREND' || marketStructureAnalysis.marketPhase === 'DISTRIBUTION',
            lowerLow: marketStructureAnalysis.isLowerLow,
            
            // Настроения
            sentiment: sentimentAnalysis.sentiment === 'BEARISH' || sentimentAnalysis.sentiment === 'VERY_BEARISH'
        };

        // Рассчитываем расширенный confluence score
        const confluenceScore = this.calculateExtendedConfluenceScore(conditions);
        
        // Дополнительная проверка качества сигнала
        const signalQuality = this.assessSignalQuality(analysis, 'SELL');
        
        if (confluenceScore >= timeframeParams.minConfluence && signalQuality.score >= 0.7) {
            const signal = await this.createEnhancedFuturesSignal({
                symbol,
                timeframe,
                signalType: 'SELL',
                analysisData,
                analysis,
                confluenceScore,
                signalQuality,
                timeframeParams
            });
            
            if (signal) {
                signals.push(signal);
            }
        }

        return signals;
    }

    /**
     * Создание фьючерсного сигнала
     */
    async createFuturesSignal({ symbol, timeframe, signalType, analysisData, analysis, confluenceScore, timeframeParams }) {
        try {
            const currentPrice = analysis.trendAnalysis.price;
            const stopLoss = this.calculateStopLoss(currentPrice, signalType, timeframeParams);
            const takeProfit = this.calculateTakeProfit(currentPrice, signalType, stopLoss, timeframeParams);
            
            // Проверяем risk/reward ratio
            const riskReward = Math.abs(takeProfit - currentPrice) / Math.abs(currentPrice - stopLoss);
            if (riskReward < timeframeParams.riskRewardRatio) {
                return null;
            }

            // Определяем силу сигнала
            let signalStrength = 'WEAK';
            if (confluenceScore >= timeframeParams.strongConfluence) {
                signalStrength = 'STRONG';
            } else if (confluenceScore >= timeframeParams.minConfluence + 0.05) {
                signalStrength = 'MEDIUM';
            }

            // Получаем symbol_id
            const symbolResult = await db.query('SELECT id FROM symbols WHERE symbol = $1', [symbol]);
            if (symbolResult.rows.length === 0) {
                return null;
            }
            const symbolId = symbolResult.rows[0].id;

            return {
                symbol_id: symbolId,
                symbol,
                timeframe,
                signal_type: signalType,
                signal_strength: signalStrength,
                price: currentPrice,
                stop_loss: stopLoss,
                take_profit: takeProfit,
                confluence_score: confluenceScore,
                risk_reward_ratio: riskReward,
                leverage: this.leverage,
                is_futures: true,
                timestamp: new Date(),
                is_active: true
            };

        } catch (error) {
            logger.error('Failed to create futures signal:', error);
            return null;
        }
    }

    /**
     * Сохранение фьючерсного сигнала
     */
    async saveFuturesSignal(signal) {
        try {
            const query = `
                INSERT INTO trading_signals (
                    symbol_id, timeframe, signal_type, signal_strength, price,
                    stop_loss, take_profit, confluence_score, risk_reward_ratio,
                    timestamp, is_active, created_at, forecast, signal_quality,
                    technical_indicators, market_structure, sentiment, risk_metrics
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), $12, $13, $14, $15, $16, $17)
                RETURNING id
            `;
            
            const values = [
                signal.symbol_id,
                signal.timeframe,
                signal.signal_type,
                signal.signal_strength,
                signal.price,
                signal.stop_loss,
                signal.take_profit,
                signal.confluence_score,
                signal.risk_reward_ratio,
                signal.timestamp,
                signal.is_active,
                JSON.stringify(signal.forecast || {}),
                JSON.stringify(signal.signal_quality || {}),
                JSON.stringify(signal.technical_indicators || {}),
                JSON.stringify(signal.market_structure || {}),
                JSON.stringify(signal.sentiment || {}),
                JSON.stringify(signal.risk_metrics || {})
            ];
            
            const result = await db.query(query, values);
            logger.info(`Enhanced futures signal saved: ${signal.symbol} ${signal.signal_type} ${signal.signal_strength} - ${signal.forecast?.direction} (${signal.forecast?.confidence}%)`);
            return result.rows[0].id;
            
        } catch (error) {
            logger.error('Failed to save enhanced futures signal:', error);
            throw error;
        }
    }

    /**
     * Получение данных для анализа
     */
    async getAnalysisData(symbol, timeframe) {
        try {
            // Получаем symbol_id
            const symbolResult = await db.query('SELECT id FROM symbols WHERE symbol = $1', [symbol]);
            if (symbolResult.rows.length === 0) {
                return null;
            }
            const symbolId = symbolResult.rows[0].id;

            // Получаем OHLCV данные
            const ohlcvResult = await db.query(`
                SELECT * FROM ohlcv_data 
                WHERE symbol_id = $1 AND timeframe = $2 
                ORDER BY timestamp DESC LIMIT 100
            `, [symbolId, timeframe]);
            
            if (ohlcvResult.rows.length === 0) {
                return null;
            }

            // Получаем Smart Money данные
            const smartMoneyResult = await db.query(`
                SELECT * FROM smart_money_analysis 
                WHERE symbol_id = $1 AND timeframe = $2 
                ORDER BY timestamp DESC LIMIT 20
            `, [symbolId, timeframe]);

            return {
                ohlcvData: ohlcvResult.rows.reverse(), // Обращаем для правильного порядка
                smartMoneyData: smartMoneyResult.rows.reverse(),
                symbolId
            };

        } catch (error) {
            logger.error('Failed to get analysis data:', error);
            return null;
        }
    }

    /**
     * Получение недавних фьючерсных сигналов
     */
    async getRecentFuturesSignals(symbol, timeframe, minutes = 30) {
        try {
            const cutoffTime = new Date(Date.now() - (minutes * 60 * 1000));
            
            const query = `
                SELECT * FROM trading_signals ts
                JOIN symbols s ON ts.symbol_id = s.id
                WHERE s.symbol = $1 AND ts.timeframe = $2 
                AND ts.timestamp > $3 AND ts.is_active = true
                ORDER BY ts.timestamp DESC
            `;
            
            const result = await db.query(query, [symbol, timeframe, cutoffTime]);
            return result.rows;
            
        } catch (error) {
            logger.error('Failed to get recent futures signals:', error);
            return [];
        }
    }

    /**
     * Расчет confluence score
     */
    calculateConfluenceScore(conditions) {
        const weights = {
            uptrend: 0.25,
            downtrend: 0.25,
            volume: 0.2,
            support: 0.15,
            resistance: 0.15,
            smartMoney: 0.2,
            volatility: 0.1
        };

        let score = 0;
        let totalWeight = 0;

        for (const [condition, value] of Object.entries(conditions)) {
            if (weights[condition]) {
                score += value ? weights[condition] : 0;
                totalWeight += weights[condition];
            }
        }

        return totalWeight > 0 ? score / totalWeight : 0;
    }

    /**
     * Расчет стоп-лосса для фьючерсов
     */
    calculateStopLoss(price, signalType, timeframeParams) {
        const stopLossPercent = timeframeParams.maxStopLoss;
        if (signalType === 'BUY') {
            return price * (1 - stopLossPercent);
        } else {
            return price * (1 + stopLossPercent);
        }
    }

    /**
     * Расчет тейк-профита для фьючерсов
     */
    calculateTakeProfit(price, signalType, stopLoss, timeframeParams) {
        const risk = Math.abs(price - stopLoss);
        const targetReward = risk * timeframeParams.riskRewardRatio;
        
        if (signalType === 'BUY') {
            return price + targetReward;
        } else {
            return price - targetReward;
        }
    }

    // Вспомогательные методы для технического анализа
    calculateEMA(prices, period) {
        const ema = [];
        const multiplier = 2 / (period + 1);
        
        ema[0] = prices[0];
        for (let i = 1; i < prices.length; i++) {
            ema[i] = (prices[i] * multiplier) + (ema[i - 1] * (1 - multiplier));
        }
        
        return ema;
    }

    calculateATR(ohlcvData, period) {
        const atr = [];
        const trueRanges = [];
        
        for (let i = 1; i < ohlcvData.length; i++) {
            const high = parseFloat(ohlcvData[i].high);
            const low = parseFloat(ohlcvData[i].low);
            const prevClose = parseFloat(ohlcvData[i - 1].close);
            
            const tr = Math.max(
                high - low,
                Math.abs(high - prevClose),
                Math.abs(low - prevClose)
            );
            trueRanges.push(tr);
        }
        
        // Первое значение ATR - простое среднее
        let sum = 0;
        for (let i = 0; i < period && i < trueRanges.length; i++) {
            sum += trueRanges[i];
        }
        atr[0] = sum / Math.min(period, trueRanges.length);
        
        // Остальные значения ATR - экспоненциальное сглаживание
        for (let i = 1; i < trueRanges.length; i++) {
            atr[i] = (atr[i - 1] * (period - 1) + trueRanges[i]) / period;
        }
        
        return atr;
    }

    calculateAccumulation(ohlcvData) {
        let accumulation = 0;
        
        for (const candle of ohlcvData) {
            const close = parseFloat(candle.close);
            const open = parseFloat(candle.open);
            const volume = parseFloat(candle.volume);
            
            if (close > open) {
                accumulation += volume;
            } else if (close < open) {
                accumulation -= volume;
            }
        }
        
        return accumulation;
    }

    findResistanceLevels(highs) {
        const levels = [];
        const sortedHighs = [...highs].sort((a, b) => b - a);
        
        for (let i = 0; i < Math.min(5, sortedHighs.length); i++) {
            levels.push(sortedHighs[i]);
        }
        
        return levels;
    }

    findSupportLevels(lows) {
        const levels = [];
        const sortedLows = [...lows].sort((a, b) => a - b);
        
        for (let i = 0; i < Math.min(5, sortedLows.length); i++) {
            levels.push(sortedLows[i]);
        }
        
        return levels;
    }

    findNearestLevel(price, levels, direction) {
        if (direction === 'above') {
            return levels.find(level => level > price) || null;
        } else {
            return levels.find(level => level < price) || null;
        }
    }

    /**
     * Анализ дополнительных технических индикаторов
     */
    async analyzeTechnicalIndicators(analysisData, timeframeParams) {
        const { ohlcvData } = analysisData;
        const closes = ohlcvData.map(candle => parseFloat(candle.close));
        const highs = ohlcvData.map(candle => parseFloat(candle.high));
        const lows = ohlcvData.map(candle => parseFloat(candle.low));
        const volumes = ohlcvData.map(candle => parseFloat(candle.volume));

        // RSI анализ
        const rsi = this.calculateRSI(closes, 14);
        const currentRSI = rsi[rsi.length - 1];
        
        // MACD анализ
        const macd = this.calculateMACD(closes, 12, 26, 9);
        const currentMACD = macd[macd.length - 1];
        
        // Bollinger Bands
        const bb = this.calculateBollingerBands(closes, 20, 2);
        const currentBB = bb[bb.length - 1];
        
        // Stochastic Oscillator
        const stoch = this.calculateStochastic(highs, lows, closes, 14, 3);
        const currentStoch = stoch[stoch.length - 1];

        return {
            rsi: {
                value: currentRSI,
                isOverbought: currentRSI > 70,
                isOversold: currentRSI < 30,
                isNeutral: currentRSI >= 30 && currentRSI <= 70
            },
            macd: {
                macd: currentMACD.macd,
                signal: currentMACD.signal,
                histogram: currentMACD.histogram,
                isBullish: currentMACD.macd > currentMACD.signal,
                isBearish: currentMACD.macd < currentMACD.signal
            },
            bollinger: {
                upper: currentBB.upper,
                middle: currentBB.middle,
                lower: currentBB.lower,
                price: closes[closes.length - 1],
                isAboveUpper: closes[closes.length - 1] > currentBB.upper,
                isBelowLower: closes[closes.length - 1] < currentBB.lower,
                isInMiddle: closes[closes.length - 1] >= currentBB.lower && closes[closes.length - 1] <= currentBB.upper
            },
            stochastic: {
                k: currentStoch.k,
                d: currentStoch.d,
                isOverbought: currentStoch.k > 80,
                isOversold: currentStoch.k < 20
            }
        };
    }

    /**
     * Анализ рыночной структуры
     */
    async analyzeMarketStructure(analysisData) {
        const { ohlcvData } = analysisData;
        const highs = ohlcvData.map(candle => parseFloat(candle.high));
        const lows = ohlcvData.map(candle => parseFloat(candle.low));
        const closes = ohlcvData.map(candle => parseFloat(candle.close));

        // Определяем Higher Highs / Lower Lows
        const recentHighs = highs.slice(-20);
        const recentLows = lows.slice(-20);
        
        const isHigherHigh = this.isHigherHigh(recentHighs);
        const isLowerLow = this.isLowerLow(recentLows);
        
        // Анализ структуры тренда
        const trendStructure = this.analyzeTrendStructure(highs, lows, closes);
        
        // Определение ключевых уровней
        const keyLevels = this.findKeyLevels(highs, lows, closes);

        return {
            isHigherHigh,
            isLowerLow,
            trendStructure,
            keyLevels,
            marketPhase: this.determineMarketPhase(trendStructure, isHigherHigh, isLowerLow)
        };
    }

    /**
     * Анализ настроений рынка
     */
    async analyzeMarketSentiment(analysisData) {
        const { ohlcvData } = analysisData;
        const closes = ohlcvData.map(candle => parseFloat(candle.close));
        const volumes = ohlcvData.map(candle => parseFloat(candle.volume));

        // Анализ силы тренда
        const trendStrength = this.calculateTrendStrength(closes);
        
        // Анализ накопления/распределения
        const accumulationDistribution = this.calculateAccumulationDistribution(ohlcvData);
        
        // Анализ волатильности
        const volatility = this.calculateVolatility(closes);
        
        // Общий индекс настроений
        const sentimentScore = this.calculateSentimentScore({
            trendStrength,
            accumulationDistribution,
            volatility
        });

        return {
            trendStrength,
            accumulationDistribution,
            volatility,
            sentimentScore,
            sentiment: this.getSentimentLabel(sentimentScore)
        };
    }

    /**
     * Расчет RSI
     */
    calculateRSI(prices, period = 14) {
        const rsi = [];
        let gains = 0;
        let losses = 0;

        for (let i = 1; i < prices.length; i++) {
            const change = prices[i] - prices[i - 1];
            if (change > 0) {
                gains += change;
            } else {
                losses += Math.abs(change);
            }

            if (i >= period) {
                const avgGain = gains / period;
                const avgLoss = losses / period;
                const rs = avgGain / avgLoss;
                const rsiValue = 100 - (100 / (1 + rs));
                rsi.push(rsiValue);

                // Сдвигаем окно
                const oldChange = prices[i - period + 1] - prices[i - period];
                if (oldChange > 0) {
                    gains -= oldChange;
                } else {
                    losses -= Math.abs(oldChange);
                }
            }
        }

        return rsi;
    }

    /**
     * Расчет MACD
     */
    calculateMACD(prices, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
        const emaFast = this.calculateEMA(prices, fastPeriod);
        const emaSlow = this.calculateEMA(prices, slowPeriod);
        
        const macdLine = [];
        for (let i = 0; i < emaFast.length; i++) {
            macdLine.push(emaFast[i] - emaSlow[i]);
        }
        
        const signalLine = this.calculateEMA(macdLine, signalPeriod);
        
        const histogram = [];
        for (let i = 0; i < macdLine.length; i++) {
            histogram.push(macdLine[i] - signalLine[i]);
        }

        return macdLine.map((macd, i) => ({
            macd,
            signal: signalLine[i] || 0,
            histogram: histogram[i] || 0
        }));
    }

    /**
     * Расчет Bollinger Bands
     */
    calculateBollingerBands(prices, period = 20, stdDev = 2) {
        const sma = this.calculateSMA(prices, period);
        const bands = [];

        for (let i = period - 1; i < prices.length; i++) {
            const slice = prices.slice(i - period + 1, i + 1);
            const mean = sma[i - period + 1];
            
            const variance = slice.reduce((sum, price) => sum + Math.pow(price - mean, 2), 0) / period;
            const standardDeviation = Math.sqrt(variance);
            
            bands.push({
                upper: mean + (standardDeviation * stdDev),
                middle: mean,
                lower: mean - (standardDeviation * stdDev)
            });
        }

        return bands;
    }

    /**
     * Расчет Stochastic Oscillator
     */
    calculateStochastic(highs, lows, closes, kPeriod = 14, dPeriod = 3) {
        const stoch = [];
        
        for (let i = kPeriod - 1; i < closes.length; i++) {
            const highSlice = highs.slice(i - kPeriod + 1, i + 1);
            const lowSlice = lows.slice(i - kPeriod + 1, i + 1);
            
            const highestHigh = Math.max(...highSlice);
            const lowestLow = Math.min(...lowSlice);
            const currentClose = closes[i];
            
            const k = ((currentClose - lowestLow) / (highestHigh - lowestLow)) * 100;
            stoch.push({ k, d: 0 }); // d будет рассчитан отдельно
        }

        // Расчет %D (сглаженная версия %K)
        for (let i = dPeriod - 1; i < stoch.length; i++) {
            const kSlice = stoch.slice(i - dPeriod + 1, i + 1);
            const d = kSlice.reduce((sum, item) => sum + item.k, 0) / dPeriod;
            stoch[i].d = d;
        }

        return stoch;
    }

    /**
     * Расчет Simple Moving Average
     */
    calculateSMA(prices, period) {
        const sma = [];
        for (let i = period - 1; i < prices.length; i++) {
            const slice = prices.slice(i - period + 1, i + 1);
            const average = slice.reduce((sum, price) => sum + price, 0) / period;
            sma.push(average);
        }
        return sma;
    }

    /**
     * Проверка Higher High
     */
    isHigherHigh(highs) {
        if (highs.length < 4) return false;
        const recent = highs.slice(-2);
        const previous = highs.slice(-4, -2);
        return recent[1] > previous[1] && recent[0] > previous[0];
    }

    /**
     * Проверка Lower Low
     */
    isLowerLow(lows) {
        if (lows.length < 4) return false;
        const recent = lows.slice(-2);
        const previous = lows.slice(-4, -2);
        return recent[1] < previous[1] && recent[0] < previous[0];
    }

    /**
     * Анализ структуры тренда
     */
    analyzeTrendStructure(highs, lows, closes) {
        const recentHighs = highs.slice(-10);
        const recentLows = lows.slice(-10);
        const recentCloses = closes.slice(-10);

        const avgHigh = recentHighs.reduce((sum, h) => sum + h, 0) / recentHighs.length;
        const avgLow = recentLows.reduce((sum, l) => sum + l, 0) / recentLows.length;
        const currentPrice = recentCloses[recentCloses.length - 1];

        if (currentPrice > avgHigh) {
            return 'UPTREND';
        } else if (currentPrice < avgLow) {
            return 'DOWNTREND';
        } else {
            return 'SIDEWAYS';
        }
    }

    /**
     * Поиск ключевых уровней
     */
    findKeyLevels(highs, lows, closes) {
        const levels = [];
        const recentData = { highs: highs.slice(-50), lows: lows.slice(-50), closes: closes.slice(-50) };
        
        // Находим локальные максимумы и минимумы
        for (let i = 2; i < recentData.highs.length - 2; i++) {
            if (recentData.highs[i] > recentData.highs[i-1] && recentData.highs[i] > recentData.highs[i+1]) {
                levels.push({ type: 'resistance', price: recentData.highs[i], strength: 1 });
            }
            if (recentData.lows[i] < recentData.lows[i-1] && recentData.lows[i] < recentData.lows[i+1]) {
                levels.push({ type: 'support', price: recentData.lows[i], strength: 1 });
            }
        }

        return levels.sort((a, b) => b.strength - a.strength).slice(0, 5);
    }

    /**
     * Определение фазы рынка
     */
    determineMarketPhase(trendStructure, isHigherHigh, isLowerLow) {
        if (trendStructure === 'UPTREND' && isHigherHigh) {
            return 'ACCUMULATION';
        } else if (trendStructure === 'DOWNTREND' && isLowerLow) {
            return 'DISTRIBUTION';
        } else if (trendStructure === 'SIDEWAYS') {
            return 'CONSOLIDATION';
        } else {
            return 'UNCLEAR';
        }
    }

    /**
     * Расчет силы тренда
     */
    calculateTrendStrength(prices) {
        if (prices.length < 20) return 0;
        
        const recent = prices.slice(-20);
        const older = prices.slice(-40, -20);
        
        const recentAvg = recent.reduce((sum, p) => sum + p, 0) / recent.length;
        const olderAvg = older.reduce((sum, p) => sum + p, 0) / older.length;
        
        return (recentAvg - olderAvg) / olderAvg;
    }

    /**
     * Расчет Accumulation/Distribution
     */
    calculateAccumulationDistribution(ohlcvData) {
        let ad = 0;
        const recent = ohlcvData.slice(-20);
        
        for (const candle of recent) {
            const high = parseFloat(candle.high);
            const low = parseFloat(candle.low);
            const close = parseFloat(candle.close);
            const volume = parseFloat(candle.volume);
            
            const clv = ((close - low) - (high - close)) / (high - low);
            ad += clv * volume;
        }
        
        return ad;
    }

    /**
     * Расчет волатильности
     */
    calculateVolatility(prices) {
        if (prices.length < 20) return 0;
        
        const recent = prices.slice(-20);
        const returns = [];
        
        for (let i = 1; i < recent.length; i++) {
            returns.push((recent[i] - recent[i-1]) / recent[i-1]);
        }
        
        const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
        const variance = returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length;
        
        return Math.sqrt(variance) * Math.sqrt(252); // Годовая волатильность
    }

    /**
     * Расчет общего индекса настроений
     */
    calculateSentimentScore(indicators) {
        let score = 0;
        
        // Тренд (0-40 баллов)
        if (indicators.trendStrength > 0.02) score += 40;
        else if (indicators.trendStrength > 0.01) score += 30;
        else if (indicators.trendStrength > 0) score += 20;
        else if (indicators.trendStrength > -0.01) score += 10;
        
        // Накопление/распределение (0-30 баллов)
        if (indicators.accumulationDistribution > 0) score += 30;
        else if (indicators.accumulationDistribution > -1000) score += 15;
        
        // Волатильность (0-30 баллов)
        if (indicators.volatility > 0.3) score += 30;
        else if (indicators.volatility > 0.2) score += 20;
        else if (indicators.volatility > 0.1) score += 10;
        
        return Math.min(score, 100);
    }

    /**
     * Получение метки настроений
     */
    getSentimentLabel(score) {
        if (score >= 80) return 'VERY_BULLISH';
        if (score >= 60) return 'BULLISH';
        if (score >= 40) return 'NEUTRAL';
        if (score >= 20) return 'BEARISH';
        return 'VERY_BEARISH';
    }

    /**
     * Расчет расширенного confluence score
     */
    calculateExtendedConfluenceScore(conditions) {
        const weights = {
            // Основные условия (40%)
            uptrend: 0.08,
            downtrend: 0.08,
            volume: 0.08,
            support: 0.08,
            resistance: 0.08,
            
            // Технические индикаторы (35%)
            rsi: 0.07,
            macd: 0.07,
            bollinger: 0.07,
            stochastic: 0.07,
            smartMoney: 0.07,
            
            // Рыночная структура (15%)
            marketStructure: 0.05,
            higherHigh: 0.05,
            lowerLow: 0.05,
            
            // Настроения (10%)
            sentiment: 0.05,
            volatility: 0.05
        };

        let score = 0;
        let totalWeight = 0;

        for (const [condition, value] of Object.entries(conditions)) {
            if (weights[condition]) {
                score += value ? weights[condition] : 0;
                totalWeight += weights[condition];
            }
        }

        return totalWeight > 0 ? score / totalWeight : 0;
    }

    /**
     * Оценка качества сигнала
     */
    assessSignalQuality(analysis, signalType) {
        const {
            trendAnalysis,
            volumeAnalysis,
            technicalAnalysis,
            marketStructureAnalysis,
            sentimentAnalysis
        } = analysis;

        let qualityScore = 0;
        const factors = [];

        // Анализ тренда (25%)
        if (signalType === 'BUY' && trendAnalysis.isUptrend) {
            qualityScore += 0.25;
            factors.push('Strong uptrend');
        } else if (signalType === 'SELL' && trendAnalysis.isDowntrend) {
            qualityScore += 0.25;
            factors.push('Strong downtrend');
        }

        // Анализ объемов (20%)
        if (volumeAnalysis.isHighVolume) {
            qualityScore += 0.20;
            factors.push('High volume confirmation');
        }

        // Технические индикаторы (25%)
        let technicalScore = 0;
        if (signalType === 'BUY') {
            if (technicalAnalysis.rsi.isOversold) technicalScore += 0.08;
            if (technicalAnalysis.macd.isBullish) technicalScore += 0.08;
            if (technicalAnalysis.bollinger.isBelowLower) technicalScore += 0.09;
        } else {
            if (technicalAnalysis.rsi.isOverbought) technicalScore += 0.08;
            if (technicalAnalysis.macd.isBearish) technicalScore += 0.08;
            if (technicalAnalysis.bollinger.isAboveUpper) technicalScore += 0.09;
        }
        qualityScore += technicalScore;

        // Рыночная структура (20%)
        if (signalType === 'BUY' && marketStructureAnalysis.isHigherHigh) {
            qualityScore += 0.20;
            factors.push('Higher high structure');
        } else if (signalType === 'SELL' && marketStructureAnalysis.isLowerLow) {
            qualityScore += 0.20;
            factors.push('Lower low structure');
        }

        // Настроения (10%)
        if (signalType === 'BUY' && (sentimentAnalysis.sentiment === 'BULLISH' || sentimentAnalysis.sentiment === 'VERY_BULLISH')) {
            qualityScore += 0.10;
            factors.push('Bullish sentiment');
        } else if (signalType === 'SELL' && (sentimentAnalysis.sentiment === 'BEARISH' || sentimentAnalysis.sentiment === 'VERY_BEARISH')) {
            qualityScore += 0.10;
            factors.push('Bearish sentiment');
        }

        return {
            score: Math.min(qualityScore, 1),
            factors,
            grade: this.getQualityGrade(qualityScore)
        };
    }

    /**
     * Получение оценки качества
     */
    getQualityGrade(score) {
        if (score >= 0.9) return 'EXCELLENT';
        if (score >= 0.8) return 'VERY_GOOD';
        if (score >= 0.7) return 'GOOD';
        if (score >= 0.6) return 'FAIR';
        return 'POOR';
    }

    /**
     * Создание улучшенного фьючерсного сигнала
     */
    async createEnhancedFuturesSignal({ symbol, timeframe, signalType, analysisData, analysis, confluenceScore, signalQuality, timeframeParams }) {
        try {
            const currentPrice = analysis.trendAnalysis.price;
            const stopLoss = this.calculateStopLoss(currentPrice, signalType, timeframeParams);
            const takeProfit = this.calculateTakeProfit(currentPrice, signalType, stopLoss, timeframeParams);
            
            // Проверяем risk/reward ratio
            const riskReward = Math.abs(takeProfit - currentPrice) / Math.abs(currentPrice - stopLoss);
            if (riskReward < timeframeParams.riskRewardRatio) {
                return null;
            }

            // Определяем силу сигнала на основе confluence и качества
            let signalStrength = 'WEAK';
            const combinedScore = (confluenceScore + signalQuality.score) / 2;
            
            if (combinedScore >= 0.9) {
                signalStrength = 'STRONG';
            } else if (combinedScore >= 0.75) {
                signalStrength = 'MEDIUM';
            }

            // Получаем symbol_id
            const symbolResult = await db.query('SELECT id FROM symbols WHERE symbol = $1', [symbol]);
            if (symbolResult.rows.length === 0) {
                return null;
            }
            const symbolId = symbolResult.rows[0].id;

            // Создаем прогноз
            const forecast = this.generateForecast(signalType, analysis, signalQuality);

            return {
                symbol_id: symbolId,
                symbol,
                timeframe,
                signal_type: signalType,
                signal_strength: signalStrength,
                price: currentPrice,
                stop_loss: stopLoss,
                take_profit: takeProfit,
                confluence_score: confluenceScore,
                risk_reward_ratio: riskReward,
                leverage: this.leverage,
                is_futures: true,
                timestamp: new Date(),
                is_active: true,
                
                // Дополнительная информация
                forecast: forecast,
                signal_quality: signalQuality,
                technical_indicators: {
                    rsi: analysis.technicalAnalysis.rsi.value,
                    macd: analysis.technicalAnalysis.macd.macd,
                    bollinger_position: this.getBollingerPosition(analysis.technicalAnalysis.bollinger),
                    stochastic: analysis.technicalAnalysis.stochastic.k
                },
                market_structure: {
                    phase: analysis.marketStructureAnalysis.marketPhase,
                    trend_structure: analysis.marketStructureAnalysis.trendStructure,
                    key_levels: analysis.marketStructureAnalysis.keyLevels.slice(0, 3)
                },
                sentiment: {
                    score: analysis.sentimentAnalysis.sentimentScore,
                    label: analysis.sentimentAnalysis.sentiment,
                    trend_strength: analysis.sentimentAnalysis.trendStrength
                },
                risk_metrics: {
                    volatility: analysis.volatilityAnalysis.volatilityRatio,
                    atr: analysis.volatilityAnalysis.atr,
                    volume_ratio: analysis.volumeAnalysis.volumeRatio
                }
            };

        } catch (error) {
            logger.error('Failed to create enhanced futures signal:', error);
            return null;
        }
    }

    /**
     * Генерация прогноза
     */
    generateForecast(signalType, analysis, signalQuality) {
        const {
            trendAnalysis,
            technicalAnalysis,
            marketStructureAnalysis,
            sentimentAnalysis
        } = analysis;

        const direction = signalType === 'BUY' ? 'LONG' : 'SHORT';
        const confidence = Math.round(signalQuality.score * 100);
        
        let reasoning = [];
        
        // Основные причины
        if (signalType === 'BUY') {
            if (trendAnalysis.isUptrend) reasoning.push('Восходящий тренд');
            if (technicalAnalysis.rsi.isOversold) reasoning.push('RSI в зоне перепроданности');
            if (technicalAnalysis.macd.isBullish) reasoning.push('MACD показывает бычий сигнал');
            if (marketStructureAnalysis.isHigherHigh) reasoning.push('Формирование более высоких максимумов');
        } else {
            if (trendAnalysis.isDowntrend) reasoning.push('Нисходящий тренд');
            if (technicalAnalysis.rsi.isOverbought) reasoning.push('RSI в зоне перекупленности');
            if (technicalAnalysis.macd.isBearish) reasoning.push('MACD показывает медвежий сигнал');
            if (marketStructureAnalysis.isLowerLow) reasoning.push('Формирование более низких минимумов');
        }

        // Дополнительные факторы
        if (analysis.volumeAnalysis.isHighVolume) {
            reasoning.push('Высокий объем подтверждает движение');
        }
        
        if (sentimentAnalysis.sentiment === 'VERY_BULLISH' || sentimentAnalysis.sentiment === 'VERY_BEARISH') {
            reasoning.push('Сильные настроения рынка');
        }

        return {
            direction,
            confidence,
            reasoning: reasoning.join(', '),
            target_price: signalType === 'BUY' ? analysis.trendAnalysis.price * 1.05 : analysis.trendAnalysis.price * 0.95,
            stop_price: signalType === 'BUY' ? analysis.trendAnalysis.price * 0.98 : analysis.trendAnalysis.price * 1.02,
            timeframe_horizon: this.getTimeframeHorizon(analysis.trendAnalysis.timeframe),
            risk_level: this.getRiskLevel(signalQuality.score)
        };
    }

    /**
     * Получение позиции относительно Bollinger Bands
     */
    getBollingerPosition(bollinger) {
        if (bollinger.isAboveUpper) return 'ABOVE_UPPER';
        if (bollinger.isBelowLower) return 'BELOW_LOWER';
        return 'IN_MIDDLE';
    }

    /**
     * Получение временного горизонта
     */
    getTimeframeHorizon(timeframe) {
        const horizons = {
            '1h': '1-4 часа',
            '4h': '4-12 часов',
            '1d': '1-3 дня'
        };
        return horizons[timeframe] || 'Неопределенный';
    }

    /**
     * Получение уровня риска
     */
    getRiskLevel(score) {
        if (score >= 0.9) return 'LOW';
        if (score >= 0.7) return 'MEDIUM';
        if (score >= 0.5) return 'HIGH';
        return 'VERY_HIGH';
    }
}

module.exports = new FuturesSignalGenerator();
