const logger = require('../utils/logger');
const db = require('../database/connection');
const fibonacciModule = require('./fibonacciModule');
const smartMoneyModule = require('./smartMoneyModule');

class SignalGenerator {
    constructor() {
        this.minConfluence = 0.8; // Minimum confluence score for signal generation
        this.strongConfluence = 0.9; // Strong confluence threshold
        this.riskRewardRatio = parseFloat(process.env.RISK_REWARD_RATIO) || 2.0;
        this.maxStopLoss = parseFloat(process.env.MAX_STOP_LOSS) || 0.05; // 5% max stop loss
        this.signalExpiry = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
    }

    /**
     * Generate trading signals for a symbol
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe
     * @returns {Array} Generated signals
     */
    async generateSignals(symbol, timeframe) {
        try {
            logger.info(`Generating signals for ${symbol} ${timeframe}`);

            // Check for recent signals to avoid duplicates
            const recentSignals = await this.getRecentSignals(symbol, timeframe, 15); // 15 minutes
            if (recentSignals.length > 0) {
                logger.info(`Skipping signal generation for ${symbol} ${timeframe} - recent signal exists`);
                return [];
            }

            // Get Fibonacci analysis
            const fibonacciAnalysis = await fibonacciModule.findLevels(symbol, timeframe);
            
            // Get Smart Money analysis
            const smartMoneyAnalysis = await smartMoneyModule.analyzeSmartMoney(symbol, timeframe);
            
            // Generate signals based on confluence
            const signals = await this.analyzeConfluence(symbol, timeframe, fibonacciAnalysis, smartMoneyAnalysis);
            
            // Save signals to database
            if (signals.length > 0) {
                await this.saveSignals(symbol, timeframe, signals);
            }

            return signals;

        } catch (error) {
            logger.error(`Signal generation failed for ${symbol}:`, error);
            throw error;
        }
    }

    /**
     * Analyze confluence between Fibonacci and Smart Money
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe
     * @param {Object} fibonacciAnalysis - Fibonacci analysis
     * @param {Object} smartMoneyAnalysis - Smart Money analysis
     * @returns {Array} Generated signals
     */
    async analyzeConfluence(symbol, timeframe, fibonacciAnalysis, smartMoneyAnalysis) {
        const signals = [];
        const currentPrice = fibonacciAnalysis.currentPrice;
        
        // Check for Fibonacci level confluence
        const fibonacciConfluence = this.checkFibonacciConfluence(fibonacciAnalysis, smartMoneyAnalysis);
        
        if (fibonacciConfluence.hasConfluence) {
            const signal = await this.createSignal(
                symbol,
                timeframe,
                fibonacciConfluence,
                smartMoneyAnalysis,
                currentPrice
            );
            
            if (signal) {
                signals.push(signal);
            }
        }

        // Check for volume breakout signals
        const volumeBreakout = this.checkVolumeBreakout(fibonacciAnalysis, smartMoneyAnalysis);
        
        if (volumeBreakout.hasBreakout) {
            const signal = await this.createVolumeBreakoutSignal(
                symbol,
                timeframe,
                volumeBreakout,
                smartMoneyAnalysis,
                currentPrice
            );
            
            if (signal) {
                signals.push(signal);
            }
        }

        // Check for divergence signals
        const divergence = this.checkDivergence(fibonacciAnalysis, smartMoneyAnalysis);
        
        if (divergence.hasDivergence) {
            const signal = await this.createDivergenceSignal(
                symbol,
                timeframe,
                divergence,
                smartMoneyAnalysis,
                currentPrice
            );
            
            if (signal) {
                signals.push(signal);
            }
        }

        return signals;
    }

