const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

const testFuturesAPI = async () => {
    console.log('🧪 Testing Futures API endpoints...');

    try {
        // 1. Test Futures Status endpoint
        console.log('\n1. Testing Futures Status endpoint...');
        const statusResponse = await axios.get(`${API_BASE_URL}/futures/status`);
        console.log('✅ Futures Status:');
        console.log(`   Trading Enabled: ${statusResponse.data.data.trading_enabled}`);
        console.log(`   Open Positions: ${statusResponse.data.data.open_positions}/${statusResponse.data.data.max_positions}`);
        console.log(`   Risk Percentage: ${statusResponse.data.data.risk_percentage}%`);
        console.log(`   Leverage: ${statusResponse.data.data.leverage}x`);

        // 2. Test Futures Positions endpoint
        console.log('\n2. Testing Futures Positions endpoint...');
        const positionsResponse = await axios.get(`${API_BASE_URL}/futures/positions`);
        console.log('✅ Futures Positions:');
        console.log(`   Count: ${positionsResponse.data.count}`);
        console.log(`   Data Type: ${Array.isArray(positionsResponse.data.data) ? 'Array' : typeof positionsResponse.data.data}`);

        // 3. Test Futures Trades endpoint
        console.log('\n3. Testing Futures Trades endpoint...');
        const tradesResponse = await axios.get(`${API_BASE_URL}/futures/trades?status=all&limit=10`);
        console.log('✅ Futures Trades:');
        console.log(`   Count: ${tradesResponse.data.count}`);
        console.log(`   Data Type: ${Array.isArray(tradesResponse.data.data) ? 'Array' : typeof tradesResponse.data.data}`);

        // 4. Test Futures Symbols endpoint
        console.log('\n4. Testing Futures Symbols endpoint...');
        const symbolsResponse = await axios.get(`${API_BASE_URL}/futures/symbols`);
        console.log('✅ Futures Symbols:');
        console.log(`   Count: ${symbolsResponse.data.count || 'N/A'}`);
        console.log(`   Data Type: ${Array.isArray(symbolsResponse.data.data) ? 'Array' : typeof symbolsResponse.data.data}`);

        console.log('\n🎉 All Futures API tests passed!');
        console.log('\n📊 Summary:');
        console.log(`   - Trading Status: ${statusResponse.data.data.trading_enabled ? 'ENABLED' : 'DISABLED'}`);
        console.log(`   - Open Positions: ${positionsResponse.data.count}`);
        console.log(`   - Total Trades: ${tradesResponse.data.count}`);
        console.log(`   - Available Symbols: ${symbolsResponse.data.count || 'N/A'}`);

        console.log('\n💡 Frontend should now work without errors!');

    } catch (error) {
        console.error('❌ Futures API Test Failed!');
        if (error.response) {
            console.error('Error Status:', error.response.status);
            console.error('Error Data:', error.response.data);
        } else {
            console.error('Error Message:', error.message);
        }
    }
};

testFuturesAPI();
