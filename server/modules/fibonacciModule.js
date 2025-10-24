const logger = require('../utils/logger');
const db = require('../database/connection');

class FibonacciModule {
    constructor() {
        this.fibonacciLevels = [0.236, 0.382, 0.5, 0.618, 0.786];
        this.tolerance = 0.01; // 1% tolerance for level validation
    }

    /**
     * Calculate Fibonacci retracement levels
     * @param {number} high - Highest price in the period
     * @param {number} low - Lowest price in the period
     * @returns {Object} Fibonacci levels
     */
    calculateLevels(high, low) {
        if (high <= low) {
            throw new Error('High price must be greater than low price');
        }

        const range = high - low;
        const levels = {};

        this.fibonacciLevels.forEach(level => {
            const price = high - (range * level);
            levels[`level_${(level * 1000).toString()}`] = parseFloat(price.toFixed(8));
        });

        return {
            high,
            low,
            range,
            levels
        };
    }

    /**
     * Find Fibonacci levels for a given symbol and timeframe
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe (1h, 4h, 1d)
     * @param {number} period - Number of candles to analyze
     * @returns {Object} Fibonacci analysis result
     */
    async findLevels(symbol, timeframe, period = 100) {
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

            // Get OHLCV data
            const ohlcvResult = await db.query(`
                SELECT high, low, close, timestamp
                FROM ohlcv_data 
                WHERE symbol_id = $1 AND timeframe = $2 
                ORDER BY timestamp DESC 
                LIMIT $3
            `, [symbolId, timeframe, period]);

            if (ohlcvResult.rows.length < 50) {
                throw new Error(`Insufficient data for ${symbol} ${timeframe}`);
            }

            const data = ohlcvResult.rows.reverse(); // Oldest first
            const high = Math.max(...data.map(candle => parseFloat(candle.high)));
            const low = Math.min(...data.map(candle => parseFloat(candle.low)));
            const highIndex = data.findIndex(candle => parseFloat(candle.high) === high);
            const lowIndex = data.findIndex(candle => parseFloat(candle.low) === low);

            // Ensure high comes after low for proper retracement
            let actualHigh = high;
            let actualLow = low;
            let highTimestamp = data[highIndex].timestamp;
            let lowTimestamp = data[lowIndex].timestamp;

            if (highIndex < lowIndex) {
                // High comes before low, find the highest after low
                const dataAfterLow = data.slice(lowIndex);
                const newHigh = Math.max(...dataAfterLow.map(candle => parseFloat(candle.high)));
                const newHighIndex = dataAfterLow.findIndex(candle => parseFloat(candle.high) === newHigh);
                actualHigh = newHigh;
                highTimestamp = dataAfterLow[newHighIndex].timestamp;
            }

            const fibonacciData = this.calculateLevels(actualHigh, actualLow);
            const currentPrice = parseFloat(data[data.length - 1].close);

            // Find nearest Fibonacci level
            const nearestLevel = this.findNearestLevel(currentPrice, fibonacciData.levels);

            // Calculate level strength based on how close price is to level
            const levelStrength = this.calculateLevelStrength(currentPrice, nearestLevel.price, nearestLevel.ratio);

            const result = {
                symbol,
                timeframe,
                period,
                high: actualHigh,
                low: actualLow,
                highTimestamp,
                lowTimestamp,
                currentPrice,
                levels: fibonacciData.levels,
                nearestLevel,
                levelStrength,
                range: fibonacciData.range,
                retracementPercent: ((actualHigh - currentPrice) / fibonacciData.range) * 100,
                analysis: this.analyzeLevels(currentPrice, fibonacciData.levels)
            };

            // Save to database
            await this.saveLevels(symbolId, timeframe, result);

            return result;

        } catch (error) {
            logger.error(`Fibonacci analysis failed for ${symbol}:`, error);
            throw error;
        }
    }

    /**
     * Find the nearest Fibonacci level to current price
     * @param {number} currentPrice - Current price
     * @param {Object} levels - Fibonacci levels
     * @returns {Object} Nearest level info
     */
    findNearestLevel(currentPrice, levels) {
        let nearest = null;
        let minDistance = Infinity;

        Object.entries(levels).forEach(([key, price]) => {
            const distance = Math.abs(currentPrice - price);
            if (distance < minDistance) {
                minDistance = distance;
                const ratio = parseFloat(key.replace('level_', '')) / 1000;
                nearest = {
                    ratio,
                    price,
                    distance,
                    distancePercent: (distance / currentPrice) * 100
                };
            }
        });

        return nearest;
    }

    /**
     * Calculate level strength based on proximity
     * @param {number} currentPrice - Current price
     * @param {number} levelPrice - Fibonacci level price
     * @param {number} ratio - Fibonacci ratio
     * @returns {Object} Level strength analysis
     */
    calculateLevelStrength(currentPrice, levelPrice, ratio) {
        const distance = Math.abs(currentPrice - levelPrice);
        const distancePercent = (distance / currentPrice) * 100;
        
        let strength = 'NONE';
        if (distancePercent <= 0.5) {
            strength = 'VERY_STRONG';
        } else if (distancePercent <= 1.0) {
            strength = 'STRONG';
        } else if (distancePercent <= 2.0) {
            strength = 'MEDIUM';
        } else if (distancePercent <= 5.0) {
            strength = 'WEAK';
        }

        return {
            strength,
            distance,
            distancePercent,
            isNearLevel: distancePercent <= this.tolerance * 100,
            isAboveLevel: currentPrice > levelPrice,
            isBelowLevel: currentPrice < levelPrice
        };
    }

    /**
     * Analyze Fibonacci levels for trading opportunities
     * @param {number} currentPrice - Current price
     * @param {Object} levels - Fibonacci levels
     * @returns {Object} Analysis results
     */
    analyzeLevels(currentPrice, levels) {
        const analysis = {
            supportLevels: [],
            resistanceLevels: [],
            keyLevels: [],
            tradingZones: []
        };

        // Sort levels by price
        const sortedLevels = Object.entries(levels)
            .map(([key, price]) => ({
                ratio: parseFloat(key.replace('level_', '')) / 1000,
                price: parseFloat(price)
            }))
            .sort((a, b) => a.price - b.price);

        // Find support and resistance levels
        sortedLevels.forEach(level => {
            const distance = Math.abs(currentPrice - level.price);
            const distancePercent = (distance / currentPrice) * 100;

            if (level.price < currentPrice && distancePercent <= 5) {
                analysis.supportLevels.push(level);
            } else if (level.price > currentPrice && distancePercent <= 5) {
                analysis.resistanceLevels.push(level);
            }

            // Key levels (0.382, 0.618, 0.5)
            if ([0.382, 0.5, 0.618].includes(level.ratio)) {
                analysis.keyLevels.push(level);
            }
        });

        // Identify trading zones
        if (analysis.supportLevels.length > 0 && analysis.resistanceLevels.length > 0) {
            const nearestSupport = analysis.supportLevels[analysis.supportLevels.length - 1];
            const nearestResistance = analysis.resistanceLevels[0];
            
            analysis.tradingZones.push({
                support: nearestSupport,
                resistance: nearestResistance,
                range: nearestResistance.price - nearestSupport.price,
                rangePercent: ((nearestResistance.price - nearestSupport.price) / nearestSupport.price) * 100
            });
        }

        return analysis;
    }

    /**
     * Save Fibonacci levels to database
     * @param {number} symbolId - Symbol ID
     * @param {string} timeframe - Timeframe
     * @param {Object} data - Fibonacci data
     */
    async saveLevels(symbolId, timeframe, data) {
        try {
            await db.query(`
                INSERT INTO fibonacci_levels (
                    symbol_id, timeframe, period_start, period_end,
                    high_price, low_price, level_236, level_382, level_500, 
                    level_618, level_786
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                ON CONFLICT (symbol_id, timeframe, period_start) 
                DO UPDATE SET
                    period_end = EXCLUDED.period_end,
                    high_price = EXCLUDED.high_price,
                    low_price = EXCLUDED.low_price,
                    level_236 = EXCLUDED.level_236,
                    level_382 = EXCLUDED.level_382,
                    level_500 = EXCLUDED.level_500,
                    level_618 = EXCLUDED.level_618,
                    level_786 = EXCLUDED.level_786
            `, [
                symbolId,
                timeframe,
                data.lowTimestamp,
                data.highTimestamp,
                data.high,
                data.low,
                data.levels.level_236,
                data.levels.level_382,
                data.levels.level_500,
                data.levels.level_618,
                data.levels.level_786
            ]);

            logger.debug(`Fibonacci levels saved for symbol ${symbolId}, timeframe ${timeframe}`);
        } catch (error) {
            logger.error('Failed to save Fibonacci levels:', error);
            throw error;
        }
    }

    /**
     * Get historical Fibonacci levels for a symbol
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe
     * @param {number} limit - Number of records to return
     * @returns {Array} Historical Fibonacci levels
     */
    async getHistoricalLevels(symbol, timeframe, limit = 10) {
        try {
            const result = await db.query(`
                SELECT fl.*, s.symbol
                FROM fibonacci_levels fl
                JOIN symbols s ON fl.symbol_id = s.id
                WHERE s.symbol = $1 AND fl.timeframe = $2
                ORDER BY fl.created_at DESC
                LIMIT $3
            `, [symbol, timeframe, limit]);

            return result.rows.map(row => ({
                id: row.id,
                symbol: row.symbol,
                timeframe: row.timeframe,
                periodStart: row.period_start,
                periodEnd: row.period_end,
                high: parseFloat(row.high_price),
                low: parseFloat(row.low_price),
                levels: {
                    level_236: parseFloat(row.level_236),
                    level_382: parseFloat(row.level_382),
                    level_500: parseFloat(row.level_500),
                    level_618: parseFloat(row.level_618),
                    level_786: parseFloat(row.level_786)
                },
                createdAt: row.created_at
            }));

        } catch (error) {
            logger.error(`Failed to get historical levels for ${symbol}:`, error);
            throw error;
        }
    }

    /**
     * Validate if price is near a Fibonacci level
     * @param {number} price - Price to check
     * @param {Object} levels - Fibonacci levels
     * @param {number} tolerance - Tolerance percentage
     * @returns {Object} Validation result
     */
    validateLevel(price, levels, tolerance = 1.0) {
        const tolerancePercent = tolerance / 100;
        
        for (const [key, levelPrice] of Object.entries(levels)) {
            const distance = Math.abs(price - levelPrice);
            const distancePercent = (distance / price) * 100;
            
            if (distancePercent <= tolerancePercent) {
                const ratio = parseFloat(key.replace('level_', '')) / 1000;
                return {
                    isValid: true,
                    level: {
                        ratio,
                        price: levelPrice,
                        distance,
                        distancePercent
                    }
                };
            }
        }

        return {
            isValid: false,
            level: null
        };
    }
}

module.exports = new FibonacciModule();
