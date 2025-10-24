const smartMoneyModule = require('../../server/modules/smartMoneyModule');

describe('Smart Money Module', () => {
  describe('analyzeVolume', () => {
    test('should analyze volume patterns correctly', () => {
      const data = Array.from({ length: 50 }, (_, i) => ({
        volume: 1000 + (i * 10) + Math.random() * 100
      }));

      const result = smartMoneyModule.analyzeVolume(data);

      expect(result).toHaveProperty('currentVolume');
      expect(result).toHaveProperty('sma20');
      expect(result).toHaveProperty('sma50');
      expect(result).toHaveProperty('volumeRatio');
      expect(result).toHaveProperty('isAboveThreshold');
      expect(typeof result.isAboveThreshold).toBe('boolean');
    });
  });

  describe('analyzeTakerVolume', () => {
    test('should analyze taker buy/sell volume', () => {
      const data = Array.from({ length: 20 }, (_, i) => ({
        volume: 1000 + (i * 10),
        taker_buy_volume: 600 + (i * 5)
      }));

      const result = smartMoneyModule.analyzeTakerVolume(data);

      expect(result).toHaveProperty('currentTakerBuyRatio');
      expect(result).toHaveProperty('avgTakerBuyRatio');
      expect(result).toHaveProperty('buyPressure');
      expect(result).toHaveProperty('isBuyingPressure');
      expect(typeof result.isBuyingPressure).toBe('boolean');
    });
  });

  describe('analyzeAccumulationDistribution', () => {
    test('should analyze accumulation/distribution patterns', () => {
      const data = Array.from({ length: 30 }, (_, i) => ({
        high: 100 + (i * 0.1),
        low: 95 + (i * 0.1),
        close: 97 + (i * 0.1),
        volume: 1000 + (i * 10)
      }));

      const result = smartMoneyModule.analyzeAccumulationDistribution(data);

      expect(result).toHaveProperty('adLine');
      expect(result).toHaveProperty('adTrend');
      expect(result).toHaveProperty('accumulationScore');
      expect(result).toHaveProperty('distributionScore');
      expect(result).toHaveProperty('phase');
      expect(result).toHaveProperty('isAccumulating');
      expect(typeof result.isAccumulating).toBe('boolean');
    });
  });

  describe('calculateVolumeProfile', () => {
    test('should calculate volume profile', () => {
      const data = Array.from({ length: 10 }, (_, i) => ({
        high: 100 + (i * 0.1),
        low: 95 + (i * 0.1),
        close: 97 + (i * 0.1),
        volume: 1000 + (i * 10)
      }));

      const result = smartMoneyModule.calculateVolumeProfile(data);

      expect(result).toHaveProperty('prices');
      expect(result).toHaveProperty('volumes');
      expect(result).toHaveProperty('vwap');
      expect(result).toHaveProperty('priceAtMaxVolume');
      expect(result).toHaveProperty('totalVolume');
      expect(Array.isArray(result.prices)).toBe(true);
      expect(Array.isArray(result.volumes)).toBe(true);
    });
  });

  describe('calculateSmartMoneyPrice', () => {
    test('should calculate smart money price', () => {
      const data = Array.from({ length: 20 }, (_, i) => ({
        close: 100 + (i * 0.1),
        volume: 1000 + (i * 10),
        taker_buy_volume: 600 + (i * 5)
      }));

      const volumeProfile = {
        prices: [100, 101, 102],
        volumes: [1000, 1100, 1200],
        vwap: 101,
        priceAtMaxVolume: 102,
        totalVolume: 3300
      };

      const result = smartMoneyModule.calculateSmartMoneyPrice(data, volumeProfile);

      expect(typeof result).toBe('number');
      expect(result).toBeGreaterThan(0);
    });
  });

  describe('determineSmartMoneyActivity', () => {
    test('should determine smart money activity', () => {
      const volumeAnalysis = {
        isAboveThreshold: true,
        isSignificant: true
      };

      const takerAnalysis = {
        isBuyingPressure: true,
        isStrongBuying: true
      };

      const accumulationAnalysis = {
        isAccumulating: true,
        isDistributing: false
      };

      const currentPrice = 100;
      const smartMoneyPrice = 99;

      const result = smartMoneyModule.determineSmartMoneyActivity(
        volumeAnalysis,
        takerAnalysis,
        accumulationAnalysis,
        currentPrice,
        smartMoneyPrice
      );

      expect(result).toHaveProperty('activity');
      expect(result).toHaveProperty('score');
      expect(result).toHaveProperty('conditions');
      expect(result).toHaveProperty('confidence');
      expect(typeof result.score).toBe('number');
      expect(typeof result.confidence).toBe('number');
    });
  });

  describe('calculateConfluence', () => {
    test('should calculate confluence score', () => {
      const volumeAnalysis = {
        isAboveThreshold: true,
        isSignificant: true
      };

      const takerAnalysis = {
        isBuyingPressure: true,
        isStrongBuying: true
      };

      const accumulationAnalysis = {
        isAccumulating: true
      };

      const result = smartMoneyModule.calculateConfluence(
        volumeAnalysis,
        takerAnalysis,
        accumulationAnalysis
      );

      expect(typeof result).toBe('number');
      expect(result).toBeGreaterThanOrEqual(0);
      expect(result).toBeLessThanOrEqual(1);
    });
  });
});