    /**
     * Check Fibonacci level confluence
     * @param {Object} fibonacciAnalysis - Fibonacci analysis
     * @param {Object} smartMoneyAnalysis - Smart Money analysis
     * @returns {Object} Confluence analysis
     */
    checkFibonacciConfluence(fibonacciAnalysis, smartMoneyAnalysis) {
        const currentPrice = fibonacciAnalysis.currentPrice;
        const nearestLevel = fibonacciAnalysis.nearestLevel;
        const levelStrength = fibonacciAnalysis.levelStrength;
        
        // Check if price is near a Fibonacci level
        if (!levelStrength.isNearLevel) {
            return { hasConfluence: false };
        }

        // Check Smart Money confirmation
        const smartMoneyConfirmation = this.checkSmartMoneyConfirmation(smartMoneyAnalysis);
        
        // Calculate confluence score
        let confluenceScore = 0;
        
        // Fibonacci level strength
        if (levelStrength.strength === 'VERY_STRONG') confluenceScore += 0.4;
        else if (levelStrength.strength === 'STRONG') confluenceScore += 0.3;
        else if (levelStrength.strength === 'MEDIUM') confluenceScore += 0.2;
        else if (levelStrength.strength === 'WEAK') confluenceScore += 0.1;
        
        // Smart Money confirmation
        if (smartMoneyConfirmation.volumeConfirmation) confluenceScore += 0.3;
        if (smartMoneyConfirmation.accumulationConfirmation) confluenceScore += 0.2;
        if (smartMoneyConfirmation.buyingPressureConfirmation) confluenceScore += 0.1;
        
        const hasConfluence = confluenceScore >= this.minConfluence;
        
        return {
            hasConfluence,
            confluenceScore,
            fibonacciLevel: nearestLevel,
            levelStrength,
            smartMoneyConfirmation,
            signalType: this.determineSignalType(nearestLevel, smartMoneyAnalysis),
            strength: this.determineSignalStrength(confluenceScore)
        };
    }

    /**
     * Check volume breakout
     * @param {Object} fibonacciAnalysis - Fibonacci analysis
     * @param {Object} smartMoneyAnalysis - Smart Money analysis
     * @returns {Object} Breakout analysis
     */
    checkVolumeBreakout(fibonacciAnalysis, smartMoneyAnalysis) {
        const volumeAnalysis = smartMoneyAnalysis.volumeAnalysis;
        const takerAnalysis = smartMoneyAnalysis.takerAnalysis;
        
        // Check for volume spike with price movement
        const hasVolumeSpike = volumeAnalysis.isSignificant;
        const hasBuyingPressure = takerAnalysis.isBuyingPressure;
        const hasStrongBuying = takerAnalysis.isStrongBuying;
        
        // Check for price breakout from Fibonacci levels
        const currentPrice = fibonacciAnalysis.currentPrice;
        const levels = fibonacciAnalysis.levels;
        
        let breakoutLevel = null;
        let breakoutDirection = null;
        
        // Check resistance breakout
        for (const [key, levelPrice] of Object.entries(levels)) {
            if (currentPrice > levelPrice && currentPrice > levelPrice * 1.01) {
                breakoutLevel = { ratio: parseFloat(key.replace('level_', '')) / 1000, price: levelPrice };
                breakoutDirection = 'UP';
                break;
            }
        }
        
        // Check support breakout
        if (!breakoutLevel) {
            for (const [key, levelPrice] of Object.entries(levels)) {
                if (currentPrice < levelPrice && currentPrice < levelPrice * 0.99) {
                    breakoutLevel = { ratio: parseFloat(key.replace('level_', '')) / 1000, price: levelPrice };
                    breakoutDirection = 'DOWN';
                    break;
                }
            }
        }
        
        const hasBreakout = hasVolumeSpike && breakoutLevel && (
            (breakoutDirection === 'UP' && hasBuyingPressure) ||
            (breakoutDirection === 'DOWN' && !hasBuyingPressure)
        );
        
        return {
            hasBreakout,
            breakoutLevel,
            breakoutDirection,
            volumeSpike: hasVolumeSpike,
            buyingPressure: hasBuyingPressure,
            strongBuying: hasStrongBuying
        };
    }

    /**
     * Check for divergence between price and volume
     * @param {Object} fibonacciAnalysis - Fibonacci analysis
     * @param {Object} smartMoneyAnalysis - Smart Money analysis
     * @returns {Object} Divergence analysis
     */
    checkDivergence(fibonacciAnalysis, smartMoneyAnalysis) {
        const currentPrice = fibonacciAnalysis.currentPrice;
        const volumeAnalysis = smartMoneyAnalysis.volumeAnalysis;
        const accumulationAnalysis = smartMoneyAnalysis.accumulationAnalysis;
        
        // Check for bullish divergence (price down, volume up, accumulation)
        const bullishDivergence = (
            volumeAnalysis.volumeTrend > 0 && // Volume increasing
            accumulationAnalysis.isAccumulating && // Smart money accumulating
            smartMoneyAnalysis.priceAboveSmartMoney // Price above smart money price
        );
        
        // Check for bearish divergence (price up, volume down, distribution)
        const bearishDivergence = (
            volumeAnalysis.volumeTrend < 0 && // Volume decreasing
            accumulationAnalysis.isDistributing && // Smart money distributing
            !smartMoneyAnalysis.priceAboveSmartMoney // Price below smart money price
        );
        
        const hasDivergence = bullishDivergence || bearishDivergence;
        
        return {
            hasDivergence,
            bullishDivergence,
            bearishDivergence,
            volumeTrend: volumeAnalysis.volumeTrend,
            accumulationPhase: accumulationAnalysis.phase
        };
    }

