const logger = require('../utils/logger');
const db = require('../database/connection');
const mexcService = require('../services/mexcService');
const signalGenerator = require('./signalGenerator');

class FuturesTradingModule {
    constructor() {
        this.isTradingEnabled = process.env.ENABLE_FUTURES_TRADING === 'true';
        this.maxPositions = parseInt(process.env.MAX_FUTURES_POSITIONS) || 5;
        this.riskPercentage = parseFloat(process.env.FUTURES_RISK_PERCENTAGE) || 2.0;
        this.leverage = parseInt(process.env.FUTURES_LEVERAGE) || 10;
        this.stopLossPercentage = parseFloat(process.env.FUTURES_STOP_LOSS) || 2.0;
        this.takeProfitPercentage = parseFloat(process.env.FUTURES_TAKE_PROFIT) || 4.0;
    }

    /**
     * Initialize futures trading module
     */
    async initialize() {
        try {
            if (!this.isTradingEnabled) {
                logger.info('Futures trading is disabled');
                return;
            }

            await mexcService.initialize();
            
            if (mexcService.isInitialized) {
                logger.info('Futures trading module initialized');
            } else {
                logger.warn('Futures trading module initialized but MEXC API not available');
            }
            
        } catch (error) {
            logger.error('Failed to initialize futures trading module:', error);
            // Don't throw error, just disable trading
        }
    }

    /**
     * Process trading signals and execute futures trades
     */
    async processSignals() {
        try {
            if (!this.isTradingEnabled) {
                logger.info('Futures trading is disabled, skipping signal processing');
                return;
            }

            // Get active signals
            const signals = await this.getActiveSignals();
            
            if (signals.length === 0) {
                logger.info('No active signals to process');
                return;
            }

            // Get current positions
            const positions = await this.getCurrentPositions();
            const availableSlots = this.maxPositions - positions.length;

            if (availableSlots <= 0) {
                logger.info('Maximum positions reached, skipping new trades');
                return;
            }

            // Process signals
            let processedCount = 0;
            for (const signal of signals.slice(0, availableSlots)) {
                try {
                    await this.executeSignal(signal);
                    processedCount++;
                    
                    // Add delay between trades
                    await this.delay(1000);
                    
                } catch (error) {
                    logger.error(`Failed to execute signal ${signal.id}:`, error);
                }
            }

            logger.info(`Processed ${processedCount} futures trading signals`);

        } catch (error) {
            logger.error('Failed to process futures signals:', error);
            throw error;
        }
    }

    /**
     * Get active trading signals
     */
    async getActiveSignals() {
        try {
            const query = `
                SELECT ts.*, s.symbol 
                FROM trading_signals ts
                JOIN symbols s ON ts.symbol_id = s.id
                WHERE ts.is_active = true 
                AND ts.confluence_score >= 0.8
                AND ts.signal_strength IN ('STRONG', 'MEDIUM')
                AND ts.created_at > NOW() - INTERVAL '1 hour'
                ORDER BY ts.confluence_score DESC, ts.created_at DESC
                LIMIT 10
            `;
            
            const result = await db.query(query);
            return result.rows;
            
        } catch (error) {
            logger.error('Failed to get active signals:', error);
            throw error;
        }
    }

    /**
     * Get current futures positions
     */
    async getCurrentPositions() {
        try {
            const positions = await mexcService.getFuturesPositions();
            return positions.data?.filter(pos => parseFloat(pos.position_size) > 0) || [];
            
        } catch (error) {
            logger.error('Failed to get current positions:', error);
            return [];
        }
    }

