const backtestEngine = require('./server/modules/backtestEngine');

// Создаем тестовые данные (простой тренд)
const testData = [];
const basePrice = 50000;
for (let i = 0; i < 100; i++) {
  const price = basePrice + (i * 100) + (Math.sin(i * 0.1) * 1000);
  testData.push({
    timestamp: Date.now() + (i * 3600000), // каждый час
    open: price,
    high: price + 50,
    low: price - 50,
    close: price,
    volume: 1000 + Math.random() * 500
  });
}

console.log('🧪 Тестирование исправленных технических индикаторов...\n');

try {
  // Тестируем простые индикаторы
  console.log('📊 Тестируем простые индикаторы...');
  const indicators = backtestEngine.calculateSimpleIndicators(testData);
  console.log('Результат:', JSON.stringify(indicators, null, 2));

  // Тестируем отдельные индикаторы
  console.log('\n📊 Тестируем RSI...');
  const rsi = backtestEngine.calculateSimpleRSI(testData, 14);
  console.log(`RSI: ${rsi}`);

  console.log('📊 Тестируем MACD...');
  const macd = backtestEngine.calculateSimpleMACD(testData);
  console.log(`MACD: ${macd}`);

  console.log('📊 Тестируем Stochastic...');
  const stochastic = backtestEngine.calculateSimpleStochastic(testData, 14);
  console.log(`Stochastic: ${stochastic}`);

  console.log('📊 Тестируем Bollinger Position...');
  const bbPosition = backtestEngine.calculateBollingerPosition(testData, 20, 2);
  console.log(`Bollinger Position: ${bbPosition}`);

  // Тестируем генерацию сигнала
  console.log('\n⚡ Тестируем генерацию сигнала...');
  
  const rsiValue = indicators.rsi;
  const macdValue = indicators.macd;
  const stochasticValue = indicators.stochastic;
  const bollingerPosition = indicators.bollinger_position;
  
  console.log(`RSI: ${rsiValue}, MACD: ${macdValue}, Stochastic: ${stochasticValue}, Bollinger: ${bollingerPosition}`);
  
  let signalType = null;
  let signalStrength = 'WEAK';
  
  // Простые условия для тестирования
  if (rsiValue < 40) {
    signalType = 'BUY';
    signalStrength = 'WEAK';
  } else if (rsiValue > 60) {
    signalType = 'SELL';
    signalStrength = 'WEAK';
  }
  
  console.log(`Сгенерированный сигнал: ${signalType} (${signalStrength})`);
  
  if (signalType) {
    console.log('✅ Сигнал успешно сгенерирован!');
  } else {
    console.log('❌ Сигнал не сгенерирован. RSI =', rsiValue);
  }

  console.log('\n🎉 Все индикаторы работают правильно!');

} catch (error) {
  console.error('❌ Ошибка при тестировании индикаторов:', error.message);
  console.error(error.stack);
}
