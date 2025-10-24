const express = require('express');
const router = express.Router();
const { validate, schemas } = require('../utils/validation');
const fibonacciModule = require('../modules/fibonacciModule');
const smartMoneyModule = require('../modules/smartMoneyModule');
const signalGenerator = require('../modules/signalGenerator');
const logger = require('../utils/logger');

/**
 * @route POST /api/analysis/fibonacci
 * @desc Analyze Fibonacci levels for a symbol
 * @access Public
 */
router.post('/fibonacci', validate(schemas.analysisParams), async (req, res) => {
    try {
        const { symbols, timeframes, lookbackPeriod } = req.body;
        const results = [];

        for (const symbol of symbols) {
            for (const timeframe of timeframes) {
                try {
                    const analysis = await fibonacciModule.findLevels(symbol, timeframe, lookbackPeriod);
                    results.push(analysis);
                } catch (error) {
                    logger.error(`Fibonacci analysis failed for ${symbol} ${timeframe}:`, error);
                    results.push({
                        symbol,
                        timeframe,
                        error: error.message
                    });
                }
            }
        }

        res.json({
            success: true,
            data: results,
            count: results.length
        });

    } catch (error) {
        logger.error('Fibonacci analysis request failed:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/analysis/smart-money
 * @desc Analyze Smart Money activity for a symbol
 * @access Public
 */
router.post('/smart-money', validate(schemas.analysisParams), async (req, res) => {
    try {
        const { symbols, timeframes, lookbackPeriod } = req.body;
        const results = [];

        for (const symbol of symbols) {
            for (const timeframe of timeframes) {
                try {
                    const analysis = await smartMoneyModule.analyzeSmartMoney(symbol, timeframe, lookbackPeriod);
                    results.push(analysis);
                } catch (error) {
                    logger.error(`Smart Money analysis failed for ${symbol} ${timeframe}:`, error);
                    results.push({
                        symbol,
                        timeframe,
                        error: error.message
                    });
                }
            }
        }

        res.json({
            success: true,
            data: results,
            count: results.length
        });

    } catch (error) {
        logger.error('Smart Money analysis request failed:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route POST /api/analysis/complete
 * @desc Complete analysis (Fibonacci + Smart Money + Signals)
 * @access Public
 */
router.post('/complete', validate(schemas.analysisParams), async (req, res) => {
    try {
        const { symbols, timeframes, lookbackPeriod } = req.body;
        const results = [];

        for (const symbol of symbols) {
            for (const timeframe of timeframes) {
                try {
                    // Run all analyses
                    const [fibonacciAnalysis, smartMoneyAnalysis, signals] = await Promise.all([
                        fibonacciModule.findLevels(symbol, timeframe, lookbackPeriod),
                        smartMoneyModule.analyzeSmartMoney(symbol, timeframe, lookbackPeriod),
                        signalGenerator.generateSignals(symbol, timeframe)
                    ]);

                    results.push({
                        symbol,
                        timeframe,
                        fibonacci: fibonacciAnalysis,
                        smartMoney: smartMoneyAnalysis,
                        signals
                    });

                } catch (error) {
                    logger.error(`Complete analysis failed for ${symbol} ${timeframe}:`, error);
                    results.push({
                        symbol,
                        timeframe,
                        error: error.message
                    });
                }
            }
        }

        res.json({
            success: true,
            data: results,
            count: results.length
        });

    } catch (error) {
        logger.error('Complete analysis request failed:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/analysis/fibonacci/:symbol
 * @desc Get historical Fibonacci levels for a symbol
 * @access Public
 */
router.get('/fibonacci/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        const { timeframe = '4h', limit = 10 } = req.query;

        const levels = await fibonacciModule.getHistoricalLevels(symbol, timeframe, parseInt(limit));

        res.json({
            success: true,
            data: levels,
            count: levels.length
        });

    } catch (error) {
        logger.error(`Failed to get Fibonacci levels for ${req.params.symbol}:`, error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/analysis/smart-money/:symbol
 * @desc Get historical Smart Money analysis for a symbol
 * @access Public
 */
router.get('/smart-money/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        const { timeframe = '4h', limit = 10 } = req.query;

        const analysis = await smartMoneyModule.getHistoricalAnalysis(symbol, timeframe, parseInt(limit));

        res.json({
            success: true,
            data: analysis,
            count: analysis.length
        });

    } catch (error) {
        logger.error(`Failed to get Smart Money analysis for ${req.params.symbol}:`, error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * @route GET /api/analysis/status
 * @desc Get analysis status and statistics
 * @access Public
 */
router.get('/status', async (req, res) => {
    try {
        const db = require('../database/connection');
        
        // Get analysis statistics
        const stats = await db.query(`
            SELECT 
                COUNT(DISTINCT symbol_id) as symbols_analyzed,
                COUNT(*) as total_analyses,
                MAX(created_at) as last_analysis
            FROM smart_money_analysis
            WHERE created_at > NOW() - INTERVAL '24 hours'
        `);

        const signalStats = await db.query(`
            SELECT 
                COUNT(*) as total_signals,
                COUNT(CASE WHEN is_active = true THEN 1 END) as active_signals,
                COUNT(CASE WHEN signal_type = 'BUY' THEN 1 END) as buy_signals,
                COUNT(CASE WHEN signal_type = 'SELL' THEN 1 END) as sell_signals
            FROM trading_signals
            WHERE created_at > NOW() - INTERVAL '24 hours'
        `);

        res.json({
            success: true,
            data: {
                analysis: stats.rows[0],
                signals: signalStats.rows[0],
                timestamp: new Date().toISOString()
            }
        });

    } catch (error) {
        logger.error('Failed to get analysis status:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

module.exports = router;
