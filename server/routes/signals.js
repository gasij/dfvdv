const express = require('express');
const router = express.Router();
const { validate, schemas } = require('../utils/validation');
const signalGenerator = require('../modules/signalGenerator');
const db = require('../database/connection');
const logger = require('../utils/logger');

/**
 * @route GET /api/signals
 * @desc Get trading signals with filters
 * @access Public
 */
router.get('/', async (req, res) => {
    try {
        const {
            symbol,
            timeframe,
            signalType,
            signalStrength,
            active = 'true',
            page = 1,
            limit = 20,
            sortBy = 'timestamp',
            sortOrder = 'DESC'
        } = req.query;

        // Build query
        let query = `
            SELECT ts.*, s.symbol as symbol_name
            FROM trading_signals ts
            JOIN symbols s ON ts.symbol_id = s.id
            WHERE 1=1
        `;
        const params = [];
        let paramCount = 0;

        if (symbol) {
            query += ` AND s.symbol = $${++paramCount}`;
            params.push(symbol);
        }

        if (timeframe) {
            query += ` AND ts.timeframe = $${++paramCount}`;
            params.push(timeframe);
        }

        if (signalType) {
            query += ` AND ts.signal_type = $${++paramCount}`;
            params.push(signalType);
        }

        if (signalStrength) {
            query += ` AND ts.signal_strength = $${++paramCount}`;
            params.push(signalStrength);
        }

        if (active !== 'all') {
            query += ` AND ts.is_active = $${++paramCount}`;
            params.push(active === 'true');
        }

        // Add sorting
        const validSortFields = ['timestamp', 'price', 'confluence_score', 'risk_reward_ratio'];
        const sortField = validSortFields.includes(sortBy) ? sortBy : 'timestamp';
        const sortDirection = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
        query += ` ORDER BY ts.${sortField} ${sortDirection}`;

        // Add pagination
        const offset = (parseInt(page) - 1) * parseInt(limit);
        query += ` LIMIT $${++paramCount} OFFSET $${++paramCount}`;
        params.push(parseInt(limit), offset);

        const result = await db.query(query, params);

        // Get total count
        let countQuery = `
            SELECT COUNT(*) as total
            FROM trading_signals ts
            JOIN symbols s ON ts.symbol_id = s.id
            WHERE 1=1
        `;
        const countParams = [];
        let countParamCount = 0;

        if (symbol) {
            countQuery += ` AND s.symbol = $${++countParamCount}`;
            countParams.push(symbol);
        }

        if (timeframe) {
            countQuery += ` AND ts.timeframe = $${++countParamCount}`;
            countParams.push(timeframe);
        }

        if (signalType) {
            countQuery += ` AND ts.signal_type = $${++countParamCount}`;
            countParams.push(signalType);
        }

        if (signalStrength) {
            countQuery += ` AND ts.signal_strength = $${++countParamCount}`;
            countParams.push(signalStrength);
        }

        if (active !== 'all') {
            countQuery += ` AND ts.is_active = $${++countParamCount}`;
            countParams.push(active === 'true');
        }

        const countResult = await db.query(countQuery, countParams);
        const total = parseInt(countResult.rows[0].total);

        const signals = result.rows.map(row => ({
            id: row.id,
            symbol: row.symbol_name,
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
            isActive: row.is_active,
            createdAt: row.created_at
        }));

        res.json({
            success: true,
            data: signals,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit))
            }
        });

    } catch (error) {
        logger.error('Failed to get signals:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/signals/active
 * @desc Get active signals only
 * @access Public
 */
router.get('/active', async (req, res) => {
    try {
        const { symbol, timeframe } = req.query;

        let query = `
            SELECT ts.*, s.symbol as symbol_name
            FROM trading_signals ts
            JOIN symbols s ON ts.symbol_id = s.id
            WHERE ts.is_active = true
        `;
        const params = [];
        let paramCount = 0;

        if (symbol) {
            query += ` AND s.symbol = $${++paramCount}`;
            params.push(symbol);
        }

        if (timeframe) {
            query += ` AND ts.timeframe = $${++paramCount}`;
            params.push(timeframe);
        }

        query += ' ORDER BY ts.timestamp DESC';

        const result = await db.query(query, params);

        const signals = result.rows.map(row => ({
            id: row.id,
            symbol: row.symbol_name,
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
            isActive: row.is_active,
            createdAt: row.created_at
        }));

        res.json({
            success: true,
            data: signals,
            count: signals.length
        });

    } catch (error) {
        logger.error('Failed to get active signals:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/signals/generate
 * @desc Generate signals for specific symbols
 * @access Public
 */
router.post('/generate', validate(schemas.analysisParams), async (req, res) => {
    try {
        const { symbols, timeframes } = req.body;
        const results = [];

        for (const symbol of symbols) {
            for (const timeframe of timeframes) {
                try {
                    const signals = await signalGenerator.generateSignals(symbol, timeframe);
                    results.push({
                        symbol,
                        timeframe,
                        signals,
                        count: signals.length
                    });
                } catch (error) {
                    logger.error(`Signal generation failed for ${symbol} ${timeframe}:`, error);
                    results.push({
                        symbol,
                        timeframe,
                        error: error.message,
                        signals: [],
                        count: 0
                    });
                }
            }
        }

        const totalSignals = results.reduce((sum, result) => sum + result.count, 0);

        res.json({
            success: true,
            data: results,
            totalSignals,
            count: results.length
        });

    } catch (error) {
        logger.error('Signal generation request failed:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route PUT /api/signals/:id/deactivate
 * @desc Deactivate a specific signal
 * @access Public
 */
router.put('/:id/deactivate', async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query(
            'UPDATE trading_signals SET is_active = false WHERE id = $1 RETURNING *',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Signal not found'
            });
        }

        res.json({
            success: true,
            message: 'Signal deactivated successfully',
            data: {
                id: result.rows[0].id,
                isActive: result.rows[0].is_active
            }
        });

    } catch (error) {
        logger.error(`Failed to deactivate signal ${req.params.id}:`, error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route DELETE /api/signals/expired
 * @desc Deactivate expired signals
 * @access Public
 */
router.delete('/expired', async (req, res) => {
    try {
        await signalGenerator.deactivateExpiredSignals();

        res.json({
            success: true,
            message: 'Expired signals deactivated successfully'
        });

    } catch (error) {
        logger.error('Failed to deactivate expired signals:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/signals/stats
 * @desc Get signal statistics
 * @access Public
 */
router.get('/stats', async (req, res) => {
    try {
        const { period = '24h' } = req.query;
        
        let interval;
        switch (period) {
            case '1h':
                interval = "INTERVAL '1 hour'";
                break;
            case '24h':
                interval = "INTERVAL '24 hours'";
                break;
            case '7d':
                interval = "INTERVAL '7 days'";
                break;
            case '30d':
                interval = "INTERVAL '30 days'";
                break;
            default:
                interval = "INTERVAL '24 hours'";
        }

        const stats = await db.query(`
            SELECT 
                COUNT(*) as total_signals,
                COUNT(CASE WHEN is_active = true THEN 1 END) as active_signals,
                COUNT(CASE WHEN signal_type = 'BUY' THEN 1 END) as buy_signals,
                COUNT(CASE WHEN signal_type = 'SELL' THEN 1 END) as sell_signals,
                COUNT(CASE WHEN signal_strength = 'STRONG' THEN 1 END) as strong_signals,
                COUNT(CASE WHEN signal_strength = 'MEDIUM' THEN 1 END) as medium_signals,
                COUNT(CASE WHEN signal_strength = 'WEAK' THEN 1 END) as weak_signals,
                AVG(confluence_score) as avg_confluence,
                AVG(risk_reward_ratio) as avg_risk_reward,
                MAX(created_at) as last_signal
            FROM trading_signals
            WHERE created_at > NOW() - ${interval}
        `);

        const symbolStats = await db.query(`
            SELECT 
                s.symbol,
                COUNT(ts.id) as signal_count,
                COUNT(CASE WHEN ts.is_active = true THEN 1 END) as active_count
            FROM symbols s
            LEFT JOIN trading_signals ts ON s.id = ts.symbol_id 
                AND ts.created_at > NOW() - ${interval}
            GROUP BY s.symbol
            ORDER BY signal_count DESC
            LIMIT 10
        `);

        res.json({
            success: true,
            data: {
                period,
                overview: stats.rows[0],
                topSymbols: symbolStats.rows
            }
        });

    } catch (error) {
        logger.error('Failed to get signal statistics:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

module.exports = router;
