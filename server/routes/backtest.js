const express = require('express');
const router = express.Router();
const backtestEngine = require('../modules/backtestEngine');
const logger = require('../utils/logger');
const db = require('../database/connection');

/**
 * Запустить бэктест
 * POST /api/backtest/run
 */
router.post('/run', async (req, res) => {
  try {
    const { 
      symbol, 
      timeframe, 
      startDate, 
      endDate, 
      initialCapital = 10000 
    } = req.body;

    // Валидация параметров
    if (!symbol || !timeframe || !startDate || !endDate) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters: symbol, timeframe, startDate, endDate'
      });
    }

    // Валидация дат
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({
        success: false,
        error: 'Invalid date format'
      });
    }

    if (start >= end) {
      return res.status(400).json({
        success: false,
        error: 'Start date must be before end date'
      });
    }

    // Проверяем, что период не слишком длинный (максимум 1 год)
    const daysDiff = (end - start) / (1000 * 60 * 60 * 24);
    if (daysDiff > 365) {
      return res.status(400).json({
        success: false,
        error: 'Backtest period cannot exceed 1 year'
      });
    }

    logger.info(`Starting backtest: ${symbol} ${timeframe} from ${startDate} to ${endDate}`);

    // Запускаем бэктест
    const results = await backtestEngine.runBacktest(
      symbol,
      timeframe,
      startDate,
      endDate,
      initialCapital
    );

    // Сохраняем результаты
    const backtestId = await backtestEngine.saveBacktestResults(results);

    res.json({
      success: true,
      data: {
        ...results,
        id: backtestId
      }
    });

  } catch (error) {
    logger.error('Backtest API error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * Получить результаты бэктестов
 * GET /api/backtest/results
 */
router.get('/results', async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    
    const results = await backtestEngine.getBacktestResults(parseInt(limit));
    
    res.json({
      success: true,
      data: results
    });

  } catch (error) {
    logger.error('Get backtest results error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * Получить детали конкретного бэктеста
 * GET /api/backtest/results/:id
 */
router.get('/results/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = 'SELECT * FROM backtest_results WHERE id = $1';
    const result = await db.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Backtest result not found'
      });
    }
    
    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    logger.error('Get backtest detail error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * Получить статистику бэктестов
 * GET /api/backtest/stats
 */
router.get('/stats', async (req, res) => {
  try {
    const query = `
      SELECT 
        COUNT(*) as total_backtests,
        AVG(win_rate) as avg_win_rate,
        AVG(profit_factor) as avg_profit_factor,
        AVG(sharpe_ratio) as avg_sharpe_ratio,
        AVG(total_profit) as avg_total_profit,
        AVG(max_drawdown) as avg_max_drawdown,
        SUM(CASE WHEN total_profit > 0 THEN 1 ELSE 0 END) as profitable_backtests
      FROM backtest_results
    `;
    
    const result = await db.query(query);
    const stats = result.rows[0];
    
    res.json({
      success: true,
      data: {
        totalBacktests: parseInt(stats.total_backtests),
        avgWinRate: parseFloat(stats.avg_win_rate || 0).toFixed(2),
        avgProfitFactor: parseFloat(stats.avg_profit_factor || 0).toFixed(2),
        avgSharpeRatio: parseFloat(stats.avg_sharpe_ratio || 0).toFixed(2),
        avgTotalProfit: parseFloat(stats.avg_total_profit || 0).toFixed(2),
        avgMaxDrawdown: parseFloat(stats.avg_max_drawdown || 0).toFixed(2),
        profitableBacktests: parseInt(stats.profitable_backtests),
        profitabilityRate: stats.total_backtests > 0 
          ? ((stats.profitable_backtests / stats.total_backtests) * 100).toFixed(2)
          : 0
      }
    });

  } catch (error) {
    logger.error('Get backtest stats error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * Удалить результат бэктеста
 * DELETE /api/backtest/results/:id
 */
router.delete('/results/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = 'DELETE FROM backtest_results WHERE id = $1 RETURNING id';
    const result = await db.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Backtest result not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Backtest result deleted successfully'
    });

  } catch (error) {
    logger.error('Delete backtest result error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

module.exports = router;