    /**
     * Create trading signal
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe
     * @param {Object} confluence - Confluence analysis
     * @param {Object} smartMoneyAnalysis - Smart Money analysis
     * @param {number} currentPrice - Current price
     * @returns {Object} Trading signal
     */
    async createSignal(symbol, timeframe, confluence, smartMoneyAnalysis, currentPrice) {
        const signalType = confluence.signalType;
        const strength = confluence.strength;
        
        // Calculate stop loss and take profit
        const { stopLoss, takeProfit, riskRewardRatio } = this.calculateRiskReward(
            currentPrice,
            signalType,
            confluence.fibonacciLevel,
            smartMoneyAnalysis
        );
        
        // Validate signal quality
        if (riskRewardRatio < 1.5) {
            logger.warn(`Low risk/reward ratio for ${symbol}: ${riskRewardRatio}`);
            return null;
        }
        
        const signal = {
            symbol,
            timeframe,
            signalType,
            signalStrength: strength,
            price: currentPrice,
            fibonacciLevel: confluence.fibonacciLevel.price,
            fibonacciRatio: confluence.fibonacciLevel.ratio,
            smartMoneyConfirmation: confluence.smartMoneyConfirmation.volumeConfirmation,
            volumeConfirmation: confluence.smartMoneyConfirmation.volumeConfirmation,
            confluenceScore: confluence.confluenceScore,
            takeProfit,
            stopLoss,
            riskRewardRatio,
            timestamp: new Date(),
            isActive: true
        };
        
        return signal;
    }

    /**
     * Create volume breakout signal
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe
     * @param {Object} breakout - Breakout analysis
     * @param {Object} smartMoneyAnalysis - Smart Money analysis
     * @param {number} currentPrice - Current price
     * @returns {Object} Trading signal
     */
    async createVolumeBreakoutSignal(symbol, timeframe, breakout, smartMoneyAnalysis, currentPrice) {
        const signalType = breakout.breakoutDirection === 'UP' ? 'BUY' : 'SELL';
        const strength = breakout.strongBuying ? 'STRONG' : 'MEDIUM';
        
        const { stopLoss, takeProfit, riskRewardRatio } = this.calculateRiskReward(
            currentPrice,
            signalType,
            breakout.breakoutLevel,
            smartMoneyAnalysis
        );
        
        if (riskRewardRatio < 1.5) {
            return null;
        }
        
        return {
            symbol,
            timeframe,
            signalType,
            signalStrength: strength,
            price: currentPrice,
            fibonacciLevel: breakout.breakoutLevel.price,
            fibonacciRatio: breakout.breakoutLevel.ratio,
            smartMoneyConfirmation: true,
            volumeConfirmation: true,
            confluenceScore: 0.8,
            takeProfit,
            stopLoss,
            riskRewardRatio,
            timestamp: new Date(),
            isActive: true
        };
    }

    /**
     * Create divergence signal
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe
     * @param {Object} divergence - Divergence analysis
     * @param {Object} smartMoneyAnalysis - Smart Money analysis
     * @param {number} currentPrice - Current price
     * @returns {Object} Trading signal
     */
    async createDivergenceSignal(symbol, timeframe, divergence, smartMoneyAnalysis, currentPrice) {
        const signalType = divergence.bullishDivergence ? 'BUY' : 'SELL';
        const strength = 'MEDIUM';
        
        // For divergence signals, use current price as reference
        const referenceLevel = { price: currentPrice, ratio: 0.5 };
        
        const { stopLoss, takeProfit, riskRewardRatio } = this.calculateRiskReward(
            currentPrice,
            signalType,
            referenceLevel,
            smartMoneyAnalysis
        );
        
        if (riskRewardRatio < 1.2) {
            return null;
        }
        
        return {
            symbol,
            timeframe,
            signalType,
            signalStrength: strength,
            price: currentPrice,
            fibonacciLevel: null,
            fibonacciRatio: null,
            smartMoneyConfirmation: true,
            volumeConfirmation: true,
            confluenceScore: 0.7,
            takeProfit,
            stopLoss,
            riskRewardRatio,
            timestamp: new Date(),
            isActive: true
        };
    }

