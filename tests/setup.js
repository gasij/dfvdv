// Test setup file
const { Pool } = require('pg');

// Mock database connection for tests
jest.mock('../server/database/connection', () => {
  const mockQuery = jest.fn();
  const mockConnect = jest.fn();
  const mockClose = jest.fn();
  const mockTransaction = jest.fn();

  return {
    query: mockQuery,
    connect: mockConnect,
    close: mockClose,
    transaction: mockTransaction,
    getConnectionStatus: jest.fn(() => ({
      connected: true,
      totalCount: 0,
      idleCount: 0,
      waitingCount: 0
    }))
  };
});

// Mock Binance service for tests
jest.mock('../server/services/binanceService', () => {
  const mockGetOHLCV = jest.fn();
  const mockGetTicker = jest.fn();
  const mockGetSymbols = jest.fn();
  const mockInitialize = jest.fn();
  const mockClose = jest.fn();

  return {
    getOHLCV: mockGetOHLCV,
    getTicker: mockGetTicker,
    getSymbols: mockGetSymbols,
    initialize: mockInitialize,
    close: mockClose,
    getConnectionStatus: jest.fn(() => ({
      connected: true,
      exchange: 'binance',
      sandbox: true
    }))
  };
});

// Mock logger for tests
jest.mock('../server/utils/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
  requestLogger: jest.fn((req, res, next) => next()),
  errorHandler: jest.fn((err, req, res, next) => {
    res.status(500).json({ error: 'Internal Server Error' });
  })
}));

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '5432';
process.env.DB_NAME = 'crypto_analyzer_test';
process.env.DB_USER = 'postgres';
process.env.DB_PASSWORD = 'test_password';
process.env.BINANCE_API_KEY = 'test_api_key';
process.env.BINANCE_SECRET_KEY = 'test_secret_key';
process.env.BINANCE_TESTNET = 'true';
process.env.PORT = '5001';
process.env.JWT_SECRET = 'test_jwt_secret';

// Global test timeout
jest.setTimeout(10000);

// Clean up after each test
afterEach(() => {
  jest.clearAllMocks();
});

// Clean up after all tests
afterAll(async () => {
  // Close any open handles
  await new Promise(resolve => setTimeout(resolve, 100));
});
