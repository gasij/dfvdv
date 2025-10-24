const ccxt = require('ccxt');
const logger = require('../utils/logger');
const db = require('../database/connection');

class BinanceService {
    constructor() {
        this.exchange = null;
        this.isConnected = false;
        this.rateLimitDelay = 100; // ms between requests
        this.lastRequestTime = 0;
        this.retryAttempts = 3;
        this.retryDelay = 1000; // ms
    }

    async initialize() {
        try {
            this.exchange = new ccxt.binance({
                apiKey: process.env.BINANCE_API_KEY,
                secret: process.env.BINANCE_SECRET_KEY,
                sandbox: process.env.BINANCE_TESTNET === 'true',
                enableRateLimit: true,
                options: {
                    defaultType: 'spot'
                }
            });

            // Test connection
            await this.exchange.loadMarkets();
            this.isConnected = true;
            logger.info('Binance API connected successfully');
            
        } catch (error) {
            logger.error('Failed to initialize Binance API:', error);
            throw error;
        }
    }

    async ensureRateLimit() {
        const now = Date.now();
        const timeSinceLastRequest = now - this.lastRequestTime;
        
        if (timeSinceLastRequest < this.rateLimitDelay) {
            await new Promise(resolve => 
                setTimeout(resolve, this.rateLimitDelay - timeSinceLastRequest)
            );
        }
        
        this.lastRequestTime = Date.now();
    }

    async retryRequest(requestFn, context = '') {
        let lastError;
        
        for (let attempt = 1; attempt <= this.retryAttempts; attempt++) {
            try {
                await this.ensureRateLimit();
                return await requestFn();
            } catch (error) {
                lastError = error;
                logger.warn(`Request attempt ${attempt} failed for ${context}:`, error.message);
                
                if (attempt < this.retryAttempts) {
                    const delay = this.retryDelay * Math.pow(2, attempt - 1);
                    await new Promise(resolve => setTimeout(resolve, delay));
                }
            }
        }
        
        throw lastError;
    }

    async getOHLCV(symbol, timeframe, limit = 500) {
        try {
            const ohlcv = await this.retryRequest(
                () => this.exchange.fetchOHLCV(symbol, timeframe, undefined, limit),
                `getOHLCV(${symbol}, ${timeframe})`
            );

            return ohlcv.map(candle => ({
                timestamp: new Date(candle[0]),
                open: parseFloat(candle[1]),
                high: parseFloat(candle[2]),
                low: parseFloat(candle[3]),
                close: parseFloat(candle[4]),
                volume: parseFloat(candle[5])
            }));

        } catch (error) {
            logger.error(`Failed to fetch OHLCV for ${symbol}:`, error);
            throw error;
        }
    }

    async getTicker(symbol) {
        try {
            const ticker = await this.retryRequest(
                () => this.exchange.fetchTicker(symbol),
                `getTicker(${symbol})`
            );

            return {
                symbol: ticker.symbol,
                last: parseFloat(ticker.last),
                bid: parseFloat(ticker.bid),
                ask: parseFloat(ticker.ask),
                high: parseFloat(ticker.high),
                low: parseFloat(ticker.low),
                volume: parseFloat(ticker.baseVolume),
                quoteVolume: parseFloat(ticker.quoteVolume),
                change: parseFloat(ticker.change),
                percentage: parseFloat(ticker.percentage),
                timestamp: new Date(ticker.timestamp)
            };

        } catch (error) {
            logger.error(`Failed to fetch ticker for ${symbol}:`, error);
            throw error;
        }
    }

    async getOrderBook(symbol, limit = 100) {
        try {
            const orderBook = await this.retryRequest(
                () => this.exchange.fetchOrderBook(symbol, limit),
                `getOrderBook(${symbol})`
            );

            return {
                symbol,
                bids: orderBook.bids.map(([price, amount]) => ({
                    price: parseFloat(price),
                    amount: parseFloat(amount)
                })),
                asks: orderBook.asks.map(([price, amount]) => ({
                    price: parseFloat(price),
                    amount: parseFloat(amount)
                })),
                timestamp: new Date(orderBook.timestamp)
            };

        } catch (error) {
            logger.error(`Failed to fetch order book for ${symbol}:`, error);
            throw error;
        }
    }