    /**
     * Check Smart Money confirmation
     * @param {Object} smartMoneyAnalysis - Smart Money analysis
     * @returns {Object} Confirmation details
     */
    checkSmartMoneyConfirmation(smartMoneyAnalysis) {
        const volumeAnalysis = smartMoneyAnalysis.volumeAnalysis;
        const takerAnalysis = smartMoneyAnalysis.takerAnalysis;
        const accumulationAnalysis = smartMoneyAnalysis.accumulationAnalysis;
        
        return {
            volumeConfirmation: volumeAnalysis.isAboveThreshold,
            accumulationConfirmation: accumulationAnalysis.isAccumulating,
            buyingPressureConfirmation: takerAnalysis.isBuyingPressure,
            confluence: smartMoneyAnalysis.confluence
        };
    }

    /**
     * Determine signal type based on Fibonacci level and Smart Money
     * @param {Object} fibonacciLevel - Fibonacci level
     * @param {Object} smartMoneyAnalysis - Smart Money analysis
     * @returns {string} Signal type (BUY/SELL)
     */
    determineSignalType(fibonacciLevel, smartMoneyAnalysis) {
        const isAboveLevel = smartMoneyAnalysis.currentPrice > fibonacciLevel.price;
        const isAccumulating = smartMoneyAnalysis.accumulationAnalysis.isAccumulating;
        const hasBuyingPressure = smartMoneyAnalysis.takerAnalysis.isBuyingPressure;
        
        // Buy signal: price near support + accumulation + buying pressure
        if (!isAboveLevel && isAccumulating && hasBuyingPressure) {
            return 'BUY';
        }
        
        // Sell signal: price near resistance + distribution + selling pressure
        if (isAboveLevel && !isAccumulating && !hasBuyingPressure) {
            return 'SELL';
        }
        
        // Default to BUY if accumulation is strong
        return isAccumulating ? 'BUY' : 'SELL';
    }

    /**
     * Determine signal strength
     * @param {number} confluenceScore - Confluence score
     * @returns {string} Signal strength
     */
    determineSignalStrength(confluenceScore) {
        if (confluenceScore >= this.strongConfluence) return 'STRONG';
        if (confluenceScore >= this.minConfluence) return 'MEDIUM';
        return 'WEAK';
    }

    /**
     * Calculate risk/reward parameters
     * @param {number} currentPrice - Current price
     * @param {string} signalType - Signal type
     * @param {Object} fibonacciLevel - Fibonacci level
     * @param {Object} smartMoneyAnalysis - Smart Money analysis
     * @returns {Object} Risk/reward parameters
     */
    calculateRiskReward(currentPrice, signalType, fibonacciLevel, smartMoneyAnalysis) {
        let stopLoss, takeProfit;
        
        if (signalType === 'BUY') {
            // For BUY signals, stop loss below Fibonacci level
            stopLoss = fibonacciLevel.price * 0.98; // 2% below level
            takeProfit = currentPrice * (1 + this.riskRewardRatio * (currentPrice - stopLoss) / currentPrice);
        } else {
            // For SELL signals, stop loss above Fibonacci level
            stopLoss = fibonacciLevel.price * 1.02; // 2% above level
            takeProfit = currentPrice * (1 - this.riskRewardRatio * (stopLoss - currentPrice) / currentPrice);
        }
        
        // Ensure stop loss is within maximum allowed
        const maxStopLossPrice = currentPrice * (1 - this.maxStopLoss);
        const minStopLossPrice = currentPrice * (1 + this.maxStopLoss);
        
        if (signalType === 'BUY' && stopLoss < maxStopLossPrice) {
            stopLoss = maxStopLossPrice;
        } else if (signalType === 'SELL' && stopLoss > minStopLossPrice) {
            stopLoss = minStopLossPrice;
        }
        
        const riskRewardRatio = Math.abs(takeProfit - currentPrice) / Math.abs(currentPrice - stopLoss);
        
        return {
            stopLoss: parseFloat(stopLoss.toFixed(8)),
            takeProfit: parseFloat(takeProfit.toFixed(8)),
            riskRewardRatio: parseFloat(riskRewardRatio.toFixed(2))
        };
    }

