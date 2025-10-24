const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function testImprovedBacktest() {
  try {
    console.log('🚀 Тестирование улучшенного бэктестинга...\n');

    // 1. Запускаем бэктест с коротким периодом для быстрого тестирования
    console.log('⚡ Запуск улучшенного бэктеста...');
    const backtestParams = {
      symbol: 'BTCUSDT',
      timeframe: '1h',
      startDate: '2024-01-01',
      endDate: '2024-01-07', // Только неделя для быстрого тестирования
      initialCapital: 10000
    };

    console.log('Параметры бэктеста:', backtestParams);
    
    const backtestResponse = await axios.post(`${API_BASE_URL}/backtest/run`, backtestParams);
    const result = backtestResponse.data.data;
    
    console.log('✅ Улучшенный бэктест завершен!');
    console.log('Результаты:');
    console.log(`- Символ: ${result.symbol}`);
    console.log(`- Период: ${result.startDate} - ${result.endDate}`);
    console.log(`- Начальный капитал: $${result.initialCapital}`);
    console.log(`- Финальный капитал: $${result.finalCapital}`);
    console.log(`- Общая прибыль: $${result.totalProfit}`);
    console.log(`- Процент прибыли: ${(((result.finalCapital - result.initialCapital) / result.initialCapital) * 100).toFixed(2)}%`);
    console.log(`- Всего сделок: ${result.totalTrades}`);
    console.log(`- Прибыльных сделок: ${result.winningTrades}`);
    console.log(`- Убыточных сделок: ${result.losingTrades}`);
    console.log(`- Win Rate: ${result.winRate.toFixed(2)}%`);
    console.log(`- Profit Factor: ${result.profitFactor.toFixed(2)}`);
    console.log(`- Максимальная просадка: ${result.maxDrawdown.toFixed(2)}%`);
    console.log(`- Sharpe Ratio: ${result.sharpeRatio.toFixed(4)}`);
    console.log('');

    // 2. Если сделок все еще нет, попробуем другой период
    if (result.totalTrades === 0) {
      console.log('⚠️  Сделок все еще нет. Пробуем другой период...');
      
      const backtestParams2 = {
        symbol: 'BTCUSDT',
        timeframe: '4h', // Более длинный таймфрейм
        startDate: '2024-01-01',
        endDate: '2024-01-31', // Месяц
        initialCapital: 10000
      };

      console.log('Параметры второго бэктеста:', backtestParams2);
      
      const backtestResponse2 = await axios.post(`${API_BASE_URL}/backtest/run`, backtestParams2);
      const result2 = backtestResponse2.data.data;
      
      console.log('✅ Второй бэктест завершен!');
      console.log(`- Всего сделок: ${result2.totalTrades}`);
      console.log(`- Win Rate: ${result2.winRate.toFixed(2)}%`);
      console.log(`- Прибыль: $${result2.totalProfit}`);
      console.log('');
    }

    // 3. Запускаем бэктест для ETHUSDT
    console.log('🔄 Тестируем ETHUSDT...');
    const ethBacktestParams = {
      symbol: 'ETHUSDT',
      timeframe: '1h',
      startDate: '2024-01-01',
      endDate: '2024-01-14',
      initialCapital: 10000
    };

    const ethBacktestResponse = await axios.post(`${API_BASE_URL}/backtest/run`, ethBacktestParams);
    const ethResult = ethBacktestResponse.data.data;
    
    console.log('✅ ETHUSDT бэктест завершен!');
    console.log(`- Всего сделок: ${ethResult.totalTrades}`);
    console.log(`- Win Rate: ${ethResult.winRate.toFixed(2)}%`);
    console.log(`- Прибыль: $${ethResult.totalProfit}`);
    console.log('');

    // 4. Получаем общую статистику
    console.log('📊 Общая статистика...');
    const statsResponse = await axios.get(`${API_BASE_URL}/backtest/stats`);
    const stats = statsResponse.data.data;
    
    console.log('Статистика всех бэктестов:');
    console.log(`- Всего бэктестов: ${stats.totalBacktests}`);
    console.log(`- Средний Win Rate: ${stats.avgWinRate}%`);
    console.log(`- Средний Profit Factor: ${stats.avgProfitFactor}`);
    console.log(`- Прибыльных бэктестов: ${stats.profitableBacktests}`);
    console.log(`- Процент прибыльных: ${stats.profitabilityRate}%`);
    console.log('');

    if (stats.totalBacktests > 0 && stats.avgWinRate > 0) {
      console.log('🎉 Улучшения работают! Бэктестинг теперь генерирует сигналы и сделки!');
    } else {
      console.log('⚠️  Бэктестинг все еще не генерирует сделки. Возможно, нужно дополнительно настроить алгоритм.');
    }

  } catch (error) {
    console.error('❌ Ошибка при тестировании улучшенного бэктестинга:', error.response?.data || error.message);
  }
}

// Запускаем тест
testImprovedBacktest();
