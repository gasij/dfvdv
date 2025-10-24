const express = require('express');
const router = express.Router();
const { validate, schemas } = require('../utils/validation');
const db = require('../database/connection');
const binanceService = require('../services/binanceService');
const logger = require('../utils/logger');

/**
 * @route GET /api/symbols
 * @desc Get all trading symbols
 * @access Public
 */
router.get('/', async (req, res) => {
    try {
        const { active = 'true', page = 1, limit = 50 } = req.query;

        let query = 'SELECT * FROM symbols';
        const params = [];
        let paramCount = 0;

        if (active !== 'all') {
            query += ' WHERE is_active = $1';
            params.push(active === 'true');
            paramCount = 1;
        }

        query += ' ORDER BY symbol ASC';

        // Add pagination
        const offset = (parseInt(page) - 1) * parseInt(limit);
        query += ` LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        params.push(parseInt(limit), offset);

        const result = await db.query(query, params);

        // Get total count
        let countQuery = 'SELECT COUNT(*) as total FROM symbols';
        if (active !== 'all') {
            countQuery += ' WHERE is_active = $1';
        }

        const countResult = await db.query(countQuery, active !== 'all' ? [active === 'true'] : []);
        const total = parseInt(countResult.rows[0].total);

        const symbols = result.rows.map(row => ({
            id: row.id,
            symbol: row.symbol,
            baseAsset: row.base_asset,
            quoteAsset: row.quote_asset,
            isActive: row.is_active,
            createdAt: row.created_at,
            updatedAt: row.updated_at
        }));

        res.json({
            success: true,
            data: symbols,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit))
            }
        });

    } catch (error) {
        logger.error('Failed to get symbols:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/symbols/:symbol
 * @desc Get specific symbol details
 * @access Public
 */
router.get('/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;

        const result = await db.query(
            'SELECT * FROM symbols WHERE symbol = $1',
            [symbol]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Symbol not found'
            });
        }

        const symbolData = result.rows[0];

        res.json({
            success: true,
            data: {
                id: symbolData.id,
                symbol: symbolData.symbol,
                baseAsset: symbolData.base_asset,
                quoteAsset: symbolData.quote_asset,
                isActive: symbolData.is_active,
                createdAt: symbolData.created_at,
                updatedAt: symbolData.updated_at
            }
        });

    } catch (error) {
        logger.error(`Failed to get symbol ${req.params.symbol}:`, error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/symbols
 * @desc Add new trading symbol
 * @access Public
 */
router.post('/', async (req, res) => {
    try {
        const { symbol, baseAsset, quoteAsset } = req.body;

        // Validate symbol format
        if (!symbol || !symbol.match(/^[A-Z]{3,10}USDT$/)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid symbol format. Must be like BTCUSDT, ETHUSDT'
            });
        }

        // Check if symbol already exists
        const existingSymbol = await db.query(
            'SELECT id FROM symbols WHERE symbol = $1',
            [symbol]
        );

        if (existingSymbol.rows.length > 0) {
            return res.status(409).json({
                success: false,
                error: 'Symbol already exists'
            });
        }

        // Add symbol to database
        const result = await db.query(`
            INSERT INTO symbols (symbol, base_asset, quote_asset)
            VALUES ($1, $2, $3)
            RETURNING *
        `, [symbol, baseAsset || symbol.replace('USDT', ''), quoteAsset || 'USDT']);

        res.status(201).json({
            success: true,
            message: 'Symbol added successfully',
            data: {
                id: result.rows[0].id,
                symbol: result.rows[0].symbol,
                baseAsset: result.rows[0].base_asset,
                quoteAsset: result.rows[0].quote_asset,
                isActive: result.rows[0].is_active,
                createdAt: result.rows[0].created_at
            }
        });

    } catch (error) {
        logger.error('Failed to add symbol:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route PUT /api/symbols/:symbol
 * @desc Update symbol status
 * @access Public
 */
router.put('/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        const { isActive } = req.body;

        if (typeof isActive !== 'boolean') {
            return res.status(400).json({
                success: false,
                error: 'isActive must be a boolean value'
            });
        }

        const result = await db.query(
            'UPDATE symbols SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE symbol = $2 RETURNING *',
            [isActive, symbol]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Symbol not found'
            });
        }

        res.json({
            success: true,
            message: 'Symbol updated successfully',
            data: {
                id: result.rows[0].id,
                symbol: result.rows[0].symbol,
                baseAsset: result.rows[0].base_asset,
                quoteAsset: result.rows[0].quote_asset,
                isActive: result.rows[0].is_active,
                updatedAt: result.rows[0].updated_at
            }
        });

    } catch (error) {
        logger.error(`Failed to update symbol ${req.params.symbol}:`, error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route DELETE /api/symbols/:symbol
 * @desc Delete symbol (soft delete)
 * @access Public
 */
router.delete('/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;

        const result = await db.query(
            'UPDATE symbols SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE symbol = $1 RETURNING *',
            [symbol]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Symbol not found'
            });
        }

        res.json({
            success: true,
            message: 'Symbol deactivated successfully',
            data: {
                id: result.rows[0].id,
                symbol: result.rows[0].symbol,
                isActive: result.rows[0].is_active,
                updatedAt: result.rows[0].updated_at
            }
        });

    } catch (error) {
        logger.error(`Failed to delete symbol ${req.params.symbol}:`, error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/symbols/sync
 * @desc Sync symbols from Binance
 * @access Public
 */
router.post('/sync', async (req, res) => {
    try {
        // Get symbols from Binance
        const binanceSymbols = await binanceService.getSymbols();
        
        let addedCount = 0;
        let updatedCount = 0;

        for (const binanceSymbol of binanceSymbols) {
            try {
                // Check if symbol exists
                const existingSymbol = await db.query(
                    'SELECT id, is_active FROM symbols WHERE symbol = $1',
                    [binanceSymbol.symbol]
                );

                if (existingSymbol.rows.length > 0) {
                    // Update existing symbol
                    const symbol = existingSymbol.rows[0];
                    if (!symbol.is_active) {
                        await db.query(
                            'UPDATE symbols SET is_active = true, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
                            [symbol.id]
                        );
                        updatedCount++;
                    }
                } else {
                    // Add new symbol
                    await db.query(`
                        INSERT INTO symbols (symbol, base_asset, quote_asset, is_active)
                        VALUES ($1, $2, $3, true)
                    `, [binanceSymbol.symbol, binanceSymbol.base, binanceSymbol.quote]);
                    addedCount++;
                }
            } catch (error) {
                logger.error(`Failed to sync symbol ${binanceSymbol.symbol}:`, error);
            }
        }

        res.json({
            success: true,
            message: 'Symbols synced successfully',
            data: {
                total: binanceSymbols.length,
                added: addedCount,
                updated: updatedCount
            }
        });

    } catch (error) {
        logger.error('Failed to sync symbols:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/symbols/:symbol/price
 * @desc Get current price for symbol
 * @access Public
 */
router.get('/:symbol/price', async (req, res) => {
    try {
        const { symbol } = req.params;

        // Get current price from Binance
        const ticker = await binanceService.getTicker(symbol);

        res.json({
            success: true,
            data: {
                symbol: ticker.symbol,
                price: ticker.last,
                bid: ticker.bid,
                ask: ticker.ask,
                high: ticker.high,
                low: ticker.low,
                volume: ticker.volume,
                change: ticker.change,
                percentage: ticker.percentage,
                timestamp: ticker.timestamp
            }
        });

    } catch (error) {
        logger.error(`Failed to get price for ${req.params.symbol}:`, error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/symbols/stats
 * @desc Get symbol statistics
 * @access Public
 */
router.get('/stats', async (req, res) => {
    try {
        const stats = await db.query(`
            SELECT 
                COUNT(*) as total_symbols,
                COUNT(CASE WHEN is_active = true THEN 1 END) as active_symbols,
                COUNT(CASE WHEN is_active = false THEN 1 END) as inactive_symbols
            FROM symbols
        `);

        const recentActivity = await db.query(`
            SELECT 
                s.symbol,
                COUNT(ts.id) as signal_count,
                MAX(ts.created_at) as last_signal
            FROM symbols s
            LEFT JOIN trading_signals ts ON s.id = ts.symbol_id 
                AND ts.created_at > NOW() - INTERVAL '24 hours'
            WHERE s.is_active = true
            GROUP BY s.symbol
            ORDER BY signal_count DESC
            LIMIT 10
        `);

        res.json({
            success: true,
            data: {
                overview: stats.rows[0],
                recentActivity: recentActivity.rows
            }
        });

    } catch (error) {
        logger.error('Failed to get symbol statistics:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

module.exports = router;
