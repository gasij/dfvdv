import axios from 'axios';

const API_BASE_URL = '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    console.log(`API Response: ${response.status} ${response.config.url}`);
    return response;
  },
  (error) => {
    console.error('API Response Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

export const apiService = {
  // Health endpoints
  getHealthStatus: () => api.get('/health'),
  getReadinessStatus: () => api.get('/health/ready'),
  getLivenessStatus: () => api.get('/health/live'),

  // Analysis endpoints
  runFibonacciAnalysis: (params: {
    symbols: string[];
    timeframes: string[];
    lookbackPeriod?: number;
  }) => api.post('/analysis/fibonacci', params),

  runSmartMoneyAnalysis: (params: {
    symbols: string[];
    timeframes: string[];
    lookbackPeriod?: number;
  }) => api.post('/analysis/smart-money', params),

  runCompleteAnalysis: (params: {
    symbols: string[];
    timeframes: string[];
    lookbackPeriod?: number;
  }) => api.post('/analysis/complete', params),

  getFibonacciLevels: (symbol: string, timeframe?: string, limit?: number) => {
    const params = new URLSearchParams();
    if (timeframe) params.append('timeframe', timeframe);
    if (limit) params.append('limit', limit.toString());
    return api.get(`/analysis/fibonacci/${symbol}?${params.toString()}`);
  },

  getSmartMoneyAnalysis: (symbol: string, timeframe?: string, limit?: number) => {
    const params = new URLSearchParams();
    if (timeframe) params.append('timeframe', timeframe);
    if (limit) params.append('limit', limit.toString());
    return api.get(`/analysis/smart-money/${symbol}?${params.toString()}`);
  },

  getAnalysisStatus: () => api.get('/analysis/status'),

  // Signals endpoints
  getSignals: (params?: {
    symbol?: string;
    timeframe?: string;
    signalType?: string;
    signalStrength?: string;
    active?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: string;
  }) => {
    const queryParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) {
          queryParams.append(key, value.toString());
        }
      });
    }
    return api.get(`/signals?${queryParams.toString()}`);
  },

  getActiveSignals: (symbol?: string, timeframe?: string) => {
    const params = new URLSearchParams();
    if (symbol) params.append('symbol', symbol);
    if (timeframe) params.append('timeframe', timeframe);
    return api.get(`/signals/active?${params.toString()}`);
  },

  generateSignals: (params: {
    symbols: string[];
    timeframes: string[];
  }) => api.post('/signals/generate', params),

  deactivateSignal: (id: number) => api.put(`/signals/${id}/deactivate`),

  deactivateExpiredSignals: () => api.delete('/signals/expired'),

  getSignalStats: (period?: string) => {
    const params = new URLSearchParams();
    if (period) params.append('period', period);
    return api.get(`/signals/stats?${params.toString()}`);
  },

  // Symbols endpoints
  getSymbols: (params?: {
    active?: string;
    page?: number;
    limit?: number;
  }) => {
    const queryParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) {
          queryParams.append(key, value.toString());
        }
      });
    }
    return api.get(`/symbols?${queryParams.toString()}`);
  },

  getSymbol: (symbol: string) => api.get(`/symbols/${symbol}`),

  addSymbol: (params: {
    symbol: string;
    baseAsset?: string;
    quoteAsset?: string;
  }) => api.post('/symbols', params),

  updateSymbol: (symbol: string, params: { isActive: boolean }) =>
    api.put(`/symbols/${symbol}`, params),

  deleteSymbol: (symbol: string) => api.delete(`/symbols/${symbol}`),

  syncSymbols: () => api.post('/symbols/sync'),

  getSymbolPrice: (symbol: string) => api.get(`/symbols/${symbol}/price`),

  getSymbolStats: () => api.get('/symbols/stats'),

    // Futures endpoints
    getFuturesStatus: () => api.get('/futures/status'),
    getFuturesPositions: () => api.get('/futures/positions'),
    getFuturesTrades: (params?: {
      status?: string;
      limit?: number;
      offset?: number;
    }) => {
      const queryParams = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined) {
            queryParams.append(key, value.toString());
          }
        });
      }
      return api.get(`/futures/trades?${queryParams.toString()}`);
    },
    processFuturesSignals: () => api.post('/futures/process-signals'),
    closeAllFuturesPositions: () => api.post('/futures/close-all'),
    closeFuturesPosition: (symbol: string) => api.post('/futures/close-position', { symbol }),
    getFuturesSymbols: () => api.get('/futures/symbols'),
    getFuturesTicker: (symbol: string) => api.get(`/futures/ticker/${symbol}`),
    getFuturesAccount: () => api.get('/futures/account'),
    placeFuturesOrder: (orderData: {
      symbol: string;
      side: string;
      type: string;
      quantity: number;
      price?: number;
      leverage?: number;
    }) => api.post('/futures/place-order', orderData),
    cancelFuturesOrder: (orderId: string) => api.post('/futures/cancel-order', { orderId }),

    // Futures Signals endpoints
    getFuturesSignals: (params?: {
      symbol?: string;
      timeframe?: string;
      signalType?: string;
      signalStrength?: string;
      active?: string;
      limit?: number;
      offset?: number;
    }) => {
      const queryParams = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined) {
            queryParams.append(key, value.toString());
          }
        });
      }
      return api.get(`/futures-signals?${queryParams.toString()}`);
    },
    generateFuturesSignals: (data: {
      symbols: string[];
      timeframes: string[];
    }) => api.post('/futures-signals/generate', data),
    getFuturesSignalsStats: (period?: string) => {
      const queryParams = new URLSearchParams();
      if (period) {
        queryParams.append('period', period);
      }
      return api.get(`/futures-signals/stats?${queryParams.toString()}`);
    },
    activateFuturesSignals: (signalIds: number[]) => api.post('/futures-signals/activate', { signalIds }),
    deactivateFuturesSignals: (signalIds: number[]) => api.post('/futures-signals/deactivate', { signalIds }),

  // Backtest endpoints
  runBacktest: (params: {
    symbol: string;
    timeframe: string;
    startDate: string;
    endDate: string;
    initialCapital?: number;
  }) => api.post('/backtest/run', params),

  getBacktestResults: (limit?: number) => 
    api.get('/backtest/results', { params: { limit } }),

  getBacktestResult: (id: number) => 
    api.get(`/backtest/results/${id}`),

  getBacktestStats: () => api.get('/backtest/stats'),

  deleteBacktestResult: (id: number) => 
    api.delete(`/backtest/results/${id}`),

  // Historical data endpoints
  getHistoricalData: (symbol: string, timeframe: string, limit?: number) =>
    api.get('/data/historical', { 
      params: { 
        symbol, 
        timeframe, 
        limit: limit || 100 
      } 
    }),
};

export default api;
