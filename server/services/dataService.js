const cron = require('node-cron');
const logger = require('../utils/logger');
const db = require('../database/connection');
const binanceService = require('./binanceService');
const signalGenerator = require('../modules/signalGenerator');

class DataService {
    constructor() {
        this.isRunning = false;
        this.updateInterval = parseInt(process.env.UPDATE_INTERVAL_MINUTES) || 5;
        this.maxSymbols = parseInt(process.env.MAX_SYMBOLS) || 50;
        this.historicalCandles = parseInt(process.env.HISTORICAL_CANDLES) || 500;
        this.timeframes = ['1h', '4h', '1d'];
        this.symbols = [];
        this.lastUpdate = null;
    }

    /**
     * Start the data collection service
     */
    start() {
        if (this.isRunning) {
            logger.warn('Data service is already running');
            return;
        }

        this.isRunning = true;
        logger.info('Starting data collection service');

        // Load active symbols
        this.loadSymbols();

        // Start cron job for data updates
        this.scheduleDataUpdates();

        // Start cron job for signal generation
        this.scheduleSignalGeneration();

        // Start cron job for cleanup
        this.scheduleCleanup();

        logger.info('Data collection service started successfully');
    }

    /**
     * Stop the data collection service
     */
    stop() {
        if (!this.isRunning) {
            logger.warn('Data service is not running');
            return;
        }

        this.isRunning = false;
        cron.getTasks().forEach(task => task.destroy());
        logger.info('Data collection service stopped');
    }

    /**
     * Load active symbols from database
     */
    async loadSymbols() {
        try {
            const result = await db.query(
                'SELECT symbol FROM symbols WHERE is_active = true ORDER BY symbol LIMIT $1',
                [this.maxSymbols]
            );

            this.symbols = result.rows.map(row => row.symbol);
            logger.info(`Loaded ${this.symbols.length} active symbols`);

        } catch (error) {
            logger.error('Failed to load symbols:', error);
        }
    }

    /**
     * Schedule data updates
     */
    scheduleDataUpdates() {
        // Update data every 5 minutes
        cron.schedule(`*/${this.updateInterval} * * * *`, async () => {
            if (this.isRunning) {
                await this.updateAllData();
            }
        });

        logger.info(`Scheduled data updates every ${this.updateInterval} minutes`);
    }

    /**
     * Schedule signal generation
     */
    scheduleSignalGeneration() {
        // Generate signals every 15 minutes
        cron.schedule('*/15 * * * *', async () => {
            if (this.isRunning) {
                await this.generateAllSignals();
            }
        });

        logger.info('Scheduled signal generation every 15 minutes');
    }

    /**
     * Schedule cleanup tasks
     */
    scheduleCleanup() {
        // Cleanup expired signals every hour
        cron.schedule('0 * * * *', async () => {
            if (this.isRunning) {
                await this.cleanupExpiredData();
            }
        });

        // Cleanup old analysis data daily
        cron.schedule('0 2 * * *', async () => {
            if (this.isRunning) {
                await this.cleanupOldData();
            }
        });

        logger.info('Scheduled cleanup tasks');
    }

    /**
     * Update all data for all symbols
     */
    async updateAllData() {
        const startTime = Date.now();
        logger.info('Starting data update cycle');

        try {
            // Reload symbols in case new ones were added
            await this.loadSymbols();

            if (this.symbols.length === 0) {
                logger.warn('No active symbols to update');
                return;
            }

            let successCount = 0;
            let errorCount = 0;

            // Update data for each symbol and timeframe
            for (const symbol of this.symbols) {
                for (const timeframe of this.timeframes) {
                    try {
                        await this.updateSymbolData(symbol, timeframe);
                        successCount++;
                    } catch (error) {
                        errorCount++;
                        logger.error(`Failed to update ${symbol} ${timeframe}:`, error.message);
                    }
                }
            }

            this.lastUpdate = new Date();
            const duration = Date.now() - startTime;

            logger.info(`Data update cycle completed`, {
                duration: `${duration}ms`,
                symbols: this.symbols.length,
                timeframes: this.timeframes.length,
                success: successCount,
                errors: errorCount
            });

        } catch (error) {
            logger.error('Data update cycle failed:', error);
        }
    }

    /**
     * Update data for a specific symbol and timeframe
     */
    async updateSymbolData(symbol, timeframe) {
        try {
            // Get symbol ID
            const symbolResult = await db.query(
                'SELECT id FROM symbols WHERE symbol = $1 AND is_active = true',
                [symbol]
            );

            if (symbolResult.rows.length === 0) {
                throw new Error(`Symbol ${symbol} not found or inactive`);
            }

            const symbolId = symbolResult.rows[0].id;

            // Get OHLCV data from Binance
            const ohlcvData = await binanceService.getOHLCV(symbol, timeframe, this.historicalCandles);

            if (ohlcvData.length === 0) {
                throw new Error(`No data received for ${symbol} ${timeframe}`);
            }

            // Get 24hr stats for taker buy volume
            const stats24hr = await binanceService.get24hrStats(symbol);

            // Prepare data for insertion
            const insertData = ohlcvData.map(candle => [
                symbolId,
                timeframe,
                candle.timestamp,
                candle.open,
                candle.high,
                candle.low,
                candle.close,
                candle.volume,
                null, // taker_buy_volume - not available in OHLCV
                null  // taker_buy_quote_volume - not available in OHLCV
            ]);

            // Insert/update OHLCV data
            await db.query(`
                INSERT INTO ohlcv_data (
                    symbol_id, timeframe, timestamp, open, high, low, close, volume,
                    taker_buy_volume, taker_buy_quote_volume
                ) VALUES ${insertData.map((_, i) => `($${i * 10 + 1}, $${i * 10 + 2}, $${i * 10 + 3}, $${i * 10 + 4}, $${i * 10 + 5}, $${i * 10 + 6}, $${i * 10 + 7}, $${i * 10 + 8}, $${i * 10 + 9}, $${i * 10 + 10})`).join(', ')}
                ON CONFLICT (symbol_id, timeframe, timestamp) 
                DO UPDATE SET
                    open = EXCLUDED.open,
                    high = EXCLUDED.high,
                    low = EXCLUDED.low,
                    close = EXCLUDED.close,
                    volume = EXCLUDED.volume,
                    taker_buy_volume = EXCLUDED.taker_buy_volume,
                    taker_buy_quote_volume = EXCLUDED.taker_buy_quote_volume
            `, insertData.flat());

            logger.debug(`Updated ${symbol} ${timeframe}: ${ohlcvData.length} candles`);

        } catch (error) {
            logger.error(`Failed to update ${symbol} ${timeframe}:`, error);
            throw error;
        }
    }

