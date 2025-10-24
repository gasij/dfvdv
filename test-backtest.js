const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function testBacktest() {
  try {
    console.log('🚀 Тестирование системы бэктестинга...\n');

    // 1. Проверяем статистику бэктестов
    console.log('📊 Получение статистики бэктестов...');
    const statsResponse = await axios.get(`${API_BASE_URL}/backtest/stats`);
    console.log('Статистика:', statsResponse.data.data);
    console.log('');

    // 2. Получаем существующие результаты
    console.log('📋 Получение существующих результатов...');
    const resultsResponse = await axios.get(`${API_BASE_URL}/backtest/results?limit=5`);
    console.log(`Найдено результатов: ${resultsResponse.data.data.length}`);
    console.log('');

    // 3. Запускаем тестовый бэктест
    console.log('⚡ Запуск тестового бэктеста...');
    const backtestParams = {
      symbol: 'BTCUSDT',
      timeframe: '1h',
      startDate: '2024-01-01',
      endDate: '2024-01-31',
      initialCapital: 10000
    };

    console.log('Параметры бэктеста:', backtestParams);
    
    const backtestResponse = await axios.post(`${API_BASE_URL}/backtest/run`, backtestParams);
    const result = backtestResponse.data.data;
    
    console.log('✅ Бэктест завершен!');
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

    // 4. Получаем обновленную статистику
    console.log('📊 Обновленная статистика...');
    const updatedStatsResponse = await axios.get(`${API_BASE_URL}/backtest/stats`);
    console.log('Обновленная статистика:', updatedStatsResponse.data.data);
    console.log('');

    // 5. Получаем детали конкретного бэктеста
    console.log('🔍 Получение деталей бэктеста...');
    const detailResponse = await axios.get(`${API_BASE_URL}/backtest/results/${result.id}`);
    console.log('Детали бэктеста получены успешно');
    console.log(`- ID: ${detailResponse.data.data.id}`);
    console.log(`- Создан: ${new Date(detailResponse.data.data.created_at).toLocaleString()}`);
    console.log('');

    console.log('🎉 Все тесты пройдены успешно!');
    console.log('');
    console.log('💡 Теперь вы можете:');
    console.log('1. Открыть http://localhost:3000/backtest в браузере');
    console.log('2. Запустить бэктесты с разными параметрами');
    console.log('3. Анализировать результаты и графики');
    console.log('4. Сравнивать эффективность алгоритмов');

  } catch (error) {
    console.error('❌ Ошибка при тестировании бэктестинга:', error.response?.data || error.message);
    
    if (error.response?.status === 500) {
      console.log('');
      console.log('🔧 Возможные решения:');
      console.log('1. Убедитесь, что сервер запущен: npm run dev');
      console.log('2. Проверьте подключение к базе данных');
      console.log('3. Убедитесь, что таблица backtest_results создана');
    }
  }
}

// Запускаем тест
testBacktest();
