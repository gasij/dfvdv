const express = require('express');
const router = express.Router();
const db = require('../database/connection');
const logger = require('../utils/logger');

/**
 * GET /api/data/historical
 * Получить исторические данные для символа
 */
router.get('/historical', async (req, res) => {
  try {
    const { symbol, timeframe, limit = 100 } = req.query;

    if (!symbol || !timeframe) {
      return res.status(400).json({
        success: false,
        message: 'Символ и таймфрейм обязательны'
      });
    }

    // Получаем ID символа
    const symbolQuery = 'SELECT id FROM symbols WHERE symbol = $1';
    const symbolResult = await db.query(symbolQuery, [symbol]);
    
    if (symbolResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Символ не найден'
      });
    }

    const symbolId = symbolResult.rows[0].id;

    // Получаем исторические данные
    const dataQuery = `
      SELECT 
        timestamp,
        open,
        high,
        low,
        close,
        volume
      FROM historical_data 
      WHERE symbol_id = $1 AND timeframe = $2
      ORDER BY timestamp DESC
      LIMIT $3
    `;

    const dataResult = await db.query(dataQuery, [symbolId, timeframe, parseInt(limit)]);
    
    // Преобразуем данные в нужный формат
    const historicalData = dataResult.rows.map(row => ({
      timestamp: row.timestamp,
      open: parseFloat(row.open),
      high: parseFloat(row.high),
      low: parseFloat(row.low),
      close: parseFloat(row.close),
      volume: parseFloat(row.volume)
    }));

    logger.info(`Retrieved ${historicalData.length} historical data points for ${symbol} ${timeframe}`);

    res.json({
      success: true,
      data: historicalData
    });

  } catch (error) {
    logger.error('Error fetching historical data:', error);
    res.status(500).json({
      success: false,
      message: 'Ошибка при получении исторических данных',
      error: error.message
    });
  }
});

/**
 * GET /api/data/historical/:symbol
 * Получить исторические данные для конкретного символа с дополнительными параметрами
 */
router.get('/historical/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { timeframe = '1h', limit = 100, startDate, endDate } = req.query;

    // Получаем ID символа
    const symbolQuery = 'SELECT id FROM symbols WHERE symbol = $1';
    const symbolResult = await db.query(symbolQuery, [symbol]);
    
    if (symbolResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Символ не найден'
      });
    }

    const symbolId = symbolResult.rows[0].id;

    // Строим запрос с фильтрами по дате
    let dataQuery = `
      SELECT 
        timestamp,
        open,
        high,
        low,
        close,
        volume
      FROM historical_data 
      WHERE symbol_id = $1 AND timeframe = $2
    `;
    
    const queryParams = [symbolId, timeframe];
    let paramIndex = 3;

    if (startDate) {
      dataQuery += ` AND timestamp >= $${paramIndex}`;
      queryParams.push(new Date(startDate));
      paramIndex++;
    }

    if (endDate) {
      dataQuery += ` AND timestamp <= $${paramIndex}`;
      queryParams.push(new Date(endDate));
      paramIndex++;
    }

    dataQuery += ` ORDER BY timestamp DESC LIMIT $${paramIndex}`;
    queryParams.push(parseInt(limit));

    const dataResult = await db.query(dataQuery, queryParams);
    
    // Преобразуем данные в нужный формат
    const historicalData = dataResult.rows.map(row => ({
      timestamp: row.timestamp,
      open: parseFloat(row.open),
      high: parseFloat(row.high),
      low: parseFloat(row.low),
      close: parseFloat(row.close),
      volume: parseFloat(row.volume)
    }));

    logger.info(`Retrieved ${historicalData.length} historical data points for ${symbol} ${timeframe}`);

    res.json({
      success: true,
      data: historicalData,
      symbol,
      timeframe,
      count: historicalData.length
    });

  } catch (error) {
    logger.error('Error fetching historical data:', error);
    res.status(500).json({
      success: false,
      message: 'Ошибка при получении исторических данных',
      error: error.message
    });
  }
});

module.exports = router;
