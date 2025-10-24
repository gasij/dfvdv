require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const logger = require('./utils/logger');
const db = require('./database/connection');

// Import routes
const analysisRoutes = require('./routes/analysis');
const signalsRoutes = require('./routes/signals');
const symbolsRoutes = require('./routes/symbols');
const healthRoutes = require('./routes/health');
const futuresRoutes = require('./routes/futures');
const futuresSignalsRoutes = require('./routes/futuresSignals');
const backtestRoutes = require('./routes/backtest');
const historicalDataRoutes = require('./routes/historicalData');

// Import services
const binanceService = require('./services/binanceService');
const dataService = require('./services/dataService');
const futuresTradingModule = require('./modules/futuresTradingModule');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(helmet());
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(logger.requestLogger);

// Routes
app.use('/api/health', healthRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/signals', signalsRoutes);
app.use('/api/symbols', symbolsRoutes);
app.use('/api/futures', futuresRoutes);
app.use('/api/futures-signals', futuresSignalsRoutes);
app.use('/api/backtest', backtestRoutes);
app.use('/api/data', historicalDataRoutes);

// Error handling middleware
app.use(logger.errorHandler);

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.originalUrl} not found`
    });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, shutting down gracefully');
    await shutdown();
});

process.on('SIGINT', async () => {
    logger.info('SIGINT received, shutting down gracefully');
    await shutdown();
});

async function shutdown() {
    try {
        await binanceService.close();
        await db.close();
        logger.info('Server shutdown complete');
        process.exit(0);
    } catch (error) {
        logger.error('Error during shutdown:', error);
        process.exit(1);
    }
}

// Start server
async function startServer() {
    try {
        // Initialize database
        await db.connect();
        logger.info('Database connected');

        // Initialize Binance service
        await binanceService.initialize();
        logger.info('Binance service initialized');

        // Initialize futures trading module
        await futuresTradingModule.initialize();
        logger.info('Futures trading module initialized');

        // Start data collection service
        dataService.start();

        // Start server
        app.listen(PORT, () => {
            logger.info(`Server running on port ${PORT}`);
            logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
        });

    } catch (error) {
        logger.error('Failed to start server:', error);
        process.exit(1);
    }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error);
    process.exit(1);
});

startServer();

module.exports = app;
