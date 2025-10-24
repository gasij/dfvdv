const fibonacciModule = require('../../server/modules/fibonacciModule');

describe('Fibonacci Module', () => {
  describe('calculateLevels', () => {
    test('should calculate correct Fibonacci levels', () => {
      const high = 100;
      const low = 50;
      const result = fibonacciModule.calculateLevels(high, low);

      expect(result.high).toBe(100);
      expect(result.low).toBe(50);
      expect(result.range).toBe(50);
      expect(result.levels.level_236).toBe(88.2); // 100 - (50 * 0.236)
      expect(result.levels.level_382).toBe(80.9); // 100 - (50 * 0.382)
      expect(result.levels.level_500).toBe(75);   // 100 - (50 * 0.5)
      expect(result.levels.level_618).toBe(69.1); // 100 - (50 * 0.618)
      expect(result.levels.level_786).toBe(60.7); // 100 - (50 * 0.786)
    });

    test('should throw error for invalid input', () => {
      expect(() => {
        fibonacciModule.calculateLevels(50, 100);
      }).toThrow('High price must be greater than low price');
    });
  });

  describe('findNearestLevel', () => {
    test('should find nearest Fibonacci level', () => {
      const currentPrice = 75;
      const levels = {
        level_236: 88.2,
        level_382: 80.9,
        level_500: 75,
        level_618: 69.1,
        level_786: 60.7
      };

      const result = fibonacciModule.findNearestLevel(currentPrice, levels);

      expect(result.ratio).toBe(0.5);
      expect(result.price).toBe(75);
      expect(result.distance).toBe(0);
    });
  });

  describe('calculateLevelStrength', () => {
    test('should calculate level strength correctly', () => {
      const currentPrice = 100;
      const levelPrice = 100.5;
      const ratio = 0.618;

      const result = fibonacciModule.calculateLevelStrength(currentPrice, levelPrice, ratio);

      expect(result.distance).toBe(0.5);
      expect(result.distancePercent).toBe(0.5);
      expect(result.strength).toBe('VERY_STRONG');
      expect(result.isNearLevel).toBe(true);
    });
  });

  describe('validateLevel', () => {
    test('should validate level within tolerance', () => {
      const price = 100;
      const levels = {
        level_236: 88.2,
        level_382: 80.9,
        level_500: 75,
        level_618: 69.1,
        level_786: 60.7
      };

      const result = fibonacciModule.validateLevel(75.5, levels, 1.0);

      expect(result.isValid).toBe(true);
      expect(result.level.ratio).toBe(0.5);
      expect(result.level.price).toBe(75);
    });

    test('should return invalid for price outside tolerance', () => {
      const price = 100;
      const levels = {
        level_236: 88.2,
        level_382: 80.9,
        level_500: 75,
        level_618: 69.1,
        level_786: 60.7
      };

      const result = fibonacciModule.validateLevel(50, levels, 1.0);

      expect(result.isValid).toBe(false);
      expect(result.level).toBeNull();
    });
  });
});
