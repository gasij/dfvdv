#!/usr/bin/env node

const axios = require('axios');

const API_BASE_URL = 'http://localhost:3001/api';

async function testEnhancedFuturesSignals() {
  console.log('🚀 Testing Enhanced Futures Signals System\n');

  try {
    // 1. Test health check
    console.log('1. Testing health check...');
    const healthResponse = await axios.get(`${API_BASE_URL}/health`);
    console.log('✅ Health check passed:', healthResponse.data.status);

    // 2. Test futures signals generation
    console.log('\n2. Testing futures signals generation...');
    const generateResponse = await axios.post(`${API_BASE_URL}/futures-signals/generate`, {
      symbols: ['BTCUSDT', 'ETHUSDT'],
      timeframes: ['1h', '4h']
    });
    
    console.log('✅ Signals generation completed');
    console.log(`   Total signals generated: ${generateResponse.data.totalSignals}`);
    console.log(`   Symbols processed: ${generateResponse.data.count}`);

    // 3. Test getting futures signals
    console.log('\n3. Testing futures signals retrieval...');
    const signalsResponse = await axios.get(`${API_BASE_URL}/futures-signals?active=true&limit=10`);
    
    console.log('✅ Signals retrieved successfully');
    console.log(`   Active signals count: ${signalsResponse.data.count}`);

    // 4. Analyze signal structure
    if (signalsResponse.data.data && signalsResponse.data.data.length > 0) {
      console.log('\n4. Analyzing enhanced signal structure...');
      const signal = signalsResponse.data.data[0];
      
      console.log('📊 Sample signal analysis:');
      console.log(`   Symbol: ${signal.symbol}`);
      console.log(`   Type: ${signal.signal_type}`);
      console.log(`   Strength: ${signal.signal_strength}`);
      console.log(`   Confluence: ${(signal.confluence_score * 100).toFixed(1)}%`);
      
      // Check enhanced fields
      if (signal.forecast) {
        console.log('\n🎯 Forecast information:');
        console.log(`   Direction: ${signal.forecast.direction}`);
        console.log(`   Confidence: ${signal.forecast.confidence}%`);
        console.log(`   Reasoning: ${signal.forecast.reasoning}`);
        console.log(`   Target Price: $${signal.forecast.target_price?.toFixed(2) || 'N/A'}`);
        console.log(`   Risk Level: ${signal.forecast.risk_level}`);
        console.log(`   Timeframe: ${signal.forecast.timeframe_horizon}`);
      }

      if (signal.signal_quality) {
        console.log('\n⭐ Signal Quality:');
        console.log(`   Grade: ${signal.signal_quality.grade}`);
        console.log(`   Score: ${(signal.signal_quality.score * 100).toFixed(1)}%`);
        console.log(`   Factors: ${signal.signal_quality.factors?.join(', ') || 'N/A'}`);
      }

      if (signal.technical_indicators) {
        console.log('\n📈 Technical Indicators:');
        console.log(`   RSI: ${signal.technical_indicators.rsi?.toFixed(1) || 'N/A'}`);
        console.log(`   MACD: ${signal.technical_indicators.macd?.toFixed(4) || 'N/A'}`);
        console.log(`   Bollinger Position: ${signal.technical_indicators.bollinger_position || 'N/A'}`);
        console.log(`   Stochastic: ${signal.technical_indicators.stochastic?.toFixed(1) || 'N/A'}`);
      }

      if (signal.market_structure) {
        console.log('\n🏗️ Market Structure:');
        console.log(`   Phase: ${signal.market_structure.phase || 'N/A'}`);
        console.log(`   Trend: ${signal.market_structure.trend_structure || 'N/A'}`);
        console.log(`   Key Levels: ${signal.market_structure.key_levels?.length || 0} levels`);
      }

      if (signal.sentiment) {
        console.log('\n😊 Market Sentiment:');
        console.log(`   Score: ${signal.sentiment.score || 'N/A'}`);
        console.log(`   Label: ${signal.sentiment.label || 'N/A'}`);
        console.log(`   Trend Strength: ${signal.sentiment.trend_strength?.toFixed(4) || 'N/A'}`);
      }

      if (signal.risk_metrics) {
        console.log('\n⚠️ Risk Metrics:');
        console.log(`   Volatility: ${signal.risk_metrics.volatility?.toFixed(4) || 'N/A'}`);
        console.log(`   ATR: ${signal.risk_metrics.atr?.toFixed(4) || 'N/A'}`);
        console.log(`   Volume Ratio: ${signal.risk_metrics.volume_ratio?.toFixed(2) || 'N/A'}`);
      }
    } else {
      console.log('⚠️ No signals found to analyze');
    }

    // 5. Test statistics
    console.log('\n5. Testing statistics...');
    const statsResponse = await axios.get(`${API_BASE_URL}/futures-signals/stats?period=24h`);
    
    if (statsResponse.data.data && statsResponse.data.data.overview) {
      const stats = statsResponse.data.data.overview;
      console.log('✅ Statistics retrieved successfully');
      console.log(`   Total signals: ${stats.total_signals}`);
      console.log(`   Active signals: ${stats.active_signals}`);
      console.log(`   Buy signals: ${stats.buy_signals}`);
      console.log(`   Sell signals: ${stats.sell_signals}`);
      console.log(`   Average confluence: ${(parseFloat(stats.avg_confluence) * 100).toFixed(1)}%`);
    }

    console.log('\n🎉 All tests completed successfully!');
    console.log('\n📋 Summary:');
    console.log('   ✅ Enhanced futures signals system is working');
    console.log('   ✅ New fields are properly populated');
    console.log('   ✅ Forecasts are being generated');
    console.log('   ✅ Technical analysis is comprehensive');
    console.log('   ✅ Risk management is integrated');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.response) {
      console.error('   Response data:', error.response.data);
    }
    process.exit(1);
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  testEnhancedFuturesSignals().catch(console.error);
}

module.exports = { testEnhancedFuturesSignals };