    /**
     * Generate signals for all symbols
     */
    async generateAllSignals() {
        const startTime = Date.now();
        logger.info('Starting signal generation cycle');

        try {
            let totalSignals = 0;
            let errorCount = 0;

            for (const symbol of this.symbols) {
                for (const timeframe of this.timeframes) {
                    try {
                        const signals = await signalGenerator.generateSignals(symbol, timeframe);
                        totalSignals += signals.length;
                    } catch (error) {
                        errorCount++;
                        logger.error(`Signal generation failed for ${symbol} ${timeframe}:`, error.message);
                    }
                }
            }

            const duration = Date.now() - startTime;
            logger.info(`Signal generation cycle completed`, {
                duration: `${duration}ms`,
                totalSignals,
                errors: errorCount
            });

        } catch (error) {
            logger.error('Signal generation cycle failed:', error);
        }
    }

    /**
     * Cleanup expired data
     */
    async cleanupExpiredData() {
        try {
            // Deactivate expired signals
            await signalGenerator.deactivateExpiredSignals();

            // Cleanup old market cache
            await db.query(`
                DELETE FROM market_cache 
                WHERE expires_at < NOW()
            `);

            logger.info('Cleanup completed');

        } catch (error) {
            logger.error('Cleanup failed:', error);
        }
    }

    /**
     * Cleanup old analysis data
     */
    async cleanupOldData() {
        try {
            // Keep only last 7 days of analysis data
            const cutoffDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

            // Cleanup old Smart Money analysis
            const smartMoneyResult = await db.query(`
                DELETE FROM smart_money_analysis 
                WHERE created_at < $1
            `, [cutoffDate]);

            // Cleanup old Fibonacci levels (keep more historical data)
            const fibonacciCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
            const fibonacciResult = await db.query(`
                DELETE FROM fibonacci_levels 
                WHERE created_at < $1
            `, [fibonacciCutoff]);

            // Cleanup old OHLCV data (keep 30 days)
            const ohlcvResult = await db.query(`
                DELETE FROM ohlcv_data 
                WHERE created_at < $1
            `, [fibonacciCutoff]);

            logger.info('Old data cleanup completed', {
                smartMoneyDeleted: smartMoneyResult.rowCount,
                fibonacciDeleted: fibonacciResult.rowCount,
                ohlcvDeleted: ohlcvResult.rowCount
            });

        } catch (error) {
            logger.error('Old data cleanup failed:', error);
        }
    }

    /**
     * Get service status
     */
    getStatus() {
        return {
            isRunning: this.isRunning,
            symbolsCount: this.symbols.length,
            timeframes: this.timeframes,
            updateInterval: this.updateInterval,
            lastUpdate: this.lastUpdate,
            nextUpdate: this.getNextUpdateTime()
        };
    }

    /**
     * Get next update time
     */
    getNextUpdateTime() {
        if (!this.lastUpdate) return null;
        
        const nextUpdate = new Date(this.lastUpdate.getTime() + this.updateInterval * 60 * 1000);
        return nextUpdate;
    }

    /**
     * Force update for specific symbol
     */
    async forceUpdateSymbol(symbol, timeframe = null) {
        try {
            if (timeframe) {
                await this.updateSymbolData(symbol, timeframe);
            } else {
                for (const tf of this.timeframes) {
                    await this.updateSymbolData(symbol, tf);
                }
            }

            logger.info(`Force update completed for ${symbol}${timeframe ? ` ${timeframe}` : ''}`);

        } catch (error) {
            logger.error(`Force update failed for ${symbol}:`, error);
            throw error;
        }
    }

    /**
     * Add symbol to monitoring
     */
    async addSymbol(symbol) {
        try {
            // Check if symbol exists in database
            const result = await db.query(
                'SELECT id FROM symbols WHERE symbol = $1',
                [symbol]
            );

            if (result.rows.length === 0) {
                throw new Error(`Symbol ${symbol} not found in database`);
            }

            // Add to active symbols if not already there
            if (!this.symbols.includes(symbol)) {
                this.symbols.push(symbol);
                logger.info(`Added ${symbol} to monitoring`);
            }

        } catch (error) {
            logger.error(`Failed to add symbol ${symbol}:`, error);
            throw error;
        }
    }

    /**
     * Remove symbol from monitoring
     */
    removeSymbol(symbol) {
        const index = this.symbols.indexOf(symbol);
        if (index > -1) {
            this.symbols.splice(index, 1);
            logger.info(`Removed ${symbol} from monitoring`);
        }
    }
}

module.exports = new DataService();
