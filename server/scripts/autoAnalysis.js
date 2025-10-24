#!/usr/bin/env node

/**
 * Automated Analysis Script
 * Runs analysis for all active symbols on multiple timeframes
 */

const axios = require('axios');
const logger = require('../utils/logger');

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000';

class AutoAnalysis {
    constructor() {
        this.symbols = [];
        this.timeframes = ['1h', '4h', '1d'];
        this.lookbackPeriod = 100;
        this.isRunning = false;
    }

    async initialize() {
        try {
            // Get active symbols
            const response = await axios.get(`${API_BASE_URL}/api/symbols?active=true&limit=50`);
            this.symbols = response.data.data.map(s => s.symbol);
            
            logger.info(`Auto Analysis initialized with ${this.symbols.length} symbols`);
            logger.info(`Symbols: ${this.symbols.join(', ')}`);
            
        } catch (error) {
            logger.error('Failed to initialize auto analysis:', error);
            throw error;
        }
    }

    async runAnalysis() {
        if (this.isRunning) {
            logger.warn('Analysis already running, skipping...');
            return;
        }

        this.isRunning = true;
        const startTime = Date.now();
        
        try {
            logger.info('Starting automated analysis...');
            
            const results = [];
            let successCount = 0;
            let errorCount = 0;

            for (const symbol of this.symbols) {
                try {
                    logger.info(`Analyzing ${symbol}...`);
                    
                    const response = await axios.post(`${API_BASE_URL}/api/analysis/complete`, {
                        symbols: [symbol],
                        timeframes: this.timeframes,
                        lookbackPeriod: this.lookbackPeriod
                    });

                    if (response.data.success) {
                        successCount++;
                        results.push({
                            symbol,
                            success: true,
                            data: response.data.data
                        });
                        logger.info(`✓ ${symbol} analysis completed successfully`);
                    } else {
                        errorCount++;
                        logger.error(`✗ ${symbol} analysis failed: ${response.data.error}`);
                    }

                    // Small delay to avoid overwhelming the API
                    await new Promise(resolve => setTimeout(resolve, 1000));

                } catch (error) {
                    errorCount++;
                    logger.error(`✗ ${symbol} analysis error:`, error.message);
                }
            }

            const duration = Date.now() - startTime;
            
            logger.info(`Automated analysis completed in ${duration}ms`);
            logger.info(`Results: ${successCount} successful, ${errorCount} errors`);
            
            // Log summary
            this.logSummary(results);

        } catch (error) {
            logger.error('Automated analysis failed:', error);
        } finally {
            this.isRunning = false;
        }
    }

    logSummary(results) {
        const successfulResults = results.filter(r => r.success);
        
        if (successfulResults.length === 0) {
            logger.warn('No successful analyses to summarize');
            return;
        }

        logger.info('=== ANALYSIS SUMMARY ===');
        
        for (const result of successfulResults) {
            const symbolData = result.data[0];
            if (symbolData && symbolData.fibonacci && symbolData.smartMoney) {
                const fib = symbolData.fibonacci;
                const smart = symbolData.smartMoney;
                
                logger.info(`${result.symbol}:`);
                logger.info(`  Current Price: $${fib.currentPrice?.toFixed(2) || 'N/A'}`);
                logger.info(`  Smart Money Price: $${smart.smartMoneyPrice?.toFixed(2) || 'N/A'}`);
                logger.info(`  Nearest Fibonacci: ${fib.nearestLevel?.ratio || 'N/A'} ($${fib.nearestLevel?.price?.toFixed(2) || 'N/A'})`);
                logger.info(`  Volume Activity: ${smart.smartMoneyActivity?.activity || 'N/A'}`);
                logger.info(`  Signals Generated: ${symbolData.signals?.length || 0}`);
            }
        }
        
        logger.info('========================');
    }

    async run() {
        try {
            await this.initialize();
            await this.runAnalysis();
        } catch (error) {
            logger.error('Auto analysis script failed:', error);
            process.exit(1);
        }
    }
}

// Run if called directly
if (require.main === module) {
    const autoAnalysis = new AutoAnalysis();
    autoAnalysis.run();
}

module.exports = AutoAnalysis;
