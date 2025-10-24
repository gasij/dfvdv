const futuresSignalGenerator = require('./server/modules/futuresSignalGenerator');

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

console.log('🧪 Тестирование технических индикаторов...\n');

try {
  // Тестируем RSI
  console.log('📊 Тестируем RSI...');
  const rsi = futuresSignalGenerator.calculateRSI(testData, 14);
  console.log(`RSI: ${rsi}`);

  // Тестируем MACD
  console.log('📊 Тестируем MACD...');
  const macd = futuresSignalGenerator.calculateMACD(testData);
  console.log(`MACD: ${macd}`);

  // Тестируем Bollinger Bands
  console.log('📊 Тестируем Bollinger Bands...');
  const bb = futuresSignalGenerator.calculateBollingerBands(testData, 20, 2);
  console.log(`Bollinger: ${JSON.stringify(bb, null, 2)}`);

  // Тестируем Stochastic
  console.log('📊 Тестируем Stochastic...');
  const stoch = futuresSignalGenerator.calculateStochastic(testData, 14);
  console.log(`Stochastic: ${stoch}`);

  // Тестируем полный анализ
  console.log('\n🔍 Тестируем полный анализ технических индикаторов...');
  const technicalIndicators = futuresSignalGenerator.analyzeTechnicalIndicators(testData);
  console.log('Результат анализа:', JSON.stringify(technicalIndicators, null, 2));

  // Тестируем генерацию сигнала
  console.log('\n⚡ Тестируем генерацию сигнала...');
  
  // Простая логика для тестирования
  const rsiValue = technicalIndicators.rsi || 50;
  const macdValue = technicalIndicators.macd || 0;
  const stochasticValue = technicalIndicators.stochastic || 50;
  
  console.log(`RSI: ${rsiValue}, MACD: ${macdValue}, Stochastic: ${stochasticValue}`);
  
  let signalType = null;
  let signalStrength = 'WEAK';
  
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
    console.log('❌ Сигнал не сгенерирован. Проверьте условия.');
  }

} catch (error) {
  console.error('❌ Ошибка при тестировании индикаторов:', error.message);
  console.error(error.stack);
}