    /**
     * Execute a trading signal
     */
    async executeSignal(signal) {
        try {
            // Check if we already have a position for this symbol
            const existingPosition = await this.getPositionForSymbol(signal.symbol);
            if (existingPosition) {
                logger.info(`Position already exists for ${signal.symbol}, skipping`);
                return;
            }

            // Convert symbol format (BTCUSDT -> BTC_USDT for MEXC)
            const mexcSymbol = this.convertSymbolFormat(signal.symbol);
            
            // Get current price
            const ticker = await mexcService.getFuturesTicker(mexcSymbol);
            const currentPrice = parseFloat(ticker.data?.last_price || signal.price);

            // Calculate stop loss and take profit
            const stopLoss = this.calculateStopLoss(currentPrice, signal.signalType);
            const takeProfit = this.calculateTakeProfit(currentPrice, signal.signalType);

            // Execute trade
            const orderResult = await mexcService.placeFuturesOrder({
                symbol: mexcSymbol,
                side: signal.signal_type,
                type: 'LIMIT',
                quantity: signal.quantity || 0.01, // Default quantity
                price: currentPrice,
                leverage: this.leverage
            });

            // Save trade to database
            await this.saveTrade({
                signal_id: signal.id,
                symbol: signal.symbol,
                mexc_symbol: mexcSymbol,
                side: signal.signal_type,
                quantity: signal.quantity || 0.01,
                entry_price: currentPrice,
                stop_loss: stopLoss,
                take_profit: takeProfit,
                leverage: this.leverage,
                order_id: orderResult.data?.order_id,
                status: 'OPEN'
            });

            logger.info(`Futures trade executed: ${signal.symbol} ${signal.signal_type} @ ${currentPrice}`);

        } catch (error) {
            logger.error(`Failed to execute signal ${signal.id}:`, error);
            throw error;
        }
    }

    /**
     * Convert symbol format for MEXC
     */
    convertSymbolFormat(symbol) {
        // BTCUSDT -> BTC_USDT
        if (symbol.endsWith('USDT')) {
            const base = symbol.replace('USDT', '');
            return `${base}_USDT`;
        }
        return symbol;
    }

    /**
     * Calculate stop loss price
     */
    calculateStopLoss(entryPrice, side) {
        const percentage = this.stopLossPercentage / 100;
        if (side === 'BUY') {
            return entryPrice * (1 - percentage);
        } else {
            return entryPrice * (1 + percentage);
        }
    }

    /**
     * Calculate take profit price
     */
    calculateTakeProfit(entryPrice, side) {
        const percentage = this.takeProfitPercentage / 100;
        if (side === 'BUY') {
            return entryPrice * (1 + percentage);
        } else {
            return entryPrice * (1 - percentage);
        }
    }

    /**
     * Get position for specific symbol
     */
    async getPositionForSymbol(symbol) {
        try {
            const positions = await this.getCurrentPositions();
            const mexcSymbol = this.convertSymbolFormat(symbol);
            return positions.find(pos => pos.symbol === mexcSymbol);
        } catch (error) {
            logger.error('Failed to get position for symbol:', error);
            return null;
        }
    }

    /**
     * Save trade to database
     */
    async saveTrade(tradeData) {
        try {
            const query = `
                INSERT INTO futures_trades (
                    signal_id, symbol, mexc_symbol, side, quantity, 
                    entry_price, stop_loss, take_profit, leverage, 
                    order_id, status, created_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
                RETURNING id
            `;
            
            const values = [
                tradeData.signal_id,
                tradeData.symbol,
                tradeData.mexc_symbol,
                tradeData.side,
                tradeData.quantity,
                tradeData.entry_price,
                tradeData.stop_loss,
                tradeData.take_profit,
                tradeData.leverage,
                tradeData.order_id,
                tradeData.status
            ];
            
            const result = await db.query(query, values);
            return result.rows[0].id;
            
        } catch (error) {
            logger.error('Failed to save trade:', error);
            throw error;
        }
    }

    /**
     * Monitor and manage open positions
     */
    async monitorPositions() {
        try {
            if (!this.isTradingEnabled) {
                return;
            }

            const openTrades = await this.getOpenTrades();
            
            for (const trade of openTrades) {
                try {
                    await this.checkTradeStatus(trade);
                } catch (error) {
                    logger.error(`Failed to check trade ${trade.id}:`, error);
                }
            }

        } catch (error) {
            logger.error('Failed to monitor positions:', error);
        }
    }

