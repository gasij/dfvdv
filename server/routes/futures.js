const express = require('express');
const router = express.Router();
const futuresTradingModule = require('../modules/futuresTradingModule');
const mexcService = require('../services/mexcService');
const logger = require('../utils/logger');

/**
 * @route GET /api/futures/status
 * @desc Get futures trading status
 * @access Public
 */
router.get('/status', async (req, res) => {
    try {
        const stats = await futuresTradingModule.getTradingStats();
        const positions = await futuresTradingModule.getCurrentPositions();
        
        res.json({
            success: true,
            data: {
                trading_enabled: process.env.ENABLE_FUTURES_TRADING === 'true',
                stats,
                open_positions: positions.length,
                max_positions: parseInt(process.env.MAX_FUTURES_POSITIONS) || 5,
                risk_percentage: parseFloat(process.env.FUTURES_RISK_PERCENTAGE) || 2.0,
                leverage: parseInt(process.env.FUTURES_LEVERAGE) || 10
            }
        });

    } catch (error) {
        logger.error('Failed to get futures status:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/futures/positions
 * @desc Get current futures positions
 * @access Public
 */
router.get('/positions', async (req, res) => {
    try {
        const positions = await futuresTradingModule.getCurrentPositions();
        
        res.json({
            success: true,
            data: positions,
            count: positions.length
        });

    } catch (error) {
        logger.error('Failed to get futures positions:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/futures/trades
 * @desc Get futures trades history
 * @access Public
 */
router.get('/trades', async (req, res) => {
    try {
        const { status = 'all', limit = 50, offset = 0 } = req.query;
        
        let query = `
            SELECT ft.*, ts.signal_type, ts.signal_strength, ts.confluence_score
            FROM futures_trades ft
            LEFT JOIN trading_signals ts ON ft.signal_id = ts.id
        `;
        
        const params = [];
        let paramCount = 0;
        
        if (status !== 'all') {
            paramCount++;
            query += ` WHERE ft.status = $${paramCount}`;
            params.push(status);
        }
        
        query += ` ORDER BY ft.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        params.push(parseInt(limit), parseInt(offset));
        
        const db = require('../database/connection');
        const result = await db.query(query, params);
        
        res.json({
            success: true,
            data: result.rows,
            count: result.rows.length
        });

    } catch (error) {
        logger.error('Failed to get futures trades:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/futures/process-signals
 * @desc Process trading signals and execute futures trades
 * @access Public
 */
router.post('/process-signals', async (req, res) => {
    try {
        await futuresTradingModule.processSignals();
        
        res.json({
            success: true,
            message: 'Signals processed successfully'
        });

    } catch (error) {
        logger.error('Failed to process signals:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/futures/close-all
 * @desc Close all futures positions
 * @access Public
 */
router.post('/close-all', async (req, res) => {
    try {
        const result = await futuresTradingModule.emergencyCloseAll();
        
        res.json({
            success: true,
            message: 'All positions closed successfully',
            data: result
        });

    } catch (error) {
        logger.error('Failed to close all positions:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/futures/close-position
 * @desc Close specific futures position
 * @access Public
 */
router.post('/close-position', async (req, res) => {
    try {
        const { symbol } = req.body;
        
        if (!symbol) {
            return res.status(400).json({
                success: false,
                error: 'Symbol is required'
            });
        }

        const position = await futuresTradingModule.getPositionForSymbol(symbol);
        if (!position) {
            return res.status(404).json({
                success: false,
                error: 'Position not found'
            });
        }

        await mexcService.closeFuturesPosition(
            position.symbol,
            position.side,
            position.position_size
        );
        
        res.json({
            success: true,
            message: `Position closed for ${symbol}`
        });

    } catch (error) {
        logger.error('Failed to close position:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/futures/symbols
 * @desc Get available futures symbols
 * @access Public
 */
router.get('/symbols', async (req, res) => {
    try {
        const symbols = await mexcService.getFuturesSymbols();
        
        res.json({
            success: true,
            data: symbols.data || symbols,
            count: symbols.data?.length || symbols.length
        });

    } catch (error) {
        logger.error('Failed to get futures symbols:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/futures/ticker/:symbol
 * @desc Get futures ticker for symbol
 * @access Public
 */
router.get('/ticker/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        const ticker = await mexcService.getFuturesTicker(symbol);
        
        res.json({
            success: true,
            data: ticker.data || ticker
        });

    } catch (error) {
        logger.error('Failed to get futures ticker:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/futures/account
 * @desc Get futures account information
 * @access Public
 */
router.get('/account', async (req, res) => {
    try {
        const accountInfo = await mexcService.getFuturesAccountInfo();
        
        res.json({
            success: true,
            data: accountInfo.data || accountInfo
        });

    } catch (error) {
        logger.error('Failed to get futures account info:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/futures/place-order
 * @desc Place futures order
 * @access Public
 */
router.post('/place-order', async (req, res) => {
    try {
        const { symbol, side, type, quantity, price, leverage } = req.body;
        
        if (!symbol || !side || !type || !quantity) {
            return res.status(400).json({
                success: false,
                error: 'Missing required parameters'
            });
        }

        const orderResult = await mexcService.placeFuturesOrder({
            symbol,
            side,
            type,
            quantity,
            price,
            leverage: leverage || 10
        });
        
        res.json({
            success: true,
            data: orderResult.data || orderResult
        });

    } catch (error) {
        logger.error('Failed to place futures order:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/futures/cancel-order
 * @desc Cancel futures order
 * @access Public
 */
router.post('/cancel-order', async (req, res) => {
    try {
        const { orderId } = req.body;
        
        if (!orderId) {
            return res.status(400).json({
                success: false,
                error: 'Order ID is required'
            });
        }

        const result = await mexcService.cancelFuturesOrder(orderId);
        
        res.json({
            success: true,
            data: result.data || result
        });

    } catch (error) {
        logger.error('Failed to cancel futures order:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

module.exports = router;
