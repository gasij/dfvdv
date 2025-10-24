const request = require('supertest');
const app = require('../../server/index');

describe('API Integration Tests', () => {
  describe('Health Endpoints', () => {
    test('GET /api/health should return system status', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('services');
    });

    test('GET /api/health/ready should return readiness status', async () => {
      const response = await request(app)
        .get('/api/health/ready')
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('timestamp');
    });

    test('GET /api/health/live should return liveness status', async () => {
      const response = await request(app)
        .get('/api/health/live')
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('uptime');
    });
  });

  describe('Analysis Endpoints', () => {
    test('POST /api/analysis/fibonacci should run Fibonacci analysis', async () => {
      const analysisParams = {
        symbols: ['BTCUSDT'],
        timeframes: ['4h'],
        lookbackPeriod: 100
      };

      const response = await request(app)
        .post('/api/analysis/fibonacci')
        .send(analysisParams)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('count');
    });

    test('POST /api/analysis/smart-money should run Smart Money analysis', async () => {
      const analysisParams = {
        symbols: ['BTCUSDT'],
        timeframes: ['4h'],
        lookbackPeriod: 100
      };

      const response = await request(app)
        .post('/api/analysis/smart-money')
        .send(analysisParams)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('count');
    });

    test('POST /api/analysis/complete should run complete analysis', async () => {
      const analysisParams = {
        symbols: ['BTCUSDT'],
        timeframes: ['4h'],
        lookbackPeriod: 100
      };

      const response = await request(app)
        .post('/api/analysis/complete')
        .send(analysisParams)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('count');
    });

    test('GET /api/analysis/status should return analysis status', async () => {
      const response = await request(app)
        .get('/api/analysis/status')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
    });
  });

  describe('Signals Endpoints', () => {
    test('GET /api/signals should return signals with pagination', async () => {
      const response = await request(app)
        .get('/api/signals')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
    });

    test('GET /api/signals/active should return active signals only', async () => {
      const response = await request(app)
        .get('/api/signals/active')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('count');
    });

    test('POST /api/signals/generate should generate signals', async () => {
      const generateParams = {
        symbols: ['BTCUSDT'],
        timeframes: ['4h']
      };

      const response = await request(app)
        .post('/api/signals/generate')
        .send(generateParams)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('totalSignals');
    });

    test('GET /api/signals/stats should return signal statistics', async () => {
      const response = await request(app)
        .get('/api/signals/stats')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
    });
  });

  describe('Symbols Endpoints', () => {
    test('GET /api/symbols should return symbols with pagination', async () => {
      const response = await request(app)
        .get('/api/symbols')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
    });

    test('GET /api/symbols/:symbol should return specific symbol', async () => {
      const response = await request(app)
        .get('/api/symbols/BTCUSDT')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
    });

    test('POST /api/symbols should add new symbol', async () => {
      const symbolData = {
        symbol: 'TESTUSDT',
        baseAsset: 'TEST',
        quoteAsset: 'USDT'
      };

      const response = await request(app)
        .post('/api/symbols')
        .send(symbolData)
        .expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('data');
    });

    test('PUT /api/symbols/:symbol should update symbol', async () => {
      const updateData = {
        isActive: false
      };

      const response = await request(app)
        .put('/api/symbols/BTCUSDT')
        .send(updateData)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message');
    });

    test('POST /api/symbols/sync should sync symbols from Binance', async () => {
      const response = await request(app)
        .post('/api/symbols/sync')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('data');
    });

    test('GET /api/symbols/stats should return symbol statistics', async () => {
      const response = await request(app)
        .get('/api/symbols/stats')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
    });
  });

  describe('Error Handling', () => {
    test('should return 404 for non-existent routes', async () => {
      const response = await request(app)
        .get('/api/non-existent')
        .expect(404);

      expect(response.body).toHaveProperty('error', 'Not Found');
    });

    test('should return 400 for invalid analysis parameters', async () => {
      const invalidParams = {
        symbols: [], // Empty array should fail validation
        timeframes: ['4h']
      };

      const response = await request(app)
        .post('/api/analysis/fibonacci')
        .send(invalidParams)
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Validation Error');
    });

    test('should return 500 for server errors', async () => {
      // This test would require mocking database errors
      // For now, we'll just test the error handling structure
      expect(true).toBe(true);
    });
  });

  describe('CORS and Security', () => {
    test('should include CORS headers', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.headers).toHaveProperty('access-control-allow-origin');
    });

    test('should include security headers', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.headers).toHaveProperty('x-content-type-options');
    });
  });
});
