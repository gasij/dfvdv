const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function testSimpleBacktest() {
  try {
    console.log('🚀 Тестирование простого бэктестинга...\n');

    // Запускаем очень короткий бэктест
    console.log('⚡ Запуск простого бэктеста...');
    const backtestParams = {
      symbol: 'BTCUSDT',
      timeframe: '1h',
      startDate: '2024-01-01',
      endDate: '2024-01-02', // Только 1 день
      initialCapital: 10000
    };

    console.log('Параметры бэктеста:', backtestParams);
    
    const startTime = Date.now();
    const backtestResponse = await axios.post(`${API_BASE_URL}/backtest/run`, backtestParams);
    const endTime = Date.now();
    
    const result = backtestResponse.data.data;
    
    console.log(`✅ Бэктест завершен за ${endTime - startTime}ms!`);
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

    if (result.totalTrades > 0) {
      console.log('🎉 УСПЕХ! Бэктестинг теперь генерирует сделки!');
      console.log('Первые несколько сделок:');
      if (result.trades && result.trades.length > 0) {
        result.trades.slice(0, 5).forEach((trade, index) => {
          console.log(`  ${index + 1}. ${trade.side} ${trade.entry_price} → ${trade.exit_price} (${trade.profit > 0 ? '+' : ''}${trade.profit.toFixed(2)})`);
        });
      }
    } else {
      console.log('❌ Бэктестинг все еще не генерирует сделки.');
      console.log('Проверьте логи сервера для отладки.');
    }

  } catch (error) {
    console.error('❌ Ошибка при тестировании бэктестинга:', error.response?.data || error.message);
  }
}

// Запускаем тест
testSimpleBacktest();