    async getTrades(symbol, limit = 100) {
        try {
            const trades = await this.retryRequest(
                () => this.exchange.fetchTrades(symbol, undefined, limit),
                `getTrades(${symbol})`
            );

            return trades.map(trade => ({
                id: trade.id,
                symbol: trade.symbol,
                price: parseFloat(trade.price),
                amount: parseFloat(trade.amount),
                cost: parseFloat(trade.cost),
                side: trade.side,
                timestamp: new Date(trade.timestamp)
            }));

        } catch (error) {
            logger.error(`Failed to fetch trades for ${symbol}:`, error);
            throw error;
        }
    }

    async get24hrStats(symbol) {
        try {
            const stats = await this.retryRequest(
                () => this.exchange.fetchTicker(symbol),
                `get24hrStats(${symbol})`
            );

            return {
                symbol,
                priceChange: parseFloat(stats.change),
                priceChangePercent: parseFloat(stats.percentage),
                weightedAvgPrice: parseFloat(stats.average),
                prevClosePrice: parseFloat(stats.previousClose),
                lastPrice: parseFloat(stats.last),
                lastQty: parseFloat(stats.lastQuantity),
                bidPrice: parseFloat(stats.bid),
                askPrice: parseFloat(stats.ask),
                openPrice: parseFloat(stats.open),
                highPrice: parseFloat(stats.high),
                lowPrice: parseFloat(stats.low),
                volume: parseFloat(stats.baseVolume),
                quoteVolume: parseFloat(stats.quoteVolume),
                openTime: new Date(stats.openTime),
                closeTime: new Date(stats.closeTime),
                firstId: stats.firstId,
                lastId: stats.lastId,
                count: stats.count
            };

        } catch (error) {
            logger.error(`Failed to fetch 24hr stats for ${symbol}:`, error);
            throw error;
        }
    }

    async getSymbols() {
        try {
            const markets = await this.retryRequest(
                () => this.exchange.loadMarkets(),
                'getSymbols'
            );

            return Object.keys(markets)
                .filter(symbol => symbol.endsWith('USDT'))
                .map(symbol => {
                    const market = markets[symbol];
                    return {
                        symbol,
                        base: market.base,
                        quote: market.quote,
                        active: market.active,
                        precision: market.precision,
                        limits: market.limits
                    };
                });

        } catch (error) {
            logger.error('Failed to fetch symbols:', error);
            throw error;
        }
    }

    async getServerTime() {
        try {
            const time = await this.retryRequest(
                () => this.exchange.fetchTime(),
                'getServerTime'
            );
            return new Date(time);
        } catch (error) {
            logger.error('Failed to fetch server time:', error);
            throw error;
        }
    }

    async getExchangeInfo() {
        try {
            const info = await this.retryRequest(
                () => this.exchange.fetchExchangeInfo(),
                'getExchangeInfo'
            );

            return {
                timezone: info.timezone,
                serverTime: new Date(info.serverTime),
                rateLimits: info.rateLimits,
                symbols: info.symbols.map(symbol => ({
                    symbol: symbol.symbol,
                    status: symbol.status,
                    baseAsset: symbol.baseAsset,
                    quoteAsset: symbol.quoteAsset,
                    orderTypes: symbol.orderTypes,
                    icebergAllowed: symbol.icebergAllowed,
                    isSpotTradingAllowed: symbol.isSpotTradingAllowed,
                    isMarginTradingAllowed: symbol.isMarginTradingAllowed,
                    filters: symbol.filters
                }))
            };

        } catch (error) {
            logger.error('Failed to fetch exchange info:', error);
            throw error;
        }
    }

    getConnectionStatus() {
        return {
            connected: this.isConnected,
            exchange: this.exchange ? this.exchange.id : null,
            sandbox: process.env.BINANCE_TESTNET === 'true'
        };
    }

    async close() {
        if (this.exchange) {
            this.exchange = null;
            this.isConnected = false;
            logger.info('Binance API connection closed');
        }
    }
}

module.exports = new BinanceService();
