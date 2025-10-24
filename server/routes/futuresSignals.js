const express = require('express');
const router = express.Router();
const futuresSignalGenerator = require('../modules/futuresSignalGenerator');
const db = require('../database/connection');
const logger = require('../utils/logger');

/**
 * @route POST /api/futures-signals/generate
 * @desc Generate futures trading signals
 * @access Public
 */
router.post('/generate', async (req, res) => {
    try {
        const { symbols, timeframes } = req.body;
        
        if (!symbols || !Array.isArray(symbols) || symbols.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Symbols array is required'
            });
        }

        if (!timeframes || !Array.isArray(timeframes) || timeframes.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Timeframes array is required'
            });
        }

        const results = [];
        let totalSignals = 0;

        for (const symbol of symbols) {
            for (const timeframe of timeframes) {
                try {
                    logger.info(`Generating futures signals for ${symbol} ${timeframe}`);
                    const signals = await futuresSignalGenerator.generateFuturesSignals(symbol, timeframe);
                    
                    results.push({
                        symbol,
                        timeframe,
                        signals: signals.length,
                        data: signals
                    });
                    
                    totalSignals += signals.length;
                    
                } catch (error) {
                    logger.error(`Failed to generate futures signals for ${symbol} ${timeframe}:`, error);
                    results.push({
                        symbol,
                        timeframe,
                        error: error.message,
                        signals: 0,
                        data: []
                    });
                }
            }
        }

        logger.info(`Generated ${totalSignals} total futures signals`);

        res.json({
            success: true,
            data: results,
            totalSignals,
            count: results.length
        });

    } catch (error) {
        logger.error('Futures signal generation failed:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/futures-signals
 * @desc Get futures trading signals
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
            limit = 50,
            offset = 0
        } = req.query;

        let query = `
            SELECT ts.*, s.symbol 
            FROM trading_signals ts
            JOIN symbols s ON ts.symbol_id = s.id
            WHERE 1=1
        `;
        
        const params = [];
        let paramCount = 0;

        if (symbol) {
            paramCount++;
            query += ` AND s.symbol = $${paramCount}`;
            params.push(symbol);
        }

        if (timeframe) {
            paramCount++;
            query += ` AND ts.timeframe = $${paramCount}`;
            params.push(timeframe);
        }

        if (signalType) {
            paramCount++;
            query += ` AND ts.signal_type = $${paramCount}`;
            params.push(signalType);
        }

        if (signalStrength) {
            paramCount++;
            query += ` AND ts.signal_strength = $${paramCount}`;
            params.push(signalStrength);
        }

        if (active === 'true') {
            query += ` AND ts.is_active = true`;
        } else if (active === 'false') {
            query += ` AND ts.is_active = false`;
        }

        query += ` ORDER BY ts.timestamp DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        params.push(parseInt(limit), parseInt(offset));

        const db = require('../database/connection');
        const result = await db.query(query, params);

        res.json({
            success: true,
            data: result.rows,
            count: result.rows.length
        });

    } catch (error) {
        logger.error('Failed to get futures signals:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/futures-signals/stats
 * @desc Get futures signals statistics
 * @access Public
 */
router.get('/stats', async (req, res) => {
    try {
        const { period = '24h' } = req.query;
        
        let timeFilter = '';
        if (period === '1h') {
            timeFilter = "AND ts.created_at > NOW() - INTERVAL '1 hour'";
        } else if (period === '24h') {
            timeFilter = "AND ts.created_at > NOW() - INTERVAL '24 hours'";
        } else if (period === '7d') {
            timeFilter = "AND ts.created_at > NOW() - INTERVAL '7 days'";
        }

        const query = `
            SELECT 
                COUNT(*) as total_signals,
                COUNT(CASE WHEN ts.is_active = true THEN 1 END) as active_signals,
                COUNT(CASE WHEN ts.signal_type = 'BUY' THEN 1 END) as buy_signals,
                COUNT(CASE WHEN ts.signal_type = 'SELL' THEN 1 END) as sell_signals,
                COUNT(CASE WHEN ts.signal_strength = 'STRONG' THEN 1 END) as strong_signals,
                COUNT(CASE WHEN ts.signal_strength = 'MEDIUM' THEN 1 END) as medium_signals,
                COUNT(CASE WHEN ts.signal_strength = 'WEAK' THEN 1 END) as weak_signals,
                AVG(ts.confluence_score) as avg_confluence,
                AVG(ts.risk_reward_ratio) as avg_risk_reward,
                MAX(ts.created_at) as last_signal
            FROM trading_signals ts
            WHERE 1=1 ${timeFilter}
        `;

        const db = require('../database/connection');
        const result = await db.query(query);
        const stats = result.rows[0];

        res.json({
            success: true,
            data: {
                overview: {
                    total_signals: stats.total_signals.toString(),
                    active_signals: stats.active_signals.toString(),
                    buy_signals: stats.buy_signals.toString(),
                    sell_signals: stats.sell_signals.toString(),
                    strong_signals: stats.strong_signals.toString(),
                    medium_signals: stats.medium_signals.toString(),
                    weak_signals: stats.weak_signals.toString(),
                    avg_confluence: stats.avg_confluence ? parseFloat(stats.avg_confluence).toFixed(4) : '0.0000',
                    avg_risk_reward: stats.avg_risk_reward ? parseFloat(stats.avg_risk_reward).toFixed(2) : '0.00',
                    last_signal: stats.last_signal ? stats.last_signal.toISOString() : null
                }
            }
        });

    } catch (error) {
        logger.error('Failed to get futures signals stats:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/futures-signals/deactivate
 * @desc Deactivate futures signals
 * @access Public
 */
router.post('/deactivate', async (req, res) => {
    try {
        const { signalIds } = req.body;
        
        if (!signalIds || !Array.isArray(signalIds)) {
            return res.status(400).json({
                success: false,
                error: 'Signal IDs array is required'
            });
        }

        const db = require('../database/connection');
        const result = await db.query(`
            UPDATE trading_signals 
            SET is_active = false, updated_at = NOW() 
            WHERE id = ANY($1)
        `, [signalIds]);

        res.json({
            success: true,
            message: `Deactivated ${signalIds.length} signals`,
            data: { deactivated: signalIds.length }
        });

    } catch (error) {
        logger.error('Failed to deactivate futures signals:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/futures-signals/activate
 * @desc Activate futures signals
 * @access Public
 */
router.post('/activate', async (req, res) => {
    try {
        const { signalIds } = req.body;
        
        if (!signalIds || !Array.isArray(signalIds)) {
            return res.status(400).json({
                success: false,
                error: 'Signal IDs array is required'
            });
        }

        const db = require('../database/connection');
        const result = await db.query(`
            UPDATE trading_signals 
            SET is_active = true, updated_at = NOW() 
            WHERE id = ANY($1)
        `, [signalIds]);

        res.json({
            success: true,
            message: `Activated ${signalIds.length} signals`,
            data: { activated: signalIds.length }
        });

    } catch (error) {
        logger.error('Failed to activate futures signals:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route DELETE /api/futures-signals/clear
 * @desc Clear all futures signals
 * @access Public
 */
router.delete('/clear', async (req, res) => {
    try {
        const result = await db.query('DELETE FROM trading_signals WHERE signal_type IN (\'BUY\', \'SELL\') AND timeframe IN (\'1h\', \'4h\', \'1d\')');
        
        logger.info(`Cleared ${result.rowCount} futures signals`);
        
        res.json({
            success: true,
            message: `Cleared ${result.rowCount} futures signals`,
            data: { deleted: result.rowCount }
        });

    } catch (error) {
        logger.error('Failed to clear futures signals:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

module.exports = router;
