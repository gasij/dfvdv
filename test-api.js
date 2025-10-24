#!/usr/bin/env node

const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function testAPI() {
  try {
    console.log('🧪 Testing API endpoints...\n');

    // Test Health
    console.log('1. Testing Health endpoint...');
    const healthResponse = await axios.get(`${API_BASE_URL}/health`);
    console.log('✅ Health Status:', healthResponse.data.status);
    console.log('   Database:', healthResponse.data.services.database.status);
    console.log('   Binance:', healthResponse.data.services.binance.status);
    console.log('');

    // Test Signal Stats
    console.log('2. Testing Signal Stats endpoint...');
    const statsResponse = await axios.get(`${API_BASE_URL}/signals/stats?period=24h`);
    console.log('✅ Signal Stats:');
    console.log('   Total Signals:', statsResponse.data.data.overview.total_signals);
    console.log('   Active Signals:', statsResponse.data.data.overview.active_signals);
    console.log('   Buy Signals:', statsResponse.data.data.overview.buy_signals);
    console.log('   Sell Signals:', statsResponse.data.data.overview.sell_signals);
    console.log('   Avg Confluence:', statsResponse.data.data.overview.avg_confluence);
    console.log('');

    // Test Signals
    console.log('3. Testing Signals endpoint...');
    const signalsResponse = await axios.get(`${API_BASE_URL}/signals?limit=3&active=true`);
    console.log('✅ Recent Signals:');
    signalsResponse.data.data.forEach((signal, index) => {
      console.log(`   ${index + 1}. ${signal.symbol} - ${signal.signalType} (${signal.signalStrength})`);
      console.log(`      Price: $${signal.price} | Fibonacci: ${signal.fibonacciRatio}`);
      console.log(`      Confluence: ${(signal.confluenceScore * 100).toFixed(0)}% | R/R: ${signal.riskRewardRatio}`);
    });
    console.log('');

    // Test Symbols
    console.log('4. Testing Symbols endpoint...');
    const symbolsResponse = await axios.get(`${API_BASE_URL}/symbols?active=true&limit=5`);
    console.log('✅ Active Symbols:');
    symbolsResponse.data.data.forEach((symbol, index) => {
      console.log(`   ${index + 1}. ${symbol.symbol} (${symbol.baseAsset}/${symbol.quoteAsset})`);
    });
    console.log('');

    console.log('🎉 All API tests passed! Frontend should be able to load data.');
    console.log('');
    console.log('📊 Summary:');
    console.log(`   - ${statsResponse.data.data.overview.total_signals} total signals`);
    console.log(`   - ${statsResponse.data.data.overview.active_signals} active signals`);
    console.log(`   - ${symbolsResponse.data.data.length} active symbols`);
    console.log(`   - ${signalsResponse.data.data.length} recent signals`);

  } catch (error) {
    console.error('❌ API Test Failed:', error.message);
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Data:', error.response.data);
    }
    process.exit(1);
  }
}

testAPI();
