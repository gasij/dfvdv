const futuresSignalGenerator = require('../modules/futuresSignalGenerator');
const logger = require('../utils/logger');
const db = require('../database/connection');

const runFuturesSignalGeneration = async () => {
    try {
        // Подключаемся к базе данных
        await db.connect();
        logger.info('Database connected successfully');
        
        logger.info('🚀 Futures Signal Generator started');
    
    const symbols = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'ADAUSDT', 'SOLUSDT', 'XRPUSDT', 'DOTUSDT', 'DOGEUSDT', 'AVAXUSDT', 'MATICUSDT'];
    const timeframes = ['1h', '4h', '1d'];
    
    logger.info(`Symbols: ${symbols.join(', ')}`);
    logger.info(`Timeframes: ${timeframes.join(', ')}`);
    
    const startTime = Date.now();
    let totalSignals = 0;
    let successfulGenerations = 0;
    let errorGenerations = 0;
    
    for (const symbol of symbols) {
        for (const timeframe of timeframes) {
            logger.info(`Generating futures signals for ${symbol} ${timeframe}...`);
            try {
                const signals = await futuresSignalGenerator.generateFuturesSignals(symbol, timeframe);
                totalSignals += signals.length;
                successfulGenerations++;
                
                if (signals.length > 0) {
                    logger.info(`✅ ${symbol} ${timeframe}: Generated ${signals.length} futures signals`);
                    signals.forEach(signal => {
                        logger.info(`   - ${signal.signal_type} ${signal.signal_strength} @ $${signal.price.toFixed(4)} (Confluence: ${(signal.confluence_score * 100).toFixed(1)}%)`);
                    });
                } else {
                    logger.info(`ℹ️  ${symbol} ${timeframe}: No signals generated`);
                }
                
            } catch (error) {
                errorGenerations++;
                logger.error(`❌ ${symbol} ${timeframe}: ${error.message}`);
            }
        }
    }
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    logger.info('🎯 Futures Signal Generation Summary:');
    logger.info(`   Duration: ${duration}ms`);
    logger.info(`   Total Signals Generated: ${totalSignals}`);
    logger.info(`   Successful Generations: ${successfulGenerations}`);
    logger.info(`   Error Generations: ${errorGenerations}`);
    logger.info(`   Success Rate: ${((successfulGenerations / (successfulGenerations + errorGenerations)) * 100).toFixed(1)}%`);
    
    if (totalSignals > 0) {
        logger.info('🎉 Futures signals generated successfully!');
        logger.info('💡 Use the futures trading interface to view and manage signals.');
    } else {
        logger.info('ℹ️  No futures signals generated - market conditions may not be suitable for trading.');
    }
    
    } catch (error) {
        logger.error('Futures signal generation failed:', error);
        throw error;
    } finally {
        // Закрываем соединение с базой данных
        await db.close();
        logger.info('Database connection closed');
    }
};

// Запускаем генерацию сигналов
runFuturesSignalGeneration()
    .then(() => {
        logger.info('Futures signal generation completed');
        process.exit(0);
    })
    .catch((error) => {
        logger.error('Futures signal generation failed:', error);
        process.exit(1);
    });