    /**
     * Get open trades from database
     */
    async getOpenTrades() {
        try {
            const query = `
                SELECT * FROM futures_trades 
                WHERE status = 'OPEN' 
                ORDER BY created_at DESC
            `;
            
            const result = await db.query(query);
            return result.rows;
            
        } catch (error) {
            logger.error('Failed to get open trades:', error);
            return [];
        }
    }

    /**
     * Check trade status and update if needed
     */
    async checkTradeStatus(trade) {
        try {
            // Get current position
            const position = await this.getPositionForSymbol(trade.symbol);
            
            if (!position) {
                // Position closed, update trade status
                await this.updateTradeStatus(trade.id, 'CLOSED');
                logger.info(`Trade ${trade.id} closed: ${trade.symbol}`);
                return;
            }

            // Check stop loss and take profit
            const currentPrice = parseFloat(position.mark_price);
            const shouldClose = this.shouldClosePosition(trade, currentPrice);
            
            if (shouldClose) {
                await this.closePosition(trade, position);
            }

        } catch (error) {
            logger.error(`Failed to check trade status ${trade.id}:`, error);
        }
    }

    /**
     * Check if position should be closed
     */
    shouldClosePosition(trade, currentPrice) {
        if (trade.side === 'BUY') {
            return currentPrice <= trade.stop_loss || currentPrice >= trade.take_profit;
        } else {
            return currentPrice >= trade.stop_loss || currentPrice <= trade.take_profit;
        }
    }

    /**
     * Close position
     */
    async closePosition(trade, position) {
        try {
            await mexcService.closeFuturesPosition(
                trade.mexc_symbol,
                trade.side,
                position.position_size
            );
            
            await this.updateTradeStatus(trade.id, 'CLOSED');
            logger.info(`Position closed: ${trade.symbol} @ ${position.mark_price}`);

        } catch (error) {
            logger.error(`Failed to close position ${trade.id}:`, error);
        }
    }

    /**
     * Update trade status
     */
    async updateTradeStatus(tradeId, status) {
        try {
            const query = `
                UPDATE futures_trades 
                SET status = $1, updated_at = NOW() 
                WHERE id = $2
            `;
            
            await db.query(query, [status, tradeId]);
            
        } catch (error) {
            logger.error('Failed to update trade status:', error);
        }
    }

    /**
     * Get trading statistics
     */
    async getTradingStats() {
        try {
            const query = `
                SELECT 
                    COUNT(*) as total_trades,
                    COUNT(CASE WHEN status = 'OPEN' THEN 1 END) as open_trades,
                    COUNT(CASE WHEN status = 'CLOSED' THEN 1 END) as closed_trades,
                    AVG(CASE WHEN status = 'CLOSED' THEN 
                        CASE WHEN side = 'BUY' THEN 
                            (exit_price - entry_price) / entry_price * 100
                        ELSE 
                            (entry_price - exit_price) / entry_price * 100
                        END
                    END) as avg_profit_percent
                FROM futures_trades
                WHERE created_at > NOW() - INTERVAL '24 hours'
            `;
            
            const result = await db.query(query);
            return result.rows[0];
            
        } catch (error) {
            logger.error('Failed to get trading stats:', error);
            return null;
        }
    }

    /**
     * Emergency close all positions
     */
    async emergencyCloseAll() {
        try {
            logger.warn('Emergency close all positions initiated');
            const result = await mexcService.closeAllPositions();
            logger.warn(`Emergency close completed: ${result.closed} positions closed`);
            return result;
        } catch (error) {
            logger.error('Emergency close failed:', error);
            throw error;
        }
    }

    /**
     * Utility function for delays
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

module.exports = new FuturesTradingModule();
