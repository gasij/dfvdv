#!/usr/bin/env node

const axios = require('axios');

async function testFrontendAPI() {
  try {
    console.log('🧪 Testing Frontend API endpoints...\n');

    // Test through proxy
    const baseURL = 'http://localhost:3000/api';
    
    // Test Health
    console.log('1. Testing Health endpoint through proxy...');
    const healthResponse = await axios.get(`${baseURL}/health`);
    console.log('✅ Health Status:', healthResponse.data.status);
    console.log('');

    // Test Signal Stats
    console.log('2. Testing Signal Stats endpoint through proxy...');
    const statsResponse = await axios.get(`${baseURL}/signals/stats?period=24h`);
    console.log('✅ Signal Stats:');
    console.log('   Total Signals:', statsResponse.data.data.overview.total_signals);
    console.log('   Active Signals:', statsResponse.data.data.overview.active_signals);
    console.log('   Buy Signals:', statsResponse.data.data.overview.buy_signals);
    console.log('   Sell Signals:', statsResponse.data.data.overview.sell_signals);
    console.log('');

    // Test Signals
    console.log('3. Testing Signals endpoint through proxy...');
    const signalsResponse = await axios.get(`${baseURL}/signals?limit=3&active=true`);
    console.log('✅ Recent Signals:');
    signalsResponse.data.data.forEach((signal, index) => {
      console.log(`   ${index + 1}. ${signal.symbol} - ${signal.signalType} (${signal.signalStrength})`);
    });
    console.log('');

    console.log('🎉 Frontend API proxy is working correctly!');
    console.log('📊 Summary:');
    console.log(`   - ${statsResponse.data.data.overview.total_signals} total signals`);
    console.log(`   - ${statsResponse.data.data.overview.active_signals} active signals`);
    console.log(`   - ${signalsResponse.data.data.length} recent signals`);
    console.log('');
    console.log('💡 The React app should be able to load this data.');
    console.log('   Check the browser console for any JavaScript errors.');

  } catch (error) {
    console.error('❌ Frontend API Test Failed:', error.message);
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Data:', error.response.data);
    }
    process.exit(1);
  }
}

testFrontendAPI();
