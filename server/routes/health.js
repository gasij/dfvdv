const express = require('express');
const router = express.Router();
const db = require('../database/connection');
const binanceService = require('../services/binanceService');
const logger = require('../utils/logger');

/**
 * @route GET /api/health
 * @desc Health check endpoint
 * @access Public
 */
router.get('/', async (req, res) => {
    try {
        const health = {
            status: 'OK',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            services: {}
        };

        // Check database connection
        try {
            await db.query('SELECT 1');
            health.services.database = {
                status: 'OK',
                connection: db.getConnectionStatus()
            };
        } catch (error) {
            health.services.database = {
                status: 'ERROR',
                error: error.message
            };
            health.status = 'DEGRADED';
        }

        // Check Binance API connection
        try {
            const binanceStatus = binanceService.getConnectionStatus();
            health.services.binance = {
                status: binanceStatus.connected ? 'OK' : 'ERROR',
                ...binanceStatus
            };
            
            if (!binanceStatus.connected) {
                health.status = 'DEGRADED';
            }
        } catch (error) {
            health.services.binance = {
                status: 'ERROR',
                error: error.message
            };
            health.status = 'DEGRADED';
        }

        // Check memory usage
        const memoryUsage = process.memoryUsage();
        health.memory = {
            rss: Math.round(memoryUsage.rss / 1024 / 1024) + ' MB',
            heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024) + ' MB',
            heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024) + ' MB',
            external: Math.round(memoryUsage.external / 1024 / 1024) + ' MB'
        };

        // Check CPU usage
        const cpuUsage = process.cpuUsage();
        health.cpu = {
            user: cpuUsage.user,
            system: cpuUsage.system
        };

        const statusCode = health.status === 'OK' ? 200 : 503;
        res.status(statusCode).json(health);

    } catch (error) {
        logger.error('Health check failed:', error);
        res.status(500).json({
            status: 'ERROR',
            timestamp: new Date().toISOString(),
            error: error.message
        });
    }
});

/**
 * @route GET /api/health/ready
 * @desc Readiness check endpoint
 * @access Public
 */
router.get('/ready', async (req, res) => {
    try {
        // Check if all critical services are ready
        const dbReady = await checkDatabaseReady();
        const binanceReady = binanceService.getConnectionStatus().connected;

        if (dbReady && binanceReady) {
            res.status(200).json({
                status: 'READY',
                timestamp: new Date().toISOString()
            });
        } else {
            res.status(503).json({
                status: 'NOT_READY',
                timestamp: new Date().toISOString(),
                services: {
                    database: dbReady ? 'READY' : 'NOT_READY',
                    binance: binanceReady ? 'READY' : 'NOT_READY'
                }
            });
        }

    } catch (error) {
        logger.error('Readiness check failed:', error);
        res.status(503).json({
            status: 'NOT_READY',
            timestamp: new Date().toISOString(),
            error: error.message
        });
    }
});

/**
 * @route GET /api/health/live
 * @desc Liveness check endpoint
 * @access Public
 */
router.get('/live', (req, res) => {
    res.status(200).json({
        status: 'ALIVE',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

/**
 * Check if database is ready
 * @returns {Promise<boolean>}
 */
async function checkDatabaseReady() {
    try {
        await db.query('SELECT 1');
        return true;
    } catch (error) {
        return false;
    }
}

module.exports = router;
