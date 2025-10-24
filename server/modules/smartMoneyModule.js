const logger = require('../utils/logger');
const db = require('../database/connection');

class SmartMoneyModule {
    constructor() {
        this.volumeThreshold = parseFloat(process.env.VOLUME_THRESHOLD) || 1.5;
        this.buySellRatio = parseFloat(process.env.BUY_SELL_RATIO) || 1.2;
        this.volumeProfileBins = 20; // Number of price bins for volume profile
        this.accumulationPeriod = 20; // Period for accumulation/distribution analysis
    }

    /**
     * Analyze Smart Money activity for a symbol
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe (1h, 4h, 1d)
     * @param {number} period - Number of candles to analyze
     * @returns {Object} Smart Money analysis result
     */
    async analyzeSmartMoney(symbol, timeframe, period = 100) {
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

            // Get OHLCV data with taker buy volume
            const ohlcvResult = await db.query(`
                SELECT timestamp, open, high, low, close, volume, 
                       taker_buy_volume, taker_buy_quote_volume
                FROM ohlcv_data 
                WHERE symbol_id = $1 AND timeframe = $2 
                ORDER BY timestamp DESC 
                LIMIT $3
            `, [symbolId, timeframe, period]);

            if (ohlcvResult.rows.length < 50) {
                throw new Error(`Insufficient data for ${symbol} ${timeframe}`);
            }

            const data = ohlcvResult.rows.reverse(); // Oldest first
            const currentCandle = data[data.length - 1];
            const currentPrice = parseFloat(currentCandle.close);

            // Calculate volume analysis
            const volumeAnalysis = this.analyzeVolume(data);
            
            // Calculate taker buy/sell analysis
            const takerAnalysis = this.analyzeTakerVolume(data);
            
            // Calculate accumulation/distribution
            const accumulationAnalysis = this.analyzeAccumulationDistribution(data);
            
            // Calculate volume profile
            const volumeProfile = this.calculateVolumeProfile(data);
            
            // Calculate smart money price
            const smartMoneyPrice = this.calculateSmartMoneyPrice(data, volumeProfile);
            
            // Determine smart money activity
            const smartMoneyActivity = this.determineSmartMoneyActivity(
                volumeAnalysis,
                takerAnalysis,
                accumulationAnalysis,
                currentPrice,
                smartMoneyPrice
            );

            const result = {
                symbol,
                timeframe,
                timestamp: currentCandle.timestamp,
                currentPrice,
                smartMoneyPrice,
                priceAboveSmartMoney: currentPrice > smartMoneyPrice,
                volumeAnalysis,
                takerAnalysis,
                accumulationAnalysis,
                volumeProfile,
                smartMoneyActivity,
                confluence: this.calculateConfluence(volumeAnalysis, takerAnalysis, accumulationAnalysis)
            };

            // Save to database
            await this.saveAnalysis(symbolId, timeframe, result);

            return result;

        } catch (error) {
            logger.error(`Smart Money analysis failed for ${symbol}:`, error);
            throw error;
        }
    }

    /**
     * Analyze volume patterns
     * @param {Array} data - OHLCV data
     * @returns {Object} Volume analysis
     */
    analyzeVolume(data) {
        const volumes = data.map(candle => parseFloat(candle.volume));
        const currentVolume = volumes[volumes.length - 1];
        
        // Calculate moving averages
        const sma20 = this.calculateSMA(volumes, 20);
        const sma50 = this.calculateSMA(volumes, 50);
        
        // Calculate volume ratios
        const volumeRatio = currentVolume / sma20;
        const volumeRatio50 = currentVolume / sma50;
        
        // Calculate volume trend
        const volumeTrend = this.calculateTrend(volumes.slice(-10));
        
        // Detect volume spikes
        const volumeSpikes = this.detectVolumeSpikes(volumes, sma20);
        
        return {
            currentVolume,
            sma20,
            sma50,
            volumeRatio,
            volumeRatio50,
            volumeTrend,
            volumeSpikes,
            isAboveThreshold: volumeRatio >= this.volumeThreshold,
            isSignificant: volumeRatio >= 2.0
        };
    }

    /**
     * Analyze taker buy/sell volume
     * @param {Array} data - OHLCV data with taker volumes
     * @returns {Object} Taker analysis
     */
    analyzeTakerVolume(data) {
        const takerBuyVolumes = data.map(candle => parseFloat(candle.taker_buy_volume || 0));
        const takerBuyQuoteVolumes = data.map(candle => parseFloat(candle.taker_buy_quote_volume || 0));
        const totalVolumes = data.map(candle => parseFloat(candle.volume));
        
        // Calculate taker buy ratios
        const takerBuyRatios = takerBuyVolumes.map((buyVol, index) => {
            const totalVol = totalVolumes[index];
            return totalVol > 0 ? buyVol / totalVol : 0;
        });
        
        const currentTakerBuyRatio = takerBuyRatios[takerBuyRatios.length - 1];
        const avgTakerBuyRatio = this.calculateSMA(takerBuyRatios, 20);
        
        // Calculate buy/sell pressure
        const buyPressure = this.calculateBuyPressure(takerBuyRatios);
        
        // Calculate taker volume trend
        const takerTrend = this.calculateTrend(takerBuyRatios.slice(-10));
        
        return {
            currentTakerBuyRatio,
            avgTakerBuyRatio,
            buyPressure,
            takerTrend,
            isBuyingPressure: currentTakerBuyRatio > this.buySellRatio,
            isStrongBuying: currentTakerBuyRatio > 0.7
        };
    }

    /**
     * Analyze accumulation/distribution patterns
     * @param {Array} data - OHLCV data
     * @returns {Object} Accumulation analysis
     */
    analyzeAccumulationDistribution(data) {
        const adLine = this.calculateAccumulationDistributionLine(data);
        const adTrend = this.calculateTrend(adLine.slice(-this.accumulationPeriod));
        
        // Calculate accumulation score (-1 to 1)
        const accumulationScore = this.calculateAccumulationScore(adLine);
        
        // Calculate distribution score (-1 to 1)
        const distributionScore = this.calculateDistributionScore(adLine);
        
        // Detect accumulation/distribution phases
        const phase = this.detectAccumulationPhase(adLine, accumulationScore, distributionScore);
        
        return {
            adLine: adLine[adLine.length - 1],
            adTrend,
            accumulationScore,
            distributionScore,
            phase,
            isAccumulating: accumulationScore > 0.3,
            isDistributing: distributionScore > 0.3
        };
    }

    /**
     * Calculate volume profile
     * @param {Array} data - OHLCV data
     * @returns {Object} Volume profile
     */
    calculateVolumeProfile(data) {
        const prices = [];
        const volumes = [];
        
        data.forEach(candle => {
            const high = parseFloat(candle.high);
            const low = parseFloat(candle.low);
            const volume = parseFloat(candle.volume);
            
            // Add volume to price range
            const priceRange = high - low;
            const binSize = priceRange / this.volumeProfileBins;
            
            for (let i = 0; i < this.volumeProfileBins; i++) {
                const price = low + (i * binSize);
                prices.push(price);
                volumes.push(volume / this.volumeProfileBins);
            }
        });
        
        // Find volume-weighted average price (VWAP)
        const vwap = this.calculateVWAP(data);
        
        // Find price at maximum volume
        const maxVolumeIndex = volumes.indexOf(Math.max(...volumes));
        const priceAtMaxVolume = prices[maxVolumeIndex];
        
        // Calculate volume distribution
        const totalVolume = volumes.reduce((sum, vol) => sum + vol, 0);
        const volumeDistribution = volumes.map(vol => vol / totalVolume);
        
        return {
            prices,
            volumes,
            vwap,
            priceAtMaxVolume,
            volumeDistribution,
            totalVolume
        };
    }

    /**
     * Calculate smart money price
     * @param {Array} data - OHLCV data
     * @param {Object} volumeProfile - Volume profile data
     * @returns {number} Smart money price
     */
    calculateSmartMoneyPrice(data, volumeProfile) {
        // Weight the price by volume and taker buy ratio
        let weightedPrice = 0;
        let totalWeight = 0;
        
        data.slice(-20).forEach(candle => {
            const close = parseFloat(candle.close);
            const volume = parseFloat(candle.volume);
            const takerBuyRatio = parseFloat(candle.taker_buy_volume || 0) / volume;
            
            // Weight by volume and buying pressure
            const weight = volume * (1 + takerBuyRatio);
            weightedPrice += close * weight;
            totalWeight += weight;
        });
        
        return totalWeight > 0 ? weightedPrice / totalWeight : parseFloat(data[data.length - 1].close);
    }

    /**
     * Determine smart money activity
     * @param {Object} volumeAnalysis - Volume analysis
     * @param {Object} takerAnalysis - Taker analysis
     * @param {Object} accumulationAnalysis - Accumulation analysis
     * @param {number} currentPrice - Current price
     * @param {number} smartMoneyPrice - Smart money price
     * @returns {Object} Smart money activity
     */
    determineSmartMoneyActivity(volumeAnalysis, takerAnalysis, accumulationAnalysis, currentPrice, smartMoneyPrice) {
        const conditions = {
            highVolume: volumeAnalysis.isAboveThreshold,
            significantVolume: volumeAnalysis.isSignificant,
            buyingPressure: takerAnalysis.isBuyingPressure,
            strongBuying: takerAnalysis.isStrongBuying,
            accumulating: accumulationAnalysis.isAccumulating,
            distributing: accumulationAnalysis.isDistributing,
            priceAboveSmartMoney: currentPrice > smartMoneyPrice
        };
        
        // Calculate activity score
        const score = Object.values(conditions).filter(Boolean).length;
        
        let activity = 'NEUTRAL';
        if (score >= 5) {
            activity = 'STRONG_ACCUMULATION';
        } else if (score >= 3) {
            activity = 'ACCUMULATION';
        } else if (conditions.distributing && conditions.highVolume) {
            activity = 'DISTRIBUTION';
        } else if (score <= 1) {
            activity = 'WEAK';
        }
        
        return {
            activity,
            score,
            conditions,
            confidence: score / Object.keys(conditions).length
        };
    }

    /**
     * Calculate confluence score
     * @param {Object} volumeAnalysis - Volume analysis
     * @param {Object} takerAnalysis - Taker analysis
     * @param {Object} accumulationAnalysis - Accumulation analysis
     * @returns {number} Confluence score (0-1)
     */
    calculateConfluence(volumeAnalysis, takerAnalysis, accumulationAnalysis) {
        let confluence = 0;
        
        // Volume confluence
        if (volumeAnalysis.isAboveThreshold) confluence += 0.3;
        if (volumeAnalysis.isSignificant) confluence += 0.2;
        
        // Taker confluence
        if (takerAnalysis.isBuyingPressure) confluence += 0.2;
        if (takerAnalysis.isStrongBuying) confluence += 0.1;
        
        // Accumulation confluence
        if (accumulationAnalysis.isAccumulating) confluence += 0.2;
        
        return Math.min(confluence, 1.0);
    }

    // Helper methods
    calculateSMA(data, period) {
        if (data.length < period) return data[data.length - 1];
        const sum = data.slice(-period).reduce((a, b) => a + b, 0);
        return sum / period;
    }

    calculateTrend(data) {
        if (data.length < 2) return 0;
        const first = data[0];
        const last = data[data.length - 1];
        return (last - first) / first;
    }

    detectVolumeSpikes(volumes, sma) {
        return volumes.map(vol => vol > sma * 2);
    }

    calculateBuyPressure(takerBuyRatios) {
        const recent = takerBuyRatios.slice(-10);
        return recent.reduce((sum, ratio) => sum + ratio, 0) / recent.length;
    }

    calculateAccumulationDistributionLine(data) {
        const adLine = [];
        let ad = 0;
        
        data.forEach(candle => {
            const high = parseFloat(candle.high);
            const low = parseFloat(candle.low);
            const close = parseFloat(candle.close);
            const volume = parseFloat(candle.volume);
            
            const clv = ((close - low) - (high - close)) / (high - low);
            ad += clv * volume;
            adLine.push(ad);
        });
        
        return adLine;
    }

    calculateAccumulationScore(adLine) {
        if (adLine.length < 2) return 0;
        const recent = adLine.slice(-this.accumulationPeriod);
        const trend = this.calculateTrend(recent);
        return Math.max(0, trend);
    }

    calculateDistributionScore(adLine) {
        if (adLine.length < 2) return 0;
        const recent = adLine.slice(-this.accumulationPeriod);
        const trend = this.calculateTrend(recent);
        return Math.max(0, -trend);
    }

    detectAccumulationPhase(adLine, accumulationScore, distributionScore) {
        if (accumulationScore > 0.5) return 'ACCUMULATION';
        if (distributionScore > 0.5) return 'DISTRIBUTION';
        if (accumulationScore > 0.2) return 'WEAK_ACCUMULATION';
        if (distributionScore > 0.2) return 'WEAK_DISTRIBUTION';
        return 'NEUTRAL';
    }

    calculateVWAP(data) {
        let totalVolume = 0;
        let totalPriceVolume = 0;
        
        data.forEach(candle => {
            const high = parseFloat(candle.high);
            const low = parseFloat(candle.low);
            const close = parseFloat(candle.close);
            const volume = parseFloat(candle.volume);
            
            const typicalPrice = (high + low + close) / 3;
            totalPriceVolume += typicalPrice * volume;
            totalVolume += volume;
        });
        
        return totalVolume > 0 ? totalPriceVolume / totalVolume : 0;
    }

    /**
     * Save analysis to database
     * @param {number} symbolId - Symbol ID
     * @param {string} timeframe - Timeframe
     * @param {Object} data - Analysis data
     */
    async saveAnalysis(symbolId, timeframe, data) {
        try {
            await db.query(`
                INSERT INTO smart_money_analysis (
                    symbol_id, timeframe, timestamp, volume_ratio, taker_buy_ratio,
                    smart_money_price, current_price, price_above_smart_money,
                    accumulation_score, distribution_score, volume_profile
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                ON CONFLICT (symbol_id, timeframe, timestamp) 
                DO UPDATE SET
                    volume_ratio = EXCLUDED.volume_ratio,
                    taker_buy_ratio = EXCLUDED.taker_buy_ratio,
                    smart_money_price = EXCLUDED.smart_money_price,
                    current_price = EXCLUDED.current_price,
                    price_above_smart_money = EXCLUDED.price_above_smart_money,
                    accumulation_score = EXCLUDED.accumulation_score,
                    distribution_score = EXCLUDED.distribution_score,
                    volume_profile = EXCLUDED.volume_profile
            `, [
                symbolId,
                timeframe,
                data.timestamp,
                data.volumeAnalysis.volumeRatio,
                data.takerAnalysis.currentTakerBuyRatio,
                data.smartMoneyPrice,
                data.currentPrice,
                data.priceAboveSmartMoney,
                data.accumulationAnalysis.accumulationScore,
                data.accumulationAnalysis.distributionScore,
                JSON.stringify(data.volumeProfile)
            ]);

            logger.debug(`Smart Money analysis saved for symbol ${symbolId}, timeframe ${timeframe}`);
        } catch (error) {
            logger.error('Failed to save Smart Money analysis:', error);
            throw error;
        }
    }

    /**
     * Get historical Smart Money analysis
     * @param {string} symbol - Trading symbol
     * @param {string} timeframe - Timeframe
     * @param {number} limit - Number of records to return
     * @returns {Array} Historical analysis
     */
    async getHistoricalAnalysis(symbol, timeframe, limit = 10) {
        try {
            const result = await db.query(`
                SELECT sma.*, s.symbol
                FROM smart_money_analysis sma
                JOIN symbols s ON sma.symbol_id = s.id
                WHERE s.symbol = $1 AND sma.timeframe = $2
                ORDER BY sma.timestamp DESC
                LIMIT $3
            `, [symbol, timeframe, limit]);

            return result.rows.map(row => ({
                id: row.id,
                symbol: row.symbol,
                timeframe: row.timeframe,
                timestamp: row.timestamp,
                volumeRatio: parseFloat(row.volume_ratio),
                takerBuyRatio: parseFloat(row.taker_buy_ratio),
                smartMoneyPrice: parseFloat(row.smart_money_price),
                currentPrice: parseFloat(row.current_price),
                priceAboveSmartMoney: row.price_above_smart_money,
                accumulationScore: parseFloat(row.accumulation_score),
                distributionScore: parseFloat(row.distribution_score),
                volumeProfile: row.volume_profile,
                createdAt: row.created_at
            }));

        } catch (error) {
            logger.error(`Failed to get historical analysis for ${symbol}:`, error);
            throw error;
        }
    }
}

module.exports = new SmartMoneyModule();
