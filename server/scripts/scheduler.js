#!/usr/bin/env node

/**
 * Analysis Scheduler
 * Runs automated analysis at regular intervals
 */

const cron = require('node-cron');
const AutoAnalysis = require('./autoAnalysis');
const logger = require('../utils/logger');

class AnalysisScheduler {
    constructor() {
        this.autoAnalysis = new AutoAnalysis();
        this.tasks = new Map();
        this.isRunning = false;
    }

    async initialize() {
        try {
            await this.autoAnalysis.initialize();
            logger.info('Analysis scheduler initialized');
        } catch (error) {
            logger.error('Failed to initialize scheduler:', error);
            throw error;
        }
    }

    start() {
        if (this.isRunning) {
            logger.warn('Scheduler is already running');
            return;
        }

        this.isRunning = true;
        logger.info('Starting analysis scheduler...');

        // Every 15 minutes - Quick analysis for active trading
        this.scheduleTask('quick-analysis', '*/15 * * * *', () => {
            logger.info('Running quick analysis (15min interval)');
            this.autoAnalysis.runAnalysis();
        });

        // Every hour - Full analysis
        this.scheduleTask('hourly-analysis', '0 * * * *', () => {
            logger.info('Running hourly analysis');
            this.autoAnalysis.runAnalysis();
        });

        // Every 4 hours - Deep analysis with extended lookback
        this.scheduleTask('deep-analysis', '0 */4 * * * *', () => {
            logger.info('Running deep analysis (4h interval)');
            this.runDeepAnalysis();
        });

        // Daily at 6 AM - Complete market analysis
        this.scheduleTask('daily-analysis', '0 6 * * *', () => {
            logger.info('Running daily market analysis');
            this.runDailyAnalysis();
        });

        logger.info('Analysis scheduler started with 4 scheduled tasks');
    }

    scheduleTask(name, cronExpression, taskFunction) {
        const task = cron.schedule(cronExpression, taskFunction, {
            scheduled: false,
            timezone: 'UTC'
        });

        this.tasks.set(name, task);
        task.start();
        
        logger.info(`Scheduled task '${name}' with expression: ${cronExpression}`);
    }

    async runDeepAnalysis() {
        // Deep analysis with extended lookback period
        const originalLookback = this.autoAnalysis.lookbackPeriod;
        this.autoAnalysis.lookbackPeriod = 200; // Extended lookback
        
        try {
            await this.autoAnalysis.runAnalysis();
        } finally {
            this.autoAnalysis.lookbackPeriod = originalLookback;
        }
    }

    async runDailyAnalysis() {
        // Daily analysis with all timeframes and extended lookback
        const originalTimeframes = this.autoAnalysis.timeframes;
        const originalLookback = this.autoAnalysis.lookbackPeriod;
        
        this.autoAnalysis.timeframes = ['1h', '4h', '1d', '1w'];
        this.autoAnalysis.lookbackPeriod = 500;
        
        try {
            await this.autoAnalysis.runAnalysis();
        } finally {
            this.autoAnalysis.timeframes = originalTimeframes;
            this.autoAnalysis.lookbackPeriod = originalLookback;
        }
    }

    stop() {
        if (!this.isRunning) {
            logger.warn('Scheduler is not running');
            return;
        }

        logger.info('Stopping analysis scheduler...');
        
        for (const [name, task] of this.tasks) {
            task.stop();
            logger.info(`Stopped task: ${name}`);
        }
        
        this.tasks.clear();
        this.isRunning = false;
        logger.info('Analysis scheduler stopped');
    }

    getStatus() {
        return {
            isRunning: this.isRunning,
            tasks: Array.from(this.tasks.keys()),
            symbols: this.autoAnalysis.symbols.length,
            timeframes: this.autoAnalysis.timeframes
        };
    }
}

// Run if called directly
if (require.main === module) {
    const scheduler = new AnalysisScheduler();
    
    // Handle graceful shutdown
    process.on('SIGINT', () => {
        logger.info('Received SIGINT, shutting down scheduler...');
        scheduler.stop();
        process.exit(0);
    });

    process.on('SIGTERM', () => {
        logger.info('Received SIGTERM, shutting down scheduler...');
        scheduler.stop();
        process.exit(0);
    });

    // Start scheduler
    scheduler.initialize()
        .then(() => scheduler.start())
        .catch(error => {
            logger.error('Failed to start scheduler:', error);
            process.exit(1);
        });
}

module.exports = AnalysisScheduler;