    /**
     * Save signals to database
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe
     * @param {Array} signals - Signals to save
     */
    async saveSignals(symbol, timeframe, signals) {
        try {
            // Get symbol ID
            const symbolResult = await db.query(
                'SELECT id FROM symbols WHERE symbol = $1 AND is_active = true',
                [symbol]
            );

            if (symbolResult.rows.length === 0) {
                throw new Error(`Symbol ${symbol} not found`);
            }

            const symbolId = symbolResult.rows[0].id;

            // Insert signals
            for (const signal of signals) {
                await db.query(`
                    INSERT INTO trading_signals (
                        symbol_id, timeframe, signal_type, signal_strength, price,
                        fibonacci_level, fibonacci_ratio, smart_money_confirmation,
                        volume_confirmation, confluence_score, take_profit, stop_loss,
                        risk_reward_ratio, timestamp, is_active
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
                `, [
                    symbolId,
                    timeframe,
                    signal.signalType,
                    signal.signalStrength,
                    signal.price,
                    signal.fibonacciLevel,
                    signal.fibonacciRatio,
                    signal.smartMoneyConfirmation,
                    signal.volumeConfirmation,
                    signal.confluenceScore,
                    signal.takeProfit,
                    signal.stopLoss,
                    signal.riskRewardRatio,
                    signal.timestamp,
                    signal.isActive
                ]);
            }

            logger.info(`Saved ${signals.length} signals for ${symbol} ${timeframe}`);

        } catch (error) {
            logger.error('Failed to save signals:', error);
            throw error;
        }
    }

    /**
     * Get active signals for a symbol
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe (optional)
     * @returns {Array} Active signals
     */
    async getActiveSignals(symbol, timeframe = null) {
        try {
            let query = `
                SELECT ts.*, s.symbol
                FROM trading_signals ts
                JOIN symbols s ON ts.symbol_id = s.id
                WHERE s.symbol = $1 AND ts.is_active = true
            `;
            const params = [symbol];
            
            if (timeframe) {
                query += ' AND ts.timeframe = $2';
                params.push(timeframe);
            }
            
            query += ' ORDER BY ts.timestamp DESC';
            
            const result = await db.query(query, params);
            
            return result.rows.map(row => ({
                id: row.id,
                symbol: row.symbol,
                timeframe: row.timeframe,
                signalType: row.signal_type,
                signalStrength: row.signal_strength,
                price: parseFloat(row.price),
                fibonacciLevel: row.fibonacci_level ? parseFloat(row.fibonacci_level) : null,
                fibonacciRatio: row.fibonacci_ratio ? parseFloat(row.fibonacci_ratio) : null,
                smartMoneyConfirmation: row.smart_money_confirmation,
                volumeConfirmation: row.volume_confirmation,
                confluenceScore: parseFloat(row.confluence_score),
                takeProfit: parseFloat(row.take_profit),
                stopLoss: parseFloat(row.stop_loss),
                riskRewardRatio: parseFloat(row.risk_reward_ratio),
                timestamp: row.timestamp,
                createdAt: row.created_at
            }));

        } catch (error) {
            logger.error(`Failed to get active signals for ${symbol}:`, error);
            throw error;
        }
    }

    /**
     * Get recent signals for a symbol and timeframe
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe
     * @param {number} minutes - Minutes to look back
     * @returns {Array} Recent signals
     */
    async getRecentSignals(symbol, timeframe, minutes = 15) {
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
            logger.error('Failed to get recent signals:', error);
            return [];
        }
    }

    /**
     * Deactivate expired signals
     * @param {string} symbol - Trading symbol (optional)
     */
    async deactivateExpiredSignals(symbol = null) {
        try {
            const expiryTime = new Date(Date.now() - this.signalExpiry);
            
            let query = `
                UPDATE trading_signals 
                SET is_active = false 
                WHERE timestamp < $1 AND is_active = true
            `;
            const params = [expiryTime];
            
            if (symbol) {
                query += ' AND symbol_id = (SELECT id FROM symbols WHERE symbol = $2)';
                params.push(symbol);
            }
            
            const result = await db.query(query, params);
            
            if (result.rowCount > 0) {
                logger.info(`Deactivated ${result.rowCount} expired signals`);
            }

        } catch (error) {
            logger.error('Failed to deactivate expired signals:', error);
            throw error;
        }
    }
}

module.exports = new SignalGenerator();
